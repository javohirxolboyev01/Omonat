import { type ListingStatus, ListingType } from '@topdim/constants';
import { useTranslation } from 'react-i18next';
import { Badge, GiftIcon } from '@/shared/ui';

/** LOST/FOUND label — distinguished by text as well as color. */
export function ListingTypeBadge({ type }: { type: ListingType }) {
  const { t } = useTranslation();
  return <Badge tone={type === ListingType.LOST ? 'lost' : 'found'}>{t(`listing:type.${type}`)}</Badge>;
}

const STATUS_TONE: Record<ListingStatus, 'neutral' | 'brand' | 'danger' | 'warning' | 'success'> = {
  DRAFT: 'neutral',
  PENDING_PAYMENT: 'warning',
  PENDING_MODERATION: 'warning',
  CHANGES_REQUESTED: 'warning',
  ACTIVE: 'success',
  MATCHED: 'brand',
  RESOLVED: 'brand',
  REJECTED: 'danger',
  EXPIRED: 'neutral',
  ARCHIVED: 'neutral',
};

export function ListingStatusBadge({ status }: { status: ListingStatus }) {
  const { t } = useTranslation();
  return <Badge tone={STATUS_TONE[status]}>{t(`listing:status.${status}`)}</Badge>;
}

export function RewardBadge() {
  const { t } = useTranslation();
  return (
    <Badge tone="brand" icon={<GiftIcon size={12} />}>
      {t('listing:reward')}
    </Badge>
  );
}
