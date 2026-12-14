import { ListingType } from '@topdim/constants';
import { SEARCH_SORTS, type SearchListingsInput, type SearchSort } from '@topdim/validation';

export type SearchFilters = Omit<SearchListingsInput, 'page' | 'pageSize'>;

const PUBLIC_STATUSES = ['ACTIVE', 'MATCHED', 'RESOLVED'] as const;
type PublicStatus = (typeof PUBLIC_STATUSES)[number];
const DATE = /^\d{4}-\d{2}-\d{2}$/;
const UUID = /^[0-9a-f-]{36}$/i;

/** URL ⇄ filters. Unknown or malformed values are dropped, never forwarded. */
export function filtersFromParams(params: URLSearchParams): SearchFilters {
  const f: SearchFilters = {};
  const q = params.get('q')?.trim();
  if (q) f.q = q.slice(0, 100);
  const type = params.get('type');
  if (type === ListingType.LOST || type === ListingType.FOUND) f.type = type;
  for (const key of ['categoryId', 'regionId', 'districtId'] as const) {
    const v = params.get(key);
    if (v && UUID.test(v)) f[key] = v;
  }
  for (const key of ['dateFrom', 'dateTo'] as const) {
    const v = params.get(key);
    if (v && DATE.test(v)) f[key] = v;
  }
  if (params.get('hasReward') === 'true') f.hasReward = true;
  const status = params.get('status');
  if (status && (PUBLIC_STATUSES as readonly string[]).includes(status)) f.status = status as PublicStatus;
  const sort = params.get('sort');
  if (sort && (SEARCH_SORTS as readonly string[]).includes(sort)) f.sort = sort as SearchSort;
  return f;
}

export function filtersToParams(filters: SearchFilters): URLSearchParams {
  const params = new URLSearchParams();
  for (const [k, v] of Object.entries(filters)) {
    if (v === undefined || v === null || v === '' || v === false) continue;
    params.set(k, String(v));
  }
  return params;
}

/** Number of active filters (excluding the text query and sort), for the filter button badge. */
export function countActiveFilters(f: SearchFilters): number {
  return [f.type, f.categoryId, f.regionId, f.districtId, f.dateFrom, f.dateTo, f.hasReward, f.status].filter(Boolean).length;
}
