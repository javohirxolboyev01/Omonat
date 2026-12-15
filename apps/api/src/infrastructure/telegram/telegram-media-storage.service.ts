import { Injectable, Logger } from '@nestjs/common';
import type { MediaSize } from '@omonat/constants';
import { AppConfig } from '../../config/app-config.service';
import { CacheService } from '../cache/cache.service';
import {
  MediaStorageUnavailableError,
  type MediaDownload,
  type MediaStorage,
  type StoredMediaRef,
} from '../media-storage/media-storage.interface';
import { TelegramApiError, TelegramBotApiClient, type TgPhotoSize } from './telegram-bot-api.client';

/** Telegram generates several sizes per photo; we keep the largest and one ~320px preview. */
const THUMB_TARGET_PX = 320;
/** file_path links are valid for at least 1 hour; cache them a bit less. */
const FILE_PATH_TTL_SECONDS = 50 * 60;

/**
 * Stores images as photos in a private Telegram channel (TELEGRAM_STORAGE_CHAT_ID).
 * sendPhoto re-encodes the image and strips EXIF metadata (including GPS), which protects
 * users' privacy, and returns ready-made preview sizes.
 */
@Injectable()
export class TelegramMediaStorageService implements MediaStorage {
  private readonly logger = new Logger(TelegramMediaStorageService.name);
  private readonly chatId: string;

  constructor(
    private readonly api: TelegramBotApiClient,
    private readonly cache: CacheService,
    config: AppConfig,
  ) {
    this.chatId = config.get('TELEGRAM_STORAGE_CHAT_ID');
  }

  async store(file: { buffer: Buffer; mimeType: string; filename: string; caption?: string }): Promise<StoredMediaRef> {
    let message;
    try {
      message = await this.api.sendPhoto(this.chatId, file.buffer, file.filename, file.mimeType, file.caption);
    } catch (e) {
      const permanent = e instanceof TelegramApiError && !e.isRetryable;
      throw new MediaStorageUnavailableError(`Telegram upload failed: ${(e as Error).message}`, permanent);
    }
    const sizes = message.photo ?? [];
    if (!sizes.length) throw new MediaStorageUnavailableError('Telegram returned no photo sizes', true);

    const largest = sizes.reduce((a, b) => (a.width * a.height >= b.width * b.height ? a : b));
    const thumb = pickThumb(sizes);
    return {
      fileId: largest.file_id,
      fileUniqueId: largest.file_unique_id,
      thumbFileId: thumb && thumb.file_id !== largest.file_id ? thumb.file_id : null,
      width: largest.width,
      height: largest.height,
      fileSize: largest.file_size ?? file.buffer.length,
      location: { chatId: BigInt(message.chat.id), messageId: message.message_id },
    };
  }

  async fetch(ref: { fileId: string; thumbFileId: string | null }, size: MediaSize): Promise<MediaDownload> {
    const fileId = size === 'thumb' && ref.thumbFileId ? ref.thumbFileId : ref.fileId;
    const cacheKey = `tg:file-path:${fileId}`;
    let filePath = await this.cache.get<string>(cacheKey);
    try {
      if (!filePath) {
        const file = await this.api.getFile(fileId);
        if (!file.file_path) throw new MediaStorageUnavailableError('File has no path (too large?)', true);
        filePath = file.file_path;
        await this.cache.set(cacheKey, filePath, FILE_PATH_TTL_SECONDS);
      }
      const body = await this.api.download(filePath);
      return { body, contentType: 'image/jpeg' };
    } catch (e) {
      // A stale path: forget it so the next request resolves a fresh one.
      await this.cache.del(cacheKey);
      if (e instanceof MediaStorageUnavailableError) throw e;
      const permanent = e instanceof TelegramApiError && e.errorCode === 400;
      this.logger.warn(`Media fetch failed: ${(e as Error).message}`);
      throw new MediaStorageUnavailableError((e as Error).message, permanent);
    }
  }

  async remove(ref: { location: { chatId: bigint; messageId: number } }): Promise<void> {
    try {
      await this.api.deleteMessage(ref.location.chatId.toString(), ref.location.messageId);
    } catch (e) {
      // Bots cannot delete channel messages older than 48h; the record is still removed on our side.
      this.logger.warn(`Could not delete storage message ${ref.location.messageId}: ${(e as Error).message}`);
    }
  }
}

function pickThumb(sizes: TgPhotoSize[]): TgPhotoSize | undefined {
  return [...sizes].sort(
    (a, b) => Math.abs(Math.max(a.width, a.height) - THUMB_TARGET_PX) - Math.abs(Math.max(b.width, b.height) - THUMB_TARGET_PX),
  )[0];
}
