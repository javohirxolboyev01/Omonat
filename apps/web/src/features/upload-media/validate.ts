import { ErrorCode, MEDIA_DEFAULTS } from '@topdim/constants';

/** Client-side pre-checks (the API re-validates type by file signature, size and dimensions). */
export function validateImageFile(file: File, currentCount: number): ErrorCode | null {
  if (currentCount >= MEDIA_DEFAULTS.MAX_IMAGES_PER_LISTING) return ErrorCode.MEDIA_LIMIT_REACHED;
  if (!(MEDIA_DEFAULTS.ALLOWED_MIME_TYPES as readonly string[]).includes(file.type)) return ErrorCode.MEDIA_INVALID_TYPE;
  if (file.size > MEDIA_DEFAULTS.MAX_FILE_SIZE_BYTES) return ErrorCode.MEDIA_TOO_LARGE;
  return null;
}
