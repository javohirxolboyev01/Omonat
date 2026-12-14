import { useTranslation } from 'react-i18next';
import { ErrorState } from '@/shared/ui';

export function RouteError() {
  const { t } = useTranslation();
  return (
    <div className="mx-auto max-w-md pt-16">
      <ErrorState message={t('errors:generic')} onRetry={() => window.location.reload()} />
    </div>
  );
}
