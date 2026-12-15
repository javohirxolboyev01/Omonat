import { useQuery } from '@tanstack/react-query';
import type { Category } from '@topdim/shared-types';
import { useTranslation } from 'react-i18next';
import { api, qk } from '@/shared/api';

/** Categories come back localized via Accept-Language, so the cache is keyed by language. */
export function useCategories() {
  const { i18n } = useTranslation();
  return useQuery({
    queryKey: [...qk.categories, i18n.language],
    queryFn: () => api.categories.list(),
    // Short enough that a renamed or hidden category shows up soon; the API caches this list anyway.
    staleTime: 5 * 60_000,
    refetchOnWindowFocus: true,
  });
}

/** Flattens a (possibly nested) category tree into a list. */
export function flattenCategories(categories: Category[]): Category[] {
  const out: Category[] = [];
  const walk = (list: Category[]) => {
    for (const c of list) {
      out.push(c);
      if (c.children?.length) walk(c.children);
    }
  };
  walk(categories);
  return out;
}

/** Top-level categories, each with their children (works for flat or nested API responses). */
export function buildCategoryTree(categories: Category[]): Category[] {
  const flat = flattenCategories(categories).filter((c) => c.isActive);
  const byParent = new Map<string | null, Category[]>();
  for (const c of flat) {
    const list = byParent.get(c.parentId) ?? [];
    list.push(c);
    byParent.set(c.parentId, list);
  }
  const sort = (list: Category[]) => [...list].sort((a, b) => a.sortOrder - b.sortOrder);
  return sort(byParent.get(null) ?? []).map((root) => ({ ...root, children: sort(byParent.get(root.id) ?? []) }));
}

export function findCategory(categories: Category[] | undefined, id: string | undefined | null): Category | undefined {
  if (!categories || !id) return undefined;
  return flattenCategories(categories).find((c) => c.id === id);
}
