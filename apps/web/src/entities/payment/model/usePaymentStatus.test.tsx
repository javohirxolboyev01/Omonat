import type { ReactNode } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, renderHook } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { PaymentStatus } from '@topdim/constants';
import type { PaymentCheckout } from '@topdim/shared-types';
import { api } from '@/shared/api';
import { isTerminalPayment, PAYMENT_POLL_INTERVAL_MS, usePaymentStatus } from './usePaymentStatus';

const payment = (status: PaymentStatus) => ({ id: 'pay-1', status }) as unknown as PaymentCheckout;

function wrapper() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return ({ children }: { children: ReactNode }) => <QueryClientProvider client={client}>{children}</QueryClientProvider>;
}

beforeEach(() => vi.useFakeTimers({ shouldAdvanceTime: false }));
afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
});

async function tick(ms: number) {
  await act(async () => {
    await vi.advanceTimersByTimeAsync(ms);
  });
}

describe('usePaymentStatus', () => {
  it('classifies terminal statuses', () => {
    expect(isTerminalPayment(PaymentStatus.PAID)).toBe(true);
    expect(isTerminalPayment(PaymentStatus.FAILED)).toBe(true);
    expect(isTerminalPayment(PaymentStatus.EXPIRED)).toBe(true);
    expect(isTerminalPayment(PaymentStatus.PENDING)).toBe(false);
    expect(isTerminalPayment(PaymentStatus.PROCESSING)).toBe(false);
  });

  it('polls while processing and stops once the payment is PAID', async () => {
    const byId = vi
      .spyOn(api.payments, 'byId')
      .mockResolvedValueOnce(payment(PaymentStatus.PROCESSING))
      .mockResolvedValueOnce(payment(PaymentStatus.PROCESSING))
      .mockResolvedValue(payment(PaymentStatus.PAID));

    const { result } = renderHook(() => usePaymentStatus('pay-1'), { wrapper: wrapper() });
    await tick(0);
    expect(byId).toHaveBeenCalledTimes(1);
    expect(result.current.data?.status).toBe(PaymentStatus.PROCESSING);

    await tick(PAYMENT_POLL_INTERVAL_MS);
    expect(byId).toHaveBeenCalledTimes(2);

    await tick(PAYMENT_POLL_INTERVAL_MS);
    expect(byId).toHaveBeenCalledTimes(3);
    await tick(10);
    expect(result.current.data?.status).toBe(PaymentStatus.PAID);

    await tick(PAYMENT_POLL_INTERVAL_MS * 5);
    expect(byId).toHaveBeenCalledTimes(3);
  });

  it('does not poll a payment that is already terminal', async () => {
    const byId = vi.spyOn(api.payments, 'byId').mockResolvedValue(payment(PaymentStatus.FAILED));
    renderHook(() => usePaymentStatus('pay-1'), { wrapper: wrapper() });
    await tick(0);
    await tick(PAYMENT_POLL_INTERVAL_MS * 3);
    expect(byId).toHaveBeenCalledTimes(1);
  });

  it('does nothing without a payment id', async () => {
    const byId = vi.spyOn(api.payments, 'byId');
    renderHook(() => usePaymentStatus(null), { wrapper: wrapper() });
    await tick(PAYMENT_POLL_INTERVAL_MS * 2);
    expect(byId).not.toHaveBeenCalled();
  });
});
