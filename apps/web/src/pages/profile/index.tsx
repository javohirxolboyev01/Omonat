import { useNavigate } from 'react-router';
import { useTranslation } from 'react-i18next';
import { isModerator, useCurrentUser } from '@/entities/user';
import { LanguageSwitcher, NotificationsToggle, SharePhoneButton } from '@/features/manage-profile';
import {
  Avatar,
  Badge,
  Card,
  ChatIcon,
  ChevronRightIcon,
  DocumentIcon,
  HelpIcon,
  ListIcon,
  ListRow,
  PageHeader,
  SettingsIcon,
  ShieldIcon,
  WalletIcon,
} from '@/shared/ui';

export function ProfilePage() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const user = useCurrentUser();
  if (!user) return null;
  const name = [user.firstName, user.lastName].filter(Boolean).join(' ');
  const chevron = <ChevronRightIcon size={18} className="text-hint" />;

  return (
    <div className="space-y-4">
      <PageHeader title={t('profile:title')} />
      <Card className="flex items-center gap-3">
        <Avatar name={user.firstName} size={56} />
        <div className="min-w-0">
          <p className="truncate text-lg font-semibold">{name}</p>
          {user.username ? <p className="text-sm text-hint">@{user.username}</p> : null}
          <div className="mt-1 flex gap-1">
            {user.isVerified ? <Badge tone="brand">{t('common:verified')}</Badge> : null}
            {user.role !== 'USER' ? <Badge tone="neutral">{t(`profile:roles.${user.role}`)}</Badge> : null}
          </div>
        </div>
      </Card>

      <Card className="overflow-hidden p-0">
        <ListRow icon={<ListIcon />} label={t('listing:myListings')} trailing={chevron} onClick={() => navigate('/my-listings')} />
        <ListRow icon={<ShieldIcon />} label={t('listing:myClaims')} trailing={chevron} onClick={() => navigate('/claims')} />
        <ListRow icon={<ChatIcon />} label={t('conversations:title')} trailing={chevron} onClick={() => navigate('/conversations')} />
        <ListRow icon={<WalletIcon />} label={t('payments:historyTitle')} trailing={chevron} onClick={() => navigate('/payments')} />
      </Card>

      <Card className="space-y-3">
        <h2 className="font-semibold">{t('profile:language')}</h2>
        <LanguageSwitcher />
      </Card>

      <Card className="space-y-3">
        <h2 className="font-semibold">{t('profile:phoneTitle')}</h2>
        <SharePhoneButton />
      </Card>

      <Card>
        <NotificationsToggle />
      </Card>

      <Card className="overflow-hidden p-0">
        <ListRow icon={<SettingsIcon />} label={t('profile:settings')} trailing={chevron} onClick={() => navigate('/settings')} />
        <ListRow icon={<HelpIcon />} label={t('help:title')} trailing={chevron} onClick={() => navigate('/help')} />
        <ListRow icon={<DocumentIcon />} label={t('help:policies')} trailing={chevron} onClick={() => navigate('/policies')} />
        {isModerator(user) ? (
          <ListRow icon={<ShieldIcon />} label={t('admin:title')} trailing={chevron} onClick={() => navigate('/admin')} />
        ) : null}
      </Card>
    </div>
  );
}
