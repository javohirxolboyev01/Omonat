import { Injectable } from '@nestjs/common';
import { ErrorCode, MEDIA_DEFAULTS } from '@omonat/constants';
import { AppException } from '../../common/exceptions/app.exception';

/** A chunked upload not finished within this time is dropped. */
const SESSION_TTL_MS = 10 * 60_000;
/** Uploads one user may have in progress at once (the Mini App sends photos one by one). */
const MAX_SESSIONS_PER_USER = 3;
export const MAX_CHUNK_BYTES = 64 * 1024;
export const MAX_CHUNKS = Math.ceil(MEDIA_DEFAULTS.MAX_FILE_SIZE_BYTES / 1024) + 1;

interface Session {
  userId: string;
  chunks: Map<number, Buffer>;
  bytes: number;
  touchedAt: number;
}

/**
 * Holds the pieces of photos uploaded in small chunks until the client asks to finish them.
 * iOS Telegram WebView uploads one large request body at a few KB/s and then drops it, while small
 * requests go through at once, so the Mini App sends photos as ~15 KB pieces.
 * In memory: the API runs as a single instance; a restart only loses uploads in progress.
 */
@Injectable()
export class MediaChunkStore {
  private readonly sessions = new Map<string, Session>();
  private readonly now = () => Date.now();

  put(userId: string, uploadId: string, index: number, data: Buffer, maxBytes: number): void {
    this.sweep();
    if (!Number.isInteger(index) || index < 0 || index >= MAX_CHUNKS) {
      throw AppException.badRequest(ErrorCode.VALIDATION_FAILED, 'Bad chunk index');
    }
    if (!data.length || data.length > MAX_CHUNK_BYTES) {
      throw AppException.badRequest(ErrorCode.VALIDATION_FAILED, 'Bad chunk size');
    }
    const key = `${userId}:${uploadId}`;
    let session = this.sessions.get(key);
    if (!session) {
      const open = [...this.sessions.values()].filter((s) => s.userId === userId).length;
      if (open >= MAX_SESSIONS_PER_USER) {
        throw AppException.conflict(ErrorCode.MEDIA_LIMIT_REACHED, 'Too many uploads in progress');
      }
      session = { userId, chunks: new Map(), bytes: 0, touchedAt: this.now() };
      this.sessions.set(key, session);
    }
    // A retried chunk replaces the earlier copy.
    const bytes = session.bytes - (session.chunks.get(index)?.length ?? 0) + data.length;
    if (bytes > maxBytes) {
      this.sessions.delete(key);
      throw AppException.badRequest(ErrorCode.MEDIA_TOO_LARGE, 'File too large');
    }
    session.chunks.set(index, Buffer.from(data));
    session.bytes = bytes;
    session.touchedAt = this.now();
  }

  /** Joins chunks 0..count-1 and forgets the upload. Throws if any chunk is missing. */
  take(userId: string, uploadId: string, count: number): Buffer {
    this.sweep();
    const key = `${userId}:${uploadId}`;
    const session = this.sessions.get(key);
    if (!session) throw AppException.notFound(ErrorCode.MEDIA_NOT_FOUND, 'Upload not found or expired');
    if (!Number.isInteger(count) || count < 1 || count !== session.chunks.size) {
      throw AppException.badRequest(ErrorCode.MEDIA_UPLOAD_FAILED, 'Upload incomplete, please retry');
    }
    const parts: Buffer[] = [];
    for (let i = 0; i < count; i++) {
      const part = session.chunks.get(i);
      if (!part) throw AppException.badRequest(ErrorCode.MEDIA_UPLOAD_FAILED, 'Upload incomplete, please retry');
      parts.push(part);
    }
    this.sessions.delete(key);
    return Buffer.concat(parts);
  }

  private sweep(): void {
    const cutoff = this.now() - SESSION_TTL_MS;
    for (const [key, s] of this.sessions) if (s.touchedAt < cutoff) this.sessions.delete(key);
  }
}
