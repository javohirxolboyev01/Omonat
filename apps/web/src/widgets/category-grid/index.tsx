import type { Category } from '@topdim/shared-types';
import { useTranslation } from 'react-i18next';
import { buildCategoryTree, useCategories } from '@/entities/category';
import { cn } from '@/shared/lib/cn';
import { haptic } from '@/shared/lib/telegram';
import { CategoryIcon, Skeleton } from '@/shared/ui';

/** Grid of top-level categories. Used on Home (navigation) and in the listing wizard (selection). */
export function CategoryGrid({
  onSelect,
  selectedId,
  limit,
  columns = 4,
}: {
  onSelect: (category: Category) => void;
  selectedId?: string | null;
  limit?: number;
  /** 3 gives wider cards for long names (listing wizard); 4 is the compact Home grid. */
  columns?: 3 | 4;
}) {
  const { t } = useTranslation();
  const { data, isLoading, isError, refetch } = useCategories();
  if (isLoading) {
    return (
      <div className={cn('grid gap-2', columns === 3 ? 'grid-cols-3' : 'grid-cols-4')}>
        {Array.from({ length: limit ?? 8 }, (_, i) => (
          <Skeleton key={i} className="h-[92px] rounded-2xl" />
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
    <div className={cn('grid gap-2', columns === 3 ? 'grid-cols-3 sm:grid-cols-4' : 'grid-cols-4 sm:grid-cols-5')}>
      {shown.map((c) => {
        const active = selectedId === c.id || c.children?.some((ch) => ch.id === selectedId);
        return (
          <button
            key={c.id}
            type="button"
            onClick={() => {
              haptic.selection();
              onSelect(c);
            }}
            aria-pressed={selectedId !== undefined ? Boolean(active) : undefined}
            className={cn(
              'pressable flex min-h-[92px] min-w-0 flex-col items-center justify-center gap-2 rounded-2xl border px-1 py-2 text-center',
              active ? 'border-brand bg-brand-soft shadow-[0_0_0_3px_rgba(15,138,95,0.15)]' : 'border-separator bg-surface',
            )}
          >
            <span
              className={cn(
                'flex h-11 w-11 items-center justify-center rounded-[14px] transition-colors',
                active ? 'bg-brand text-white' : 'bg-brand-soft text-brand-strong',
              )}
            >
              <CategoryIcon icon={c.icon} size={22} />
            </span>
            <span className="w-full text-[11.5px] leading-tight font-semibold tracking-[-0.01em] [hyphens:none] [overflow-wrap:normal] [text-wrap:balance] [word-break:keep-all]">{c.name}</span>
          </button>
        );
      })}
    </div>
  );
}
