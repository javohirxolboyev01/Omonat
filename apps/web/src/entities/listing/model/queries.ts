import { keepPreviousData, useInfiniteQuery, useQuery } from '@tanstack/react-query';
import type { ListingStatus, ListingType } from '@omonat/constants';
import type { SearchListingsInput } from '@omonat/validation';
import { api, qk } from '@/shared/api';

export function useListing(id: string | undefined) {
  return useQuery({
    queryKey: qk.listings.detail(id ?? ''),
    queryFn: () => api.listings.byId(id!),
    enabled: Boolean(id),
  });
}

export function useSimilarListings(id: string | undefined) {
  return useQuery({
    queryKey: qk.listings.similar(id ?? ''),
    queryFn: () => api.listings.similar(id!),
    enabled: Boolean(id),
    staleTime: 5 * 60_000,
  });
}

/** Compact public feed (home page carousels). */
export function useListingFeed(params: SearchListingsInput, enabled = true) {
  return useQuery({
    queryKey: qk.listings.feed(params),
    queryFn: ({ signal }) => api.listings.list(params, signal),
    enabled,
  });
}

/** Infinite public feed (lost/found pages). */
export function useInfiniteListings(params: Omit<SearchListingsInput, 'page'>) {
  return useInfiniteQuery({
    queryKey: qk.listings.feed({ ...params, infinite: true }),
    queryFn: ({ pageParam, signal }) => api.listings.list({ ...params, page: pageParam }, signal),
    initialPageParam: 1,
    getNextPageParam: (last) => (last.hasMore ? last.page + 1 : undefined),
    placeholderData: keepPreviousData,
  });
}

export function useMyListings(params: { status?: ListingStatus; type?: ListingType }) {
  return useInfiniteQuery({
    queryKey: qk.listings.mine(params),
    queryFn: ({ pageParam }) => api.listings.mine({ ...params, page: pageParam, pageSize: 20 }),
    initialPageParam: 1,
    getNextPageParam: (last) => (last.hasMore ? last.page + 1 : undefined),
  });
}
