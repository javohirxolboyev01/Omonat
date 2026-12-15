import type { Language, PaymentProvider } from '@omonat/constants';
import type { CardTransferDetails } from '@omonat/shared-types';
import type { Payment } from '@prisma/client';

/**
 * Payment provider abstraction. Business logic (PaymentsService, PaymentConfirmationService) never
 * depends on a concrete provider. Today Omonat uses a manual card transfer confirmed by an admin;
 * an online provider can be added later as another adapter without touching listing logic.
 */
export interface PaymentProviderAdapter {
  readonly provider: PaymentProvider;
  isEnabled(): boolean;
  /** Hosted payment page, if the provider has one (null for card transfers). */
  checkoutUrl(payment: Pick<Payment, 'id' | 'amount'>, lang: Language): string | null;
  /** Manual transfer instructions, if the provider works that way. */
  transferDetails(payment: Pick<Payment, 'amount' | 'reference'>): CardTransferDetails | null;
}

export const PAYMENT_PROVIDERS = Symbol('PAYMENT_PROVIDERS');
