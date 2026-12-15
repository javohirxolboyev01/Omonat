import { ErrorCode, MEDIA_DEFAULTS } from '@topdim/constants';

const ALLOWED = MEDIA_DEFAULTS.ALLOWED_MIME_TYPES as readonly string[];
const IMAGE_EXT = /\.(jpe?g|png|webp|heic|heif|avif|gif|bmp)$/i;

export const isAllowedType = (type: string) => ALLOWED.includes(type);

/**
 * Before compression: is this a photo at all? Phone pickers may report HEIC or an empty type, so anything
 * image-like passes here and is converted to JPEG by compressImage.
 */
export function precheckImageFile(file: File, currentCount: number): ErrorCode | null {
  if (currentCount >= MEDIA_DEFAULTS.MAX_IMAGES_PER_LISTING) return ErrorCode.MEDIA_LIMIT_REACHED;
  const looksLikeImage = file.type.startsWith('image/') || (!file.type && IMAGE_EXT.test(file.name));
  return looksLikeImage ? null : ErrorCode.MEDIA_INVALID_TYPE;
}

/** After compression: what the API accepts (it re-validates by file signature, size and dimensions). */
export function validateImageFile(file: File): ErrorCode | null {
  if (!isAllowedType(file.type)) return ErrorCode.MEDIA_INVALID_TYPE;
  if (file.size > MEDIA_DEFAULTS.MAX_FILE_SIZE_BYTES) return ErrorCode.MEDIA_TOO_LARGE;
  return null;
}
