import type { Category } from '@topdim/shared-types';
import { useTranslation } from 'react-i18next';
import { buildCategoryTree, useCategories } from '@/entities/category';
import { cn } from '@/shared/lib/cn';
import { CategoryIcon, Skeleton } from '@/shared/ui';

/** Grid of top-level categories. Used on Home (navigation) and in the listing wizard (selection). */
export function CategoryGrid({
  onSelect,
  selectedId,
  limit,
}: {
  onSelect: (category: Category) => void;
  selectedId?: string | null;
  limit?: number;
}) {
  const { t } = useTranslation();
  const { data, isLoading, isError, refetch } = useCategories();
  if (isLoading) {
    return (
      <div className="grid grid-cols-4 gap-2">
        {Array.from({ length: limit ?? 8 }, (_, i) => (
          <Skeleton key={i} className="h-20" />
        ))}
      </div>
    );
  }
  if (isError) {
    return (
      <button type="button" className="text-sm text-link" onClick={() => void refetch()}>
        {t('common:retry')}
      </button>
    );
  }
  const roots = buildCategoryTree(data ?? []);
  const shown = limit ? roots.slice(0, limit) : roots;
  return (
    <div className="grid grid-cols-4 gap-2 sm:grid-cols-5">
      {shown.map((c) => {
        const active = selectedId === c.id || c.children?.some((ch) => ch.id === selectedId);
        return (
          <button
            key={c.id}
            type="button"
            onClick={() => onSelect(c)}
            aria-pressed={selectedId !== undefined ? Boolean(active) : undefined}
            className={cn(
              'flex min-h-20 flex-col items-center justify-center gap-1.5 rounded-2xl bg-surface p-2 text-center transition hover:shadow-sm',
              active && 'ring-2 ring-brand',
            )}
          >
            <span className="flex h-10 w-10 items-center justify-center rounded-full bg-brand-soft text-brand-strong">
              <CategoryIcon icon={c.icon} size={22} />
            </span>
            <span className="line-clamp-2 text-[11px] leading-tight font-medium">{c.name}</span>
          </button>
        );
      })}
    </div>
  );
}
