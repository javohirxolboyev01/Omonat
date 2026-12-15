import { useInfiniteQuery, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { NotificationItem } from '@omonat/shared-types';
import { api, qk } from '@/shared/api';

export function useUnreadNotifications() {
  return useQuery({
    queryKey: qk.unreadCount,
    queryFn: () => api.notifications.unreadCount(),
    refetchInterval: 60_000,
    refetchOnWindowFocus: true,
    staleTime: 30_000,
  });
}

export function useNotifications() {
  return useInfiniteQuery({
    queryKey: qk.notifications,
    queryFn: ({ pageParam }) => api.notifications.list({ page: pageParam, pageSize: 20 }),
    initialPageParam: 1,
    getNextPageParam: (last) => (last.hasMore ? last.page + 1 : undefined),
  });
}

export function useMarkNotificationRead() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => api.notifications.markRead(id),
    onSettled: () => {
      void qc.invalidateQueries({ queryKey: qk.notifications });
    },
  });
}

export function useMarkAllNotificationsRead() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: () => api.notifications.markAllRead(),
    onSuccess: () => {
      qc.setQueryData(qk.unreadCount, { count: 0 });
      void qc.invalidateQueries({ queryKey: qk.notifications });
    },
  });
}

/** Where tapping a notification should take the user. */
export function notificationTarget(n: Pick<NotificationItem, 'payload'>): string | null {
  const p = n.payload ?? {};
  if (typeof p.conversationId === 'string') return `/conversations/${p.conversationId}`;
  if (typeof p.claimId === 'string' && typeof p.listingId === 'string') return `/listings/${p.listingId}`;
  if (typeof p.listingId === 'string') return `/listings/${p.listingId}`;
  if (typeof p.paymentId === 'string') return '/payments';
  return null;
}
