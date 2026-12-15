import type { ReactNode } from 'react';
import type { UserRole } from '@omonat/constants';
import { useTranslation } from 'react-i18next';
import { hasRole, useCurrentUser } from '@/entities/user';
import { EmptyState, ShieldIcon } from '@/shared/ui';

/**
 * Hides screens the user's role cannot use. This is a UX guard only —
 * every admin endpoint is authorized by the API, which is the real enforcement.
 */
export function RequireRole({ role, children }: { role: UserRole; children: ReactNode }) {
  const { t } = useTranslation();
  const user = useCurrentUser();
  if (!hasRole(user, role)) {
    return <EmptyState icon={<ShieldIcon />} title={t('common:forbiddenTitle')} description={t('common:forbiddenText')} />;
  }
  return <>{children}</>;
}
