import { useEffect, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { PaymentProvider, PaymentStatus } from '@omonat/constants';
import type { PaymentSummary } from '@omonat/shared-types';
import type { SubmitPaymentProofInput } from '@omonat/validation';
import { api, qk } from '@/shared/api';
import { isTerminalPayment, usePaymentStatus } from '@/entities/payment';

export function usePaymentProviders() {
  return useQuery({ queryKey: qk.paymentProviders, queryFn: () => api.payments.providers(), staleTime: 5 * 60_000 });
}

/** One idempotency key per payment attempt; repeated taps or network retries reuse it, so no duplicate payment is created. */
export function newIdempotencyKey(): string {
  const uuid = typeof crypto !== 'undefined' && 'randomUUID' in crypto ? crypto.randomUUID() : `${Date.now()}${Math.random()}`;
  return uuid.replace(/[^A-Za-z0-9]/g, '').slice(0, 32).padEnd(16, '0');
}

/**
 * Lost-listing publication fee paid by manual card transfer:
 *  1. create (or resume) a payment — the server returns the card details and a reference,
 *  2. the user transfers the money and submits proof (receipt screenshot + last 4 card digits),
 *  3. an admin confirms or rejects; the page polls the server for the outcome.
 * The client never decides that a payment succeeded.
 */
export function usePaymentFlow(listingId: string, latest: PaymentSummary | null | undefined) {
  const qc = useQueryClient();
  const [attempt, setAttempt] = useState<{ provider: PaymentProvider; key: string } | null>(null);
  const [paymentId, setPaymentId] = useState<string | null>(null);

  // Resume an unfinished payment (e.g. proof already sent and awaiting review).
  useEffect(() => {
    if (!paymentId && latest && latest.status !== PaymentStatus.CANCELLED && latest.status !== PaymentStatus.EXPIRED) {
      setPaymentId(latest.id);
    }
  }, [latest, paymentId]);

  const status = usePaymentStatus(paymentId);
  const payment = status.data ?? null;

  const create = useMutation({
    mutationFn: ({ provider, fresh }: { provider: PaymentProvider; fresh?: boolean }) => {
      const key = !fresh && attempt && attempt.provider === provider ? attempt.key : newIdempotencyKey();
      setAttempt({ provider, key });
      return api.payments.create({ listingId, provider, idempotencyKey: key });
    },
    onSuccess: (p) => {
      qc.setQueryData(qk.payment(p.id), p);
      setPaymentId(p.id);
    },
  });

  const submitProof = useMutation({
    mutationFn: (input: SubmitPaymentProofInput) => api.payments.submitProof(paymentId!, input),
    onSuccess: (p) => qc.setQueryData(qk.payment(p.id), p),
  });

  const completeSandbox = useMutation({
    mutationFn: (id: string) => api.payments.completeSandbox(id),
    onSuccess: (p) => qc.setQueryData(qk.payment(p.id), p),
  });

  const isPaid = payment?.status === PaymentStatus.PAID;
  useEffect(() => {
    if (!payment || !isTerminalPayment(payment.status)) return;
    void qc.invalidateQueries({ queryKey: qk.listings.all });
    void qc.invalidateQueries({ queryKey: qk.payments });
  }, [payment, qc]);

  /** After a rejected/expired payment: start a new attempt with a fresh idempotency key. */
  const retry = () => {
    const provider = payment?.provider ?? attempt?.provider ?? PaymentProvider.CARD_TRANSFER;
    create.mutate({ provider, fresh: true });
  };

  return { create, submitProof, completeSandbox, payment, loading: Boolean(paymentId) && status.isLoading, isPaid, retry };
}
