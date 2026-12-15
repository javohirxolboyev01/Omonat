import { useNavigate } from 'react-router';
import type { Language } from '@omonat/constants';
import { useTranslation } from 'react-i18next';
import {
  notificationTarget,
  useMarkAllNotificationsRead,
  useMarkNotificationRead,
  useNotifications,
} from '@/entities/notification';
import { errorMessage } from '@/shared/api';
import { cn } from '@/shared/lib/cn';
import { formatRelative } from '@/shared/lib/format';
import { BellIcon, Button, EmptyState, ErrorState, InfiniteList, PageHeader, PageSpinner } from '@/shared/ui';

export function NotificationsPage() {
  const { t, i18n } = useTranslation();
  const navigate = useNavigate();
  const query = useNotifications();
  const markRead = useMarkNotificationRead();
  const markAll = useMarkAllNotificationsRead();
  const items = query.data?.pages.flatMap((p) => p.items) ?? [];
  const hasUnread = items.some((n) => !n.isRead);

  return (
    <div className="space-y-4">
      <PageHeader
        title={t('notifications:title')}
        action={
          hasUnread ? (
            <Button size="sm" variant="ghost" loading={markAll.isPending} onClick={() => markAll.mutate()}>
              {t('notifications:readAll')}
            </Button>
          ) : null
        }
      />
      {query.isLoading ? (
        <PageSpinner />
      ) : query.isError ? (
        <ErrorState message={errorMessage(query.error, t)} onRetry={() => void query.refetch()} />
      ) : !items.length ? (
        <EmptyState icon={<BellIcon />} title={t('notifications:empty')} />
      ) : (
        <InfiniteList hasMore={query.hasNextPage} loadingMore={query.isFetchingNextPage} onLoadMore={() => void query.fetchNextPage()}>
          <ul className="divide-y divide-separator overflow-hidden rounded-2xl bg-surface">
            {items.map((n) => (
              <li key={n.id}>
                <button
                  type="button"
                  onClick={() => {
                    if (!n.isRead) markRead.mutate(n.id);
                    const to = notificationTarget(n);
                    if (to) navigate(to);
                  }}
                  className={cn('flex w-full gap-3 px-4 py-3 text-left hover:bg-muted', !n.isRead && 'bg-brand-soft/40')}
                >
                  <span className={cn('mt-1.5 h-2 w-2 shrink-0 rounded-full', n.isRead ? 'bg-transparent' : 'bg-brand')} aria-hidden="true" />
                  <span className="min-w-0 flex-1">
                    <span className="block text-[15px] font-medium">{n.title}</span>
                    <span className="block text-sm text-hint">{n.message}</span>
                    <span className="mt-0.5 block text-xs text-hint">{formatRelative(n.createdAt, i18n.language as Language)}</span>
                  </span>
                  {!n.isRead ? <span className="sr-only">{t('notifications:unread')}</span> : null}
                </button>
              </li>
            ))}
          </ul>
        </InfiniteList>
      )}
    </div>
  );
}
