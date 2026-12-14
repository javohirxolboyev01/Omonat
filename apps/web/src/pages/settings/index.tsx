import { useTranslation } from 'react-i18next';
import { LanguageSwitcher, NotificationsToggle } from '@/features/manage-profile';
import { Card, PageHeader } from '@/shared/ui';

export function SettingsPage() {
  const { t } = useTranslation();
  return (
    <div className="space-y-4">
      <PageHeader title={t('profile:settings')} />
      <Card className="space-y-3">
        <h2 className="font-semibold">{t('profile:language')}</h2>
        <LanguageSwitcher />
      </Card>
      <Card>
        <NotificationsToggle />
      </Card>
      <p className="px-1 text-xs text-hint">{t('profile:dataNote')}</p>
    </div>
  );
}
