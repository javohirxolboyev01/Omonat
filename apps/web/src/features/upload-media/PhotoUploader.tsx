import { useEffect, useRef, useState } from 'react';
import { ErrorCode, MEDIA_DEFAULTS } from '@omonat/constants';
import type { MediaItem } from '@omonat/shared-types';
import { useTranslation } from 'react-i18next';
import { api, errorMessage, readBytes } from '@/shared/api';
import { cn } from '@/shared/lib/cn';
import { CameraIcon, ChevronLeftIcon, ChevronRightIcon, CloseIcon, ImageWithFallback, Spinner, toast } from '@/shared/ui';
import { compressImage } from './compress';
import { precheckImageFile, validateImageFile } from './validate';

interface PendingUpload {
  key: string;
  previewUrl: string;
  /** 0..1 once pieces start arriving. */
  progress?: number;
}

/**
 * Uploads photos immediately (POST /media/upload) and reports the resulting media items.
 * Order in `value` is the display order; the first photo is the cover.
 */
export function PhotoUploader({
  value,
  onChange,
  max = MEDIA_DEFAULTS.MAX_IMAGES_PER_LISTING,
  hint,
}: {
  value: MediaItem[];
  onChange: (items: MediaItem[]) => void;
  /** Maximum number of images (defaults to the per-listing limit). */
  max?: number;
  /** Replaces the default "up to N photos" hint. */
  hint?: string;
}) {
  const { t } = useTranslation();
  const input = useRef<HTMLInputElement>(null);
  const [pending, setPending] = useState<PendingUpload[]>([]);
  const latest = useRef(value);
  latest.current = value;
  /** Uploaded in this session and not yet attached to a listing — safe to delete on removal. */
  const sessionUploads = useRef(new Set<string>());

  useEffect(() => () => pending.forEach((p) => URL.revokeObjectURL(p.previewUrl)), [pending]);

  const onFiles = async (files: FileList | null) => {
    if (!files) return;
    let count = latest.current.length + pending.length;
    for (const file of Array.from(files)) {
      const problem = count >= max ? ErrorCode.MEDIA_LIMIT_REACHED : precheckImageFile(file, count);
      if (problem) {
        toast.error(t(`errors:${problem}`, { max }));
        continue;
      }
      count += 1;
      const key = `${file.name}-${file.size}-${Math.random().toString(36).slice(2)}`;
      const upload: PendingUpload = { key, previewUrl: URL.createObjectURL(file) };
      setPending((p) => [...p, upload]);
      try {
        // Size/type are checked after compression: a 12 MB phone photo shrinks to a few hundred KB.
        const small = await compressImage(file);
        const invalid = validateImageFile(small);
        if (invalid) {
          toast.error(t(`errors:${invalid}`, { max }));
          continue;
        }
        const bytes = await readBytes(small);
        const media = await api.media.uploadInChunks(bytes, small.name, {
          onProgress: (progress) => setPending((p) => p.map((x) => (x.key === key ? { ...x, progress } : x))),
        });
        sessionUploads.current.add(media.id);
        onChange([...latest.current, media]);
      } catch (e) {
        toast.error(errorMessage(e, t));
      } finally {
        setPending((p) => p.filter((x) => x.key !== key));
      }
    }
    if (input.current) input.current.value = '';
  };

  const remove = (id: string) => {
    onChange(latest.current.filter((m) => m.id !== id));
    if (sessionUploads.current.has(id)) {
      sessionUploads.current.delete(id);
      void api.media.remove(id).catch(() => undefined);
    }
  };

  const move = (index: number, delta: number) => {
    const next = [...latest.current];
    const target = index + delta;
    if (target < 0 || target >= next.length) return;
    [next[index], next[target]] = [next[target]!, next[index]!];
    onChange(next);
  };

  const canAdd = value.length + pending.length < max;

  return (
    <div className="space-y-2">
      <div className="grid grid-cols-3 gap-2">
        {value.map((m, i) => (
          <div key={m.id} className="relative aspect-square overflow-hidden rounded-xl">
            <ImageWithFallback src={m.thumbUrl} alt={t('create:photoN', { n: i + 1 })} className="h-full w-full" />
            {i === 0 && max > 1 ? (
              <span className="absolute bottom-1 left-1 rounded-md bg-black/60 px-1.5 text-[11px] text-white">{t('create:cover')}</span>
            ) : null}
            <button
              type="button"
              onClick={() => remove(m.id)}
              aria-label={t('create:removePhoto', { n: i + 1 })}
              className="absolute top-1 right-1 flex h-8 w-8 items-center justify-center rounded-full bg-black/60 text-white"
            >
              <CloseIcon size={16} />
            </button>
            <div className="absolute right-1 bottom-1 flex gap-1">
              {i > 0 ? (
                <button
                  type="button"
                  onClick={() => move(i, -1)}
                  aria-label={t('create:movePhotoLeft')}
                  className="flex h-7 w-7 items-center justify-center rounded-full bg-black/60 text-white"
                >
                  <ChevronLeftIcon size={14} />
                </button>
              ) : null}
              {i < value.length - 1 ? (
                <button
                  type="button"
                  onClick={() => move(i, 1)}
                  aria-label={t('create:movePhotoRight')}
                  className="flex h-7 w-7 items-center justify-center rounded-full bg-black/60 text-white"
                >
                  <ChevronRightIcon size={14} />
                </button>
              ) : null}
            </div>
          </div>
        ))}
        {pending.map((p) => (
          <div key={p.key} className="relative aspect-square overflow-hidden rounded-xl" aria-busy="true">
            <img src={p.previewUrl} alt="" className="h-full w-full object-cover opacity-50" />
            <div className="absolute inset-0 flex items-center justify-center text-white">
              {p.progress ? (
                <span className="rounded-md bg-black/60 px-1.5 text-sm font-medium">{Math.round(p.progress * 100)}%</span>
              ) : (
                <Spinner />
              )}
              <span className="sr-only">{t('create:uploading')}</span>
            </div>
          </div>
        ))}
        {canAdd ? (
          <button
            type="button"
            onClick={() => input.current?.click()}
            className={cn(
              'flex aspect-square flex-col items-center justify-center gap-1 rounded-xl border-2 border-dashed border-separator text-hint transition hover:border-brand hover:text-brand',
            )}
          >
            <CameraIcon />
            <span className="text-xs">{t('create:addPhoto')}</span>
          </button>
        ) : null}
      </div>
      <p className="px-1 text-xs text-hint">
        {hint ?? t('create:photosHint', { max, mb: Math.round(MEDIA_DEFAULTS.MAX_FILE_SIZE_BYTES / 1024 / 1024) })}
      </p>
      <input
        ref={input}
        type="file"
        // "image/*", not a MIME list: Telegram's Android WebView opens no picker for a comma-separated list.
        accept="image/*"
        multiple={max > 1}
        hidden
        onChange={(e) => void onFiles(e.target.files)}
      />
    </div>
  );
}
