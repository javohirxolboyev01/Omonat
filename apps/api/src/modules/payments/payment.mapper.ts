import type { Language } from '@topdim/constants';
import type { PaymentCheckout, PaymentProof, PaymentSummary } from '@topdim/shared-types';
import type { Media, Payment } from '@prisma/client';
import type { PaymentProviderRegistry } from '../../infrastructure/payments/payment-provider.registry';
import { toMediaItem } from '../media/media.mapper';
import type { MediaUrlSigner } from '../media/media-url.signer';

export type PaymentWithReceipt = Payment & { receipt?: Media | null };

export function toPaymentSummary(p: Payment): PaymentSummary {
  return {
    id: p.id,
    listingId: p.listingId,
    amount: p.amount,
    currency: p.currency,
    purpose: p.purpose,
    provider: p.provider,
    status: p.status,
    paidAt: p.paidAt?.toISOString() ?? null,
    expiresAt: p.expiresAt?.toISOString() ?? null,
    createdAt: p.createdAt.toISOString(),
  };
}

export function toPaymentProof(p: PaymentWithReceipt, signer: MediaUrlSigner): PaymentProof | null {
  if (!p.proofSubmittedAt || !p.payerCardLast4) return null;
  return {
    payerCardLast4: p.payerCardLast4,
    receiptImage: p.receipt ? toMediaItem(p.receipt, signer) : null,
    note: p.proofNote,
    submittedAt: p.proofSubmittedAt.toISOString(),
  };
}

export function toPaymentCheckout(
  p: PaymentWithReceipt,
  ctx: { registry: PaymentProviderRegistry; signer: MediaUrlSigner; lang: Language },
): PaymentCheckout {
  const adapter = ctx.registry.get(p.provider);
  const awaitingTransfer = p.status === 'PENDING' || p.status === 'PROCESSING';
  return {
    ...toPaymentSummary(p),
    checkoutUrl: p.status === 'PENDING' ? adapter.checkoutUrl(p, ctx.lang) : null,
    cardTransfer: awaitingTransfer ? adapter.transferDetails(p) : null,
    proof: toPaymentProof(p, ctx.signer),
    rejectionReason: p.status === 'FAILED' ? p.failureReason : null,
  };
}
