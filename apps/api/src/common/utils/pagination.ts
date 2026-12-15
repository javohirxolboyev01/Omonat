import type { Paginated } from '@omonat/shared-types';

export interface PageParams {
  page: number;
  pageSize: number;
}

export function toSkipTake({ page, pageSize }: PageParams): { skip: number; take: number } {
  return { skip: (page - 1) * pageSize, take: pageSize };
}

export function paginated<T>(items: T[], total: number, { page, pageSize }: PageParams): Paginated<T> {
  return { items, total, page, pageSize, hasMore: page * pageSize < total };
}
