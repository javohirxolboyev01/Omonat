import { Injectable, Logger } from '@nestjs/common';
import { AppConfig } from '../../config/app-config.service';

export class TelegramApiError extends Error {
  constructor(
    readonly method: string,
    readonly errorCode: number,
    readonly description: string,
    readonly retryAfter?: number,
  ) {
    // The bot token is never part of the message.
    super(`Telegram ${method} failed (${errorCode}): ${description}`);
    this.name = 'TelegramApiError';
  }

  /** The user blocked the bot or deleted their account: stop messaging them. */
  get isRecipientUnavailable(): boolean {
    return this.errorCode === 403 || (this.errorCode === 400 && /chat not found|user is deactivated/i.test(this.description));
  }

  get isRetryable(): boolean {
    return this.errorCode === 429 || this.errorCode >= 500;
  }
}

export interface TgPhotoSize {
  file_id: string;
  file_unique_id: string;
  width: number;
  height: number;
  file_size?: number;
}

export interface TgMessage {
  message_id: number;
  chat: { id: number };
  photo?: TgPhotoSize[];
}

export interface TgFile {
  file_id: string;
  file_unique_id: string;
  file_size?: number;
  file_path?: string;
}

export type InlineButton = { text: string; url: string } | { text: string; web_app: { url: string } };

/**
 * Minimal Telegram Bot API client over fetch. Used by the API process for media storage and
 * notifications. (The bot process uses grammY for update handling.)
 */
@Injectable()
export class TelegramBotApiClient {
  private readonly logger = new Logger(TelegramBotApiClient.name);
  private readonly base: string;
  private readonly fileBase: string;

  constructor(config: AppConfig) {
    const root = config.get('TELEGRAM_API_BASE_URL').replace(/\/$/, '');
    const token = config.get('TELEGRAM_BOT_TOKEN');
    this.base = `${root}/bot${token}`;
    this.fileBase = `${root}/file/bot${token}`;
  }

  async call<T>(method: string, payload: Record<string, unknown> | FormData, timeoutMs = 15000): Promise<T> {
    const isForm = payload instanceof FormData;
    let res: Response;
    try {
      res = await fetch(`${this.base}/${method}`, {
        method: 'POST',
        headers: isForm ? undefined : { 'Content-Type': 'application/json' },
        body: isForm ? payload : JSON.stringify(payload),
        signal: AbortSignal.timeout(timeoutMs),
      });
    } catch (e) {
      throw new TelegramApiError(method, 599, `network error: ${(e as Error).name}`);
    }
    const json = (await res.json().catch(() => null)) as
      | { ok: true; result: T }
      | { ok: false; error_code: number; description: string; parameters?: { retry_after?: number } }
      | null;
    if (!json) throw new TelegramApiError(method, res.status || 599, 'invalid response');
    if (!json.ok) {
      const err = new TelegramApiError(method, json.error_code, json.description, json.parameters?.retry_after);
      this.logger.warn(err.message);
      throw err;
    }
    return json.result;
  }

  sendMessage(chatId: number | bigint | string, html: string, buttons?: InlineButton[][]) {
    return this.call<TgMessage>('sendMessage', {
      chat_id: chatId.toString(),
      text: html,
      parse_mode: 'HTML',
      link_preview_options: { is_disabled: true },
      reply_markup: buttons?.length ? { inline_keyboard: buttons } : undefined,
    });
  }

  sendPhoto(chatId: string, file: Buffer, filename: string, mimeType: string, caption?: string) {
    const form = new FormData();
    form.append('chat_id', chatId);
    form.append('disable_notification', 'true');
    if (caption) form.append('caption', caption.slice(0, 1024));
    form.append('photo', new Blob([new Uint8Array(file)], { type: mimeType }), filename);
    return this.call<TgMessage>('sendPhoto', form, 60000);
  }

  getFile(fileId: string) {
    return this.call<TgFile>('getFile', { file_id: fileId });
  }

  deleteMessage(chatId: string, messageId: number) {
    return this.call<boolean>('deleteMessage', { chat_id: chatId, message_id: messageId });
  }

  /** Download a file by its (temporary) file_path. Links are valid for at least one hour. */
  async download(filePath: string, timeoutMs = 30000): Promise<Buffer> {
    let res: Response;
    try {
      res = await fetch(`${this.fileBase}/${filePath}`, { signal: AbortSignal.timeout(timeoutMs) });
    } catch (e) {
      throw new TelegramApiError('download', 599, `network error: ${(e as Error).name}`);
    }
    if (!res.ok) throw new TelegramApiError('download', res.status, res.statusText);
    return Buffer.from(await res.arrayBuffer());
  }
}
