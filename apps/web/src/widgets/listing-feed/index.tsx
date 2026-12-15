import type { InfiniteData } from '@tanstack/react-query';
import type { ListingSummary, Paginated } from '@omonat/shared-types';
import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { ListingCard, ListingCardSkeleton } from '@/entities/listing';
import { errorMessage } from '@/shared/api';
import { EmptyState, ErrorState, InfiniteList } from '@/shared/ui';

/** Vertical, infinitely scrolling list of listing cards with loading/empty/error states. */
export function ListingFeed({
  query,
  empty,
  showStatus,
}: {
  query: {
    data: InfiniteData<Paginated<ListingSummary>> | undefined;
    isLoading: boolean;
    isError: boolean;
    error: unknown;
    refetch: () => unknown;
    hasNextPage: boolean;
    isFetchingNextPage: boolean;
    fetchNextPage: () => unknown;
  };
  empty?: ReactNode;
  showStatus?: boolean;
}) {
  const { t } = useTranslation();
  if (query.isLoading) {
    return (
      <div className="divide-y divide-separator" aria-busy="true">
        {Array.from({ length: 5 }, (_, i) => (
          <ListingCardSkeleton key={i} />
        ))}
      </div>
    );
  }
  if (query.isError) return <ErrorState message={errorMessage(query.error, t)} onRetry={() => void query.refetch()} />;
  const items = query.data?.pages.flatMap((p) => p.items) ?? [];
  if (!items.length) return <>{empty ?? <EmptyState title={t('listing:emptyTitle')} description={t('listing:emptyText')} />}</>;
  return (
    <InfiniteList
      hasMore={query.hasNextPage}
      loadingMore={query.isFetchingNextPage}
      onLoadMore={() => {
        if (query.hasNextPage && !query.isFetchingNextPage) void query.fetchNextPage();
      }}
    >
      <ul className="divide-y divide-separator">
        {items.map((l) => (
          <li key={l.id}>
            <ListingCard listing={l} showStatus={showStatus} />
          </li>
        ))}
      </ul>
    </InfiniteList>
  );
}

/** Horizontal strip used on Home. */
export function ListingStrip({
  items,
  isLoading,
  isError,
  onRetry,
}: {
  items: ListingSummary[] | undefined;
  isLoading: boolean;
  isError: boolean;
  onRetry: () => void;
}) {
  const { t } = useTranslation();
  if (isError) {
    return (
      <button type="button" onClick={onRetry} className="px-1 text-sm text-link">
        {t('common:retry')}
      </button>
    );
  }
  return (
    <div className="no-scrollbar -mx-4 flex snap-x gap-3 overflow-x-auto scroll-px-4 px-4 pb-1 [&>*]:snap-start">
      {isLoading
        ? Array.from({ length: 3 }, (_, i) => <ListingCardSkeleton key={i} layout="tile" />)
        : items?.length
          ? items.map((l) => <ListingCard key={l.id} listing={l} layout="tile" />)
          : <p className="px-1 text-sm text-hint">{t('listing:noneYet')}</p>}
    </div>
  );
}
