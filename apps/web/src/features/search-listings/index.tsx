import { useId, useState } from 'react';
import { keepPreviousData, useInfiniteQuery, useQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { api, qk } from '@/shared/api';
import { useDebouncedValue } from '@/shared/hooks/useDebouncedValue';
import { CloseIcon, SearchIcon } from '@/shared/ui';
import type { SearchFilters } from '@/features/filter-listings';

export function useSearchListings(filters: SearchFilters) {
  return useInfiniteQuery({
    queryKey: qk.search(filters),
    queryFn: ({ pageParam, signal }) => api.search.listings({ ...filters, page: pageParam, pageSize: 20 }, signal),
    initialPageParam: 1,
    getNextPageParam: (last) => (last.hasMore ? last.page + 1 : undefined),
    placeholderData: keepPreviousData,
  });
}

export function useSearchSuggestions(q: string) {
  const debounced = useDebouncedValue(q.trim(), 300);
  return useQuery({
    queryKey: qk.suggestions(debounced),
    queryFn: ({ signal }) => api.search.suggestions(debounced, signal),
    enabled: debounced.length >= 2,
    staleTime: 60_000,
  });
}

/**
 * Text input with debounced suggestions. `onCommit` fires on submit or when a suggestion is chosen;
 * `onChange` reports every keystroke so callers can debounce live results.
 */
export function SearchInput({
  value,
  onChange,
  onCommit,
  autoFocus,
  withSuggestions = true,
}: {
  value: string;
  onChange: (v: string) => void;
  onCommit: (v: string) => void;
  autoFocus?: boolean;
  withSuggestions?: boolean;
}) {
  const { t } = useTranslation();
  const listId = useId();
  const [focused, setFocused] = useState(false);
  const suggestions = useSearchSuggestions(withSuggestions && focused ? value : '');
  const items = suggestions.data ?? [];
  const showList = withSuggestions && focused && items.length > 0;

  return (
    <form
      role="search"
      className="relative"
      onSubmit={(e) => {
        e.preventDefault();
        onCommit(value.trim());
        (document.activeElement as HTMLElement | null)?.blur();
      }}
    >
      <SearchIcon size={20} className="pointer-events-none absolute top-1/2 left-4 -translate-y-1/2 text-hint" />
      <input
        type="search"
        value={value}
        autoFocus={autoFocus}
        onChange={(e) => onChange(e.target.value)}
        onFocus={() => setFocused(true)}
        onBlur={() => setTimeout(() => setFocused(false), 150)}
        placeholder={t('search:placeholder')}
        aria-label={t('search:placeholder')}
        aria-autocomplete="list"
        aria-controls={showList ? listId : undefined}
        aria-expanded={showList}
        role="combobox"
        maxLength={100}
        enterKeyHint="search"
        className="min-h-[52px] w-full rounded-2xl border border-transparent bg-muted pr-12 pl-12 text-base caret-brand transition-[background-color,border-color,box-shadow] duration-150 placeholder:text-hint/80 focus:border-brand focus:bg-surface focus:shadow-[0_0_0_4px_rgba(15,138,95,0.12)] focus:outline-none [&::-webkit-search-cancel-button]:hidden"
      />
      {value ? (
        <button
          type="button"
          aria-label={t('search:clear')}
          onClick={() => {
            onChange('');
            onCommit('');
          }}
          className="pressable absolute top-1/2 right-2 flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-full bg-[#e3e8e2] text-fg/70"
        >
          <CloseIcon size={18} />
        </button>
      ) : null}
      {showList ? (
        <ul id={listId} role="listbox" className="animate-fade-in absolute inset-x-0 top-full z-20 mt-2 overflow-hidden rounded-2xl border border-separator bg-surface shadow-[0_16px_40px_-16px_rgba(11,26,19,0.35)]">
          {items.map((s) => (
            <li key={`${s.text}-${s.categoryId ?? ''}`} role="option" aria-selected={false}>
              <button
                type="button"
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => {
                  onChange(s.text);
                  onCommit(s.text);
                  setFocused(false);
                }}
                className="flex min-h-12 w-full items-center gap-3 px-4 text-left text-[15px] hover:bg-muted active:bg-[#eaeee9]"
              >
                <SearchIcon size={16} className="text-hint" />
                {s.text}
              </button>
            </li>
          ))}
        </ul>
      ) : null}
    </form>
  );
}
