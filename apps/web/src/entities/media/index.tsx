import type { MediaItem } from '@omonat/shared-types';
import { ImageWithFallback } from '@/shared/ui';

/** Renders an API media item (signed URL served by the Omonat API, never a Telegram URL). */
export function MediaImage({ media, size = 'thumb', alt, className }: { media: MediaItem; size?: 'thumb' | 'full'; alt: string; className?: string }) {
  return (
    <ImageWithFallback
      src={size === 'thumb' ? media.thumbUrl : media.url}
      alt={alt}
      width={media.width ?? undefined}
      height={media.height ?? undefined}
      className={className}
    />
  );
}
