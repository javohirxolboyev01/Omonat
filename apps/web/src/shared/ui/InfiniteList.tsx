import { useEffect, useRef, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { Spinner } from './feedback';

/** Triggers `onLoadMore` when the sentinel scrolls into view. */
export function InfiniteList({
  children,
  hasMore,
  loadingMore,
  onLoadMore,
}: {
  children: ReactNode;
  hasMore: boolean;
  loadingMore: boolean;
  onLoadMore: () => void;
}) {
  const { t } = useTranslation();
  const sentinel = useRef<HTMLDivElement>(null);
  const cb = useRef(onLoadMore);
  cb.current = onLoadMore;

  useEffect(() => {
    const el = sentinel.current;
    if (!el || !hasMore || typeof IntersectionObserver === 'undefined') return;
    const io = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) cb.current();
      },
      { rootMargin: '400px 0px' },
    );
    io.observe(el);
    return () => io.disconnect();
  }, [hasMore]);

  return (
    <>
      {children}
      <div ref={sentinel} className="flex justify-center py-4 text-hint">
        {loadingMore ? <Spinner /> : null}
        {hasMore && !loadingMore ? (
          <button type="button" className="min-h-11 rounded-xl px-4 text-sm text-link" onClick={() => cb.current()}>
            {t('common:loadMore')}
          </button>
        ) : null}
      </div>
    </>
  );
}

export function Pagination({ page, hasMore, onChange }: { page: number; hasMore: boolean; onChange: (p: number) => void }) {
  const { t } = useTranslation();
  return (
    <div className="flex items-center justify-center gap-3 py-3 text-sm">
      <button
        type="button"
        disabled={page <= 1}
        onClick={() => onChange(page - 1)}
        className="min-h-10 rounded-lg border border-separator px-3 disabled:opacity-40"
      >
        {t('common:previous')}
      </button>
      <span className="text-hint">{t('common:pageN', { page })}</span>
      <button
        type="button"
        disabled={!hasMore}
        onClick={() => onChange(page + 1)}
        className="min-h-10 rounded-lg border border-separator px-3 disabled:opacity-40"
      >
        {t('common:next')}
      </button>
    </div>
  );
}
