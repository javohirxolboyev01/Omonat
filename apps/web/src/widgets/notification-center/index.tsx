import { useNavigate } from 'react-router';
import { useTranslation } from 'react-i18next';
import { useUnreadNotifications } from '@/entities/notification';
import { BellIcon, IconButton } from '@/shared/ui';

/** Bell with unread badge (polled every 60s). */
export function NotificationBell() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { data } = useUnreadNotifications();
  const count = data?.count ?? 0;
  return (
    <IconButton
      label={count ? t('notifications:unreadLabel', { count }) : t('notifications:title')}
      badge={count}
      onClick={() => navigate('/notifications')}
    >
      <BellIcon />
    </IconButton>
  );
}
