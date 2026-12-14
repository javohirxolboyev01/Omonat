import { Link } from 'react-router';
import { useTranslation } from 'react-i18next';
import { Button, EmptyState, SearchIcon } from '@/shared/ui';

export function NotFoundPage() {
  const { t } = useTranslation();
  return (
    <EmptyState
      icon={<SearchIcon />}
      title={t('common:notFoundTitle')}
      description={t('common:notFoundText')}
      action={
        <Link to="/">
          <Button>{t('common:goHome')}</Button>
        </Link>
      }
    />
  );
}
