import type { MediaSize } from '@omonat/constants';

/**
 * Provider-independent media storage. Listing/media business logic depends only on this interface,
 * so Telegram can be replaced (S3, MinIO, …) without touching it. See docs/storage.md.
 */
export interface StoredMediaRef {
  /** Opaque reference for the full-size file. */
  fileId: string;
  /** Stable identity of the file content (de-duplication only). */
  fileUniqueId: string;
  /** Opaque reference for a small preview, if the provider generates one. */
  thumbFileId: string | null;
  width: number | null;
  height: number | null;
  fileSize: number;
  /** Provider-specific location, needed to delete the file later. */
  location: { chatId: bigint; messageId: number };
}

export interface MediaDownload {
  body: Buffer;
  contentType: string;
}

export interface MediaStorage {
  store(file: { buffer: Buffer; mimeType: string; filename: string; caption?: string }): Promise<StoredMediaRef>;
  fetch(ref: { fileId: string; thumbFileId: string | null }, size: MediaSize): Promise<MediaDownload>;
  remove(ref: { location: { chatId: bigint; messageId: number } }): Promise<void>;
}

export const MEDIA_STORAGE = Symbol('MEDIA_STORAGE');

export class MediaStorageUnavailableError extends Error {
  constructor(message: string, readonly permanent: boolean) {
    super(message);
    this.name = 'MediaStorageUnavailableError';
  }
}
