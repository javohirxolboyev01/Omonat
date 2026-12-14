import { useInfiniteQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { ListingCard, ListingCardSkeleton } from '@/entities/listing';
import { api, errorMessage, qk } from '@/shared/api';
import { EmptyState, ErrorState, HeartIcon, InfiniteList, PageHeader } from '@/shared/ui';

export function FavoritesPage() {
  const { t } = useTranslation();
  const query = useInfiniteQuery({
    queryKey: qk.favorites,
    queryFn: ({ pageParam }) => api.favorites.list({ page: pageParam, pageSize: 20 }),
    initialPageParam: 1,
    getNextPageParam: (last) => (last.hasMore ? last.page + 1 : undefined),
  });
  const items = query.data?.pages.flatMap((p) => p.items) ?? [];
  return (
    <div className="space-y-4">
      <PageHeader title={t('listing:favoritesTitle')} />
      {query.isLoading ? (
        <div className="space-y-2">
          {Array.from({ length: 4 }, (_, i) => (
            <ListingCardSkeleton key={i} />
          ))}
        </div>
      ) : query.isError ? (
        <ErrorState message={errorMessage(query.error, t)} onRetry={() => void query.refetch()} />
      ) : !items.length ? (
        <EmptyState icon={<HeartIcon />} title={t('listing:favoritesEmpty')} description={t('listing:favoritesEmptyHint')} />
      ) : (
        <InfiniteList hasMore={query.hasNextPage} loadingMore={query.isFetchingNextPage} onLoadMore={() => void query.fetchNextPage()}>
          <ul className="space-y-2">
            {items.map((f) => (
              <li key={f.listing.id}>
                <ListingCard listing={f.listing} showStatus />
              </li>
            ))}
          </ul>
        </InfiniteList>
      )}
    </div>
  );
}
