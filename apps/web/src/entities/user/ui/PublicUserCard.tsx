import type { PublicUser } from '@omonat/shared-types';
import type { Language } from '@omonat/constants';
import { useTranslation } from 'react-i18next';
import { Avatar, Badge, ShieldIcon } from '@/shared/ui';
import { formatDate } from '@/shared/lib/format';

export function PublicUserCard({ user }: { user: PublicUser }) {
  const { t, i18n } = useTranslation();
  const name = [user.firstName, user.lastNameInitial].filter(Boolean).join(' ');
  return (
    <div className="flex items-center gap-3">
      <Avatar name={user.firstName} size={44} />
      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-2">
          <span className="truncate font-semibold">{name}</span>
          {user.isVerified ? (
            <Badge tone="brand" icon={<ShieldIcon size={12} />}>
              {t('common:verified')}
            </Badge>
          ) : null}
        </div>
        <p className="text-xs text-hint">
          {t('common:memberSince', { date: formatDate(user.memberSince, i18n.language as Language) })}
          {' · '}
          {t('common:resolvedCount', { count: user.resolvedListingsCount })}
        </p>
      </div>
    </div>
  );
}
