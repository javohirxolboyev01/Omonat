import type { PaymentStatus } from '@omonat/constants';
import { useTranslation } from 'react-i18next';
import { Badge } from '@/shared/ui';

export * from './model/usePaymentStatus';

const TONES: Record<PaymentStatus, 'neutral' | 'warning' | 'success' | 'danger'> = {
  PENDING: 'warning',
  PROCESSING: 'warning',
  PAID: 'success',
  FAILED: 'danger',
  CANCELLED: 'neutral',
  EXPIRED: 'neutral',
  REFUNDED: 'neutral',
};

export function PaymentStatusBadge({ status }: { status: PaymentStatus }) {
  const { t } = useTranslation();
  return <Badge tone={TONES[status]}>{t(`payments:status.${status}`)}</Badge>;
}
