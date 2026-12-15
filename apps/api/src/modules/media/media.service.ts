import { HttpStatus, Inject, Injectable, Logger } from '@nestjs/common';
import { ErrorCode, ListingStatus, PUBLIC_LISTING_STATUSES, UserRole, type MediaSize } from '@omonat/constants';
import type { MediaItem } from '@omonat/shared-types';
import { AppConfig } from '../../config/app-config.service';
import { AppException } from '../../common/exceptions/app.exception';
import { hasRole } from '../../common/guards/roles.guard';
import type { AuthenticatedUser } from '../../common/types/request-context';
import { CacheService } from '../../infrastructure/cache/cache.service';
import {
  MEDIA_STORAGE,
  MediaStorageUnavailableError,
  type MediaDownload,
  type MediaStorage,
} from '../../infrastructure/media-storage/media-storage.interface';
import { PrismaService, type Tx } from '../../database/prisma/prisma.service';
import { toMediaItem } from './media.mapper';
import { MediaUrlSigner } from './media-url.signer';
import { validateImage } from './media-validator';

/** Unattached uploads a user may hold at once (prevents using us as free storage). */
const MAX_PENDING_UPLOADS = 30;
const THUMB_CACHE_TTL = 3600;
const THUMB_CACHE_MAX_BYTES = 200 * 1024;

@Injectable()
export class MediaService {
  private readonly logger = new Logger(MediaService.name);

  constructor(
    private readonly prisma: PrismaService,
    @Inject(MEDIA_STORAGE) private readonly storage: MediaStorage,
    private readonly cache: CacheService,
    private readonly signer: MediaUrlSigner,
    private readonly config: AppConfig,
  ) {}

  async upload(userId: string, file: { buffer: Buffer; originalname?: string } | undefined): Promise<MediaItem> {
    if (!file?.buffer) throw AppException.badRequest(ErrorCode.MEDIA_INVALID_TYPE, 'No file');
    const image = validateImage(file.buffer, { maxFileSizeBytes: this.config.get('MEDIA_MAX_FILE_SIZE_BYTES') });

    const pending = await this.prisma.media.count({ where: { uploaderId: userId, listingId: null } });
    if (pending >= MAX_PENDING_UPLOADS) throw AppException.conflict(ErrorCode.MEDIA_LIMIT_REACHED, 'Too many pending uploads');

    let stored;
    try {
      stored = await this.storage.store({
        buffer: file.buffer,
        mimeType: image.mimeType,
        filename: `upload.${image.mimeType.split('/')[1]}`,
        caption: `u:${userId}`,
      });
    } catch (e) {
      this.logger.error(`Media upload failed: ${(e as Error).message}`);
      throw new AppException(ErrorCode.MEDIA_UPLOAD_FAILED, HttpStatus.BAD_GATEWAY, 'Upload failed, please retry');
    }

    const media = await this.prisma.media.create({
      data: {
        uploaderId: userId,
        telegramFileId: stored.fileId,
        telegramFileUniqueId: stored.fileUniqueId,
        telegramThumbFileId: stored.thumbFileId,
        telegramChatId: stored.location.chatId,
        telegramMessageId: stored.location.messageId,
        mimeType: image.mimeType,
        fileSize: stored.fileSize,
        width: stored.width ?? image.width,
        height: stored.height ?? image.height,
        originalName: file.originalname?.slice(0, 255) ?? null,
      },
    });
    return toMediaItem(media, this.signer);
  }

  async getItem(id: string, viewer: AuthenticatedUser | undefined): Promise<MediaItem> {
    const media = await this.findViewable(id, viewer);
    return toMediaItem(media, this.signer);
  }

  async remove(id: string, user: AuthenticatedUser): Promise<void> {
    const media = await this.prisma.media.findUnique({ where: { id }, include: { listing: { select: { status: true } } } });
    if (!media || media.uploaderId !== user.id) throw AppException.notFound(ErrorCode.MEDIA_NOT_FOUND);
    await this.prisma.media.delete({ where: { id } });
    await this.storage.remove({ location: { chatId: media.telegramChatId, messageId: media.telegramMessageId } });
  }

  /** Serves bytes for a signed URL. Authorization is the signature (issued only to authorized viewers). */
  async content(id: string, size: MediaSize, exp: number, sig: string): Promise<MediaDownload> {
    if (!this.signer.verify(id, size, exp, sig)) throw AppException.notFound(ErrorCode.MEDIA_NOT_FOUND);
    const media = await this.prisma.media.findUnique({
      where: { id },
      select: { telegramFileId: true, telegramThumbFileId: true },
    });
    if (!media) throw AppException.notFound(ErrorCode.MEDIA_NOT_FOUND);

    const cacheKey = `media:thumb:${id}`;
    if (size === 'thumb') {
      const cached = await this.cache.get<Buffer>(cacheKey);
      if (cached) return { body: cached, contentType: 'image/jpeg' };
    }
    try {
      const download = await this.storage.fetch({ fileId: media.telegramFileId, thumbFileId: media.telegramThumbFileId }, size);
      if (size === 'thumb' && download.body.length <= THUMB_CACHE_MAX_BYTES) {
        await this.cache.set(cacheKey, download.body, THUMB_CACHE_TTL);
      }
      return download;
    } catch (e) {
      if (e instanceof MediaStorageUnavailableError) {
        throw new AppException(
          ErrorCode.MEDIA_UNAVAILABLE,
          e.permanent ? HttpStatus.GONE : HttpStatus.SERVICE_UNAVAILABLE,
          'Media temporarily unavailable',
        );
      }
      throw e;
    }
  }

  /**
   * Attach uploads to a listing (in the caller's transaction). Every id must belong to the user and be
   * unattached or already attached to this listing. Media no longer in the list are detached (and later
   * cleaned up by the cleanup job).
   */
  async syncListingMedia(tx: Tx, listingId: string, userId: string, mediaIds: string[]): Promise<void> {
    const max = this.config.get('MEDIA_MAX_IMAGES_PER_LISTING');
    const unique = [...new Set(mediaIds)];
    if (unique.length > max) throw AppException.badRequest(ErrorCode.MEDIA_LIMIT_REACHED, `At most ${max} images`);

    if (unique.length) {
      const owned = await tx.media.findMany({
        where: { id: { in: unique }, uploaderId: userId, OR: [{ listingId: null }, { listingId }] },
        select: { id: true },
      });
      if (owned.length !== unique.length) throw AppException.badRequest(ErrorCode.MEDIA_NOT_FOUND, 'Unknown media');
    }
    await tx.media.updateMany({ where: { listingId, id: { notIn: unique } }, data: { listingId: null } });
    for (const [index, id] of unique.entries()) {
      await tx.media.update({ where: { id }, data: { listingId, sortOrder: index } });
    }
  }

  private async findViewable(id: string, viewer: AuthenticatedUser | undefined) {
    const media = await this.prisma.media.findUnique({
      where: { id },
      include: { listing: { select: { status: true, userId: true } } },
    });
    if (!media) throw AppException.notFound(ErrorCode.MEDIA_NOT_FOUND);
    const isUploader = viewer?.id === media.uploaderId;
    const isModerator = hasRole(viewer, UserRole.MODERATOR);
    const isPublic = !!media.listing && (PUBLIC_LISTING_STATUSES as readonly ListingStatus[]).includes(media.listing.status);
    if (!isUploader && !isModerator && !isPublic) throw AppException.notFound(ErrorCode.MEDIA_NOT_FOUND);
    return media;
  }
}
