import { useSearchParams } from 'react-router';
import { useTranslation } from 'react-i18next';
import { filtersFromParams, filtersToParams, type SearchFilters } from '@/features/filter-listings';
import { useSearchListings } from '@/features/search-listings';
import { ListingFeed } from '@/widgets/listing-feed';
import { SearchPanel } from '@/widgets/search-panel';
import { EmptyState, SearchIcon } from '@/shared/ui';

export function SearchPage() {
  const { t } = useTranslation();
  const [params, setParams] = useSearchParams();
  const filters = filtersFromParams(params);
  const query = useSearchListings(filters);
  const total = query.data?.pages[0]?.total;

  const update = (next: SearchFilters) => setParams(filtersToParams(next), { replace: true });

  return (
    <div className="space-y-4">
      <SearchPanel filters={filters} onChange={update} />
      {total !== undefined && !query.isLoading ? (
        <p className="px-1 text-sm text-hint" aria-live="polite">
          {t('search:resultsCount', { count: total })}
        </p>
      ) : null}
      <ListingFeed
        query={query}
        empty={<EmptyState icon={<SearchIcon />} title={t('search:noResults')} description={t('search:noResultsHint')} />}
      />
    </div>
  );
}
