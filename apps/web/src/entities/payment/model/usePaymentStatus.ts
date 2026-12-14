import { useQuery } from '@tanstack/react-query';
import { PaymentStatus } from '@topdim/constants';
import type { PaymentCheckout } from '@topdim/shared-types';
import { api, qk } from '@/shared/api';

export const TERMINAL_PAYMENT_STATUSES: readonly PaymentStatus[] = [
  PaymentStatus.PAID,
  PaymentStatus.FAILED,
  PaymentStatus.CANCELLED,
  PaymentStatus.EXPIRED,
  PaymentStatus.REFUNDED,
];

export function isTerminalPayment(status: PaymentStatus | undefined): boolean {
  return Boolean(status && TERMINAL_PAYMENT_STATUSES.includes(status));
}

/** Card transfers are reviewed by an admin, so a relaxed interval is enough. */
export const PAYMENT_POLL_INTERVAL_MS = 15_000;

/**
 * Polls the server every 15s (only while the page is visible) until the payment reaches a terminal state.
 * The server is the only source of truth: only an admin's confirmation marks a payment PAID.
 */
export function usePaymentStatus(paymentId: string | null | undefined, initial?: PaymentCheckout) {
  return useQuery({
    queryKey: qk.payment(paymentId ?? ''),
    queryFn: () => api.payments.byId(paymentId!),
    enabled: Boolean(paymentId),
    initialData: initial && initial.id === paymentId ? initial : undefined,
    refetchInterval: (query) => (isTerminalPayment(query.state.data?.status) ? false : PAYMENT_POLL_INTERVAL_MS),
    refetchIntervalInBackground: false,
    refetchOnWindowFocus: true,
    staleTime: 0,
  });
}
