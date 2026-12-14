import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { countActiveFilters, FiltersSheet, type SearchFilters } from '@/features/filter-listings';
import { SearchInput } from '@/features/search-listings';
import { useDebouncedValue } from '@/shared/hooks/useDebouncedValue';
import { FilterIcon, IconButton } from '@/shared/ui';

/** Search box + filters button. Text changes are debounced (300ms) before updating results. */
export function SearchPanel({ filters, onChange }: { filters: SearchFilters; onChange: (f: SearchFilters) => void }) {
  const { t } = useTranslation();
  const [text, setText] = useState(filters.q ?? '');
  const [open, setOpen] = useState(false);
  const debounced = useDebouncedValue(text, 300);

  useEffect(() => {
    setText(filters.q ?? '');
  }, [filters.q]);

  useEffect(() => {
    const q = debounced.trim() || undefined;
    if (q !== (filters.q || undefined)) onChange({ ...filters, q });
    // Only react to debounced text changes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [debounced]);

  const active = countActiveFilters(filters);
  return (
    <div className="flex items-start gap-2">
      <div className="flex-1">
        <SearchInput value={text} onChange={setText} onCommit={(q) => onChange({ ...filters, q: q || undefined })} />
      </div>
      <IconButton
        label={t('search:filters')}
        badge={active}
        onClick={() => setOpen(true)}
        className="h-12 w-12 rounded-2xl border border-separator bg-surface"
      >
        <FilterIcon />
      </IconButton>
      <FiltersSheet open={open} onClose={() => setOpen(false)} value={filters} onApply={onChange} />
    </div>
  );
}
