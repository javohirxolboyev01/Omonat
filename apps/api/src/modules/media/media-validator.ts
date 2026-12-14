import { ErrorCode, MEDIA_DEFAULTS, type AllowedImageMime } from '@topdim/constants';
import { imageSize } from 'image-size';
import { AppException } from '../../common/exceptions/app.exception';

export interface MediaLimits {
  maxFileSizeBytes: number;
}

/**
 * Detect the real image type from its signature ("magic bytes"). The client-declared MIME type
 * and file extension are ignored: they are trivially forged.
 */
export function detectImageMime(buf: Buffer): AllowedImageMime | null {
  if (buf.length >= 3 && buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) return 'image/jpeg';
  if (buf.length >= 8 && buf.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return 'image/png';
  if (buf.length >= 12 && buf.toString('ascii', 0, 4) === 'RIFF' && buf.toString('ascii', 8, 12) === 'WEBP') return 'image/webp';
  return null;
}

export interface ValidatedImage {
  mimeType: AllowedImageMime;
  width: number;
  height: number;
}

/** Validates type (by signature), size and dimensions against our limits and Telegram's sendPhoto limits. */
export function validateImage(buf: Buffer, limits: MediaLimits): ValidatedImage {
  if (!buf.length) throw AppException.badRequest(ErrorCode.MEDIA_INVALID_TYPE, 'Empty file');
  if (buf.length > limits.maxFileSizeBytes) throw AppException.badRequest(ErrorCode.MEDIA_TOO_LARGE, 'File too large');

  const mimeType = detectImageMime(buf);
  if (!mimeType || !(MEDIA_DEFAULTS.ALLOWED_MIME_TYPES as readonly string[]).includes(mimeType)) {
    throw AppException.badRequest(ErrorCode.MEDIA_INVALID_TYPE, 'Unsupported image type');
  }

  let width: number | undefined;
  let height: number | undefined;
  try {
    ({ width, height } = imageSize(buf));
  } catch {
    throw AppException.badRequest(ErrorCode.MEDIA_INVALID_TYPE, 'Corrupted image');
  }
  if (!width || !height) throw AppException.badRequest(ErrorCode.MEDIA_INVALID_TYPE, 'Corrupted image');

  const tooSmall = Math.min(width, height) < MEDIA_DEFAULTS.MIN_DIMENSION_PX;
  const tooBig = width + height > MEDIA_DEFAULTS.MAX_DIMENSION_SUM_PX;
  const badRatio = Math.max(width, height) / Math.min(width, height) > MEDIA_DEFAULTS.MAX_ASPECT_RATIO;
  if (tooSmall || tooBig || badRatio) throw AppException.badRequest(ErrorCode.MEDIA_INVALID_DIMENSIONS, 'Invalid image dimensions');

  return { mimeType, width, height };
}
