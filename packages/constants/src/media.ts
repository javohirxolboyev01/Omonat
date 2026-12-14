/**
 * Default media limits. The API reads overrides from environment variables.
 *
 * Telegram Bot API constraints (verified against core.telegram.org/bots/api, Dec 2026):
 *  - sendPhoto: photo at most 10 MB, width + height <= 10000, aspect ratio <= 20.
 *  - getFile: bots can download files up to 20 MB; download links are valid for at least 1 hour.
 * Our defaults stay well inside those limits.
 */
export const MEDIA_DEFAULTS = {
  MAX_FILE_SIZE_BYTES: 8 * 1024 * 1024,
  MAX_IMAGES_PER_LISTING: 6,
  MIN_DIMENSION_PX: 100,
  MAX_DIMENSION_SUM_PX: 10000,
  MAX_ASPECT_RATIO: 20,
  ALLOWED_MIME_TYPES: ['image/jpeg', 'image/png', 'image/webp'] as const,
} as const;

export type AllowedImageMime = (typeof MEDIA_DEFAULTS.ALLOWED_MIME_TYPES)[number];

export const MEDIA_SIZES = ['thumb', 'full'] as const;
export type MediaSize = (typeof MEDIA_SIZES)[number];
