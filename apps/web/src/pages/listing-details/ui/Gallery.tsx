import { useState } from 'react';
import type { MediaItem } from '@omonat/shared-types';
import { useTranslation } from 'react-i18next';
import { MediaImage } from '@/entities/media';
import { cn } from '@/shared/lib/cn';
import { CameraIcon, Sheet } from '@/shared/ui';

/** Swipeable gallery (CSS scroll-snap) with a full-size viewer. */
export function Gallery({ media, title }: { media: MediaItem[]; title: string }) {
  const { t } = useTranslation();
  const [index, setIndex] = useState(0);
  const [viewer, setViewer] = useState<number | null>(null);

  if (!media.length) {
    return (
      <div className="flex aspect-[4/3] items-center justify-center rounded-2xl bg-muted text-hint" role="img" aria-label={t('listing:noPhotos')}>
        <CameraIcon size={40} />
      </div>
    );
  }

  return (
    <div className="relative">
      <div
        className="no-scrollbar flex snap-x snap-mandatory overflow-x-auto rounded-2xl"
        onScroll={(e) => {
          const el = e.currentTarget;
          setIndex(Math.round(el.scrollLeft / el.clientWidth));
        }}
      >
        {media.map((m, i) => (
          <button
            key={m.id}
            type="button"
            className="aspect-[4/3] w-full shrink-0 snap-center"
            onClick={() => setViewer(i)}
            aria-label={t('listing:openPhoto', { n: i + 1, total: media.length })}
          >
            <MediaImage media={m} size="thumb" alt={`${title} — ${i + 1}`} className="h-full w-full" />
          </button>
        ))}
      </div>
      {media.length > 1 ? (
        <div className="absolute inset-x-0 bottom-2 flex justify-center gap-1.5" aria-hidden="true">
          {media.map((m, i) => (
            <span key={m.id} className={cn('h-1.5 rounded-full bg-white/90 transition-all', i === index ? 'w-4' : 'w-1.5 opacity-60')} />
          ))}
        </div>
      ) : null}
      <Sheet open={viewer !== null} onClose={() => setViewer(null)} title={t('listing:photoN', { n: (viewer ?? 0) + 1, total: media.length })} variant="dialog">
        {viewer !== null && media[viewer] ? (
          <div className="space-y-3">
            <MediaImage media={media[viewer]} size="full" alt={title} className="max-h-[70vh] w-full rounded-xl object-contain" />
            {media.length > 1 ? (
              <div className="flex justify-between">
                <button type="button" className="min-h-11 px-3 text-link disabled:opacity-40" disabled={viewer === 0} onClick={() => setViewer(viewer - 1)}>
                  {t('common:previous')}
                </button>
                <button
                  type="button"
                  className="min-h-11 px-3 text-link disabled:opacity-40"
                  disabled={viewer === media.length - 1}
                  onClick={() => setViewer(viewer + 1)}
                >
                  {t('common:next')}
                </button>
              </div>
            ) : null}
          </div>
        ) : null}
      </Sheet>
    </div>
  );
}
