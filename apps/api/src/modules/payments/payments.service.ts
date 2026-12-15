import { HttpStatus, Injectable } from '@nestjs/common';
import {
  BUSINESS_RULES,
  ErrorCode,
  ListingStatus,
  ListingType,
  NotificationType,
  PaymentProvider,
  PaymentPurpose,
  PaymentStatus,
  UserRole,
  type Language,
} from '@omonat/constants';
import type { PaymentCheckout, PaymentProviderInfo, PaymentSummary } from '@omonat/shared-types';
import type { CreatePaymentInput, SubmitPaymentProofInput } from '@omonat/validation';
import { Prisma } from '@prisma/client';
import { randomBytes } from 'node:crypto';
import { AppException } from '../../common/exceptions/app.exception';
import type { AuthenticatedUser } from '../../common/types/request-context';
import { PrismaService } from '../../database/prisma/prisma.service';
import { PaymentProviderRegistry } from '../../infrastructure/payments/payment-provider.registry';
import { ListingsService } from '../listings/listings.service';
import { MediaUrlSigner } from '../media/media-url.signer';
import { NotificationsService } from '../notifications/notifications.service';
import { SettingsService } from '../settings/settings.service';
import { PaymentConfirmationService } from './payment-confirmation.service';
import { toPaymentCheckout, toPaymentSummary } from './payment.mapper';

@Injectable()
export class PaymentsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly registry: PaymentProviderRegistry,
    private readonly listings: ListingsService,
    private readonly signer: MediaUrlSigner,
    private readonly settings: SettingsService,
    private readonly confirmation: PaymentConfirmationService,
    private readonly notifications: NotificationsService,
  ) {}

  providers(): PaymentProviderInfo[] {
    return this.registry.list();
  }

  /**
   * Start paying the lost-listing publication fee. The amount is always computed here
   * (BUSINESS_RULES), never taken from the client. Repeating a request with the same
   * idempotencyKey returns the same payment.
   */
  async create(user: AuthenticatedUser, input: CreatePaymentInput, lang: Language): Promise<PaymentCheckout> {
    const existing = await this.prisma.payment.findUnique({ where: { idempotencyKey: input.idempotencyKey }, include: { receipt: true } });
    if (existing) {
      if (existing.userId !== user.id || existing.listingId !== input.listingId || existing.provider !== input.provider) {
        throw AppException.conflict(ErrorCode.CONFLICT, 'Idempotency key reused for a different request');
      }
      return this.checkout(existing, lang);
    }

    const listing = await this.listings.loadOwned(input.listingId, user.id);
    if (listing.listingType !== ListingType.LOST) {
      throw AppException.badRequest(ErrorCode.PAYMENT_NOT_REQUIRED, 'Found listings are free');
    }
    if (listing.status !== ListingStatus.PENDING_PAYMENT) {
      throw new AppException(ErrorCode.LISTING_INVALID_TRANSITION, HttpStatus.CONFLICT, 'Listing is not awaiting payment');
    }
    this.registry.getEnabled(input.provider);

    const open = await this.prisma.payment.findFirst({
      where: { listingId: listing.id, status: { in: [PaymentStatus.PROCESSING, PaymentStatus.PAID] } },
    });
    if (open?.status === PaymentStatus.PAID) throw AppException.conflict(ErrorCode.PAYMENT_ALREADY_PAID);
    if (open) throw AppException.conflict(ErrorCode.PAYMENT_IN_PROGRESS, 'A payment is already under review');

    const expiryMinutes = await this.settings.get('payments.expiryMinutes');
    try {
      const payment = await this.prisma.$transaction(async (tx) => {
        // Older unpaid attempts for this listing are superseded by the new one.
        await tx.payment.updateMany({
          where: { listingId: listing.id, status: PaymentStatus.PENDING },
          data: { status: PaymentStatus.CANCELLED, cancelledAt: new Date() },
        });
        return tx.payment.create({
          data: {
            userId: user.id,
            listingId: listing.id,
            amount: BUSINESS_RULES.LOST_LISTING_FEE_UZS,
            currency: BUSINESS_RULES.CURRENCY,
            purpose: PaymentPurpose.LOST_LISTING_PUBLICATION,
            provider: input.provider,
            idempotencyKey: input.idempotencyKey,
            reference: newReference(),
            expiresAt: new Date(Date.now() + expiryMinutes * 60_000),
          },
          include: { receipt: true },
        });
      });
      return this.checkout(payment, lang);
    } catch (e) {
      // Concurrent request with the same idempotency key won the race: return its payment.
      if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === 'P2002') {
        const winner = await this.prisma.payment.findUnique({ where: { idempotencyKey: input.idempotencyKey }, include: { receipt: true } });
        if (winner && winner.userId === user.id) return this.checkout(winner, lang);
      }
      throw e;
    }
  }

  /** The payer's receipt for a card transfer. Moves the payment to PROCESSING (admin review). */
  async submitProof(user: AuthenticatedUser, id: string, input: SubmitPaymentProofInput, lang: Language): Promise<PaymentCheckout> {
    const payment = await this.loadOwn(user, id);
    if (payment.provider !== PaymentProvider.CARD_TRANSFER) throw AppException.badRequest(ErrorCode.VALIDATION_FAILED, 'Not a card transfer');
    if (payment.status !== PaymentStatus.PENDING && payment.status !== PaymentStatus.PROCESSING) {
      throw AppException.conflict(ErrorCode.CONFLICT, `Payment is ${payment.status}`);
    }
    if (payment.status === PaymentStatus.PENDING && payment.expiresAt && payment.expiresAt < new Date()) {
      await this.prisma.payment.update({ where: { id }, data: { status: PaymentStatus.EXPIRED } });
      throw AppException.conflict(ErrorCode.CONFLICT, 'Payment expired, start a new one');
    }
    const receipt = await this.prisma.media.findFirst({ where: { id: input.receiptMediaId, uploaderId: user.id, listingId: null } });
    if (!receipt) throw AppException.badRequest(ErrorCode.MEDIA_NOT_FOUND, 'Unknown receipt image', { receiptMediaId: 'validation:invalidId' });

    // Conditional update: an admin decision in the meantime wins.
    const { count } = await this.prisma.payment.updateMany({
      where: { id, status: { in: [PaymentStatus.PENDING, PaymentStatus.PROCESSING] } },
      data: {
        status: PaymentStatus.PROCESSING,
        receiptMediaId: receipt.id,
        payerCardLast4: input.payerCardLast4,
        proofNote: input.note ?? null,
        proofSubmittedAt: new Date(),
      },
    });
    if (count !== 1) throw AppException.conflict(ErrorCode.CONFLICT, 'Payment was already reviewed');
    await this.notifyReviewers(payment.id, payment.reference);
    return this.get(user, id, lang);
  }

  async get(user: AuthenticatedUser, id: string, lang: Language): Promise<PaymentCheckout> {
    let payment = await this.loadOwn(user, id);
    if (payment.status === PaymentStatus.PENDING && payment.expiresAt && payment.expiresAt < new Date()) {
      payment = await this.prisma.payment.update({ where: { id }, data: { status: PaymentStatus.EXPIRED }, include: { receipt: true } });
    }
    return this.checkout(payment, lang);
  }

  async mine(user: AuthenticatedUser): Promise<PaymentSummary[]> {
    const rows = await this.prisma.payment.findMany({ where: { userId: user.id }, orderBy: { createdAt: 'desc' }, take: 100 });
    return rows.map(toPaymentSummary);
  }

  async forListing(user: AuthenticatedUser, listingId: string): Promise<PaymentSummary[]> {
    await this.listings.loadOwned(listingId, user.id);
    const rows = await this.prisma.payment.findMany({ where: { listingId }, orderBy: { createdAt: 'desc' } });
    return rows.map(toPaymentSummary);
  }

  /** Development only. Returns 404 unless the sandbox provider is enabled (never in production). */
  async sandboxComplete(user: AuthenticatedUser, id: string, lang: Language): Promise<PaymentCheckout> {
    if (!this.registry.get(PaymentProvider.SANDBOX).isEnabled()) throw AppException.notFound();
    const payment = await this.loadOwn(user, id);
    if (payment.provider !== PaymentProvider.SANDBOX) throw AppException.notFound(ErrorCode.PAYMENT_NOT_FOUND);
    await this.confirmation.confirmSandbox(id, user.id);
    return this.get(user, id, lang);
  }

  /** Marks never-paid PENDING payments as EXPIRED (cleanup job). Payments under review never expire automatically. */
  async expireStale(): Promise<number> {
    const { count } = await this.prisma.payment.updateMany({
      where: { status: PaymentStatus.PENDING, expiresAt: { lt: new Date() } },
      data: { status: PaymentStatus.EXPIRED },
    });
    return count;
  }

  private async loadOwn(user: AuthenticatedUser, id: string) {
    const payment = await this.prisma.payment.findUnique({ where: { id }, include: { receipt: true } });
    if (!payment || payment.userId !== user.id) throw AppException.notFound(ErrorCode.PAYMENT_NOT_FOUND);
    return payment;
  }

  private checkout(payment: Parameters<typeof toPaymentCheckout>[0], lang: Language): PaymentCheckout {
    return toPaymentCheckout(payment, { registry: this.registry, signer: this.signer, lang });
  }

  /** Tell admins a receipt is waiting (one notification per payment per admin). */
  private async notifyReviewers(paymentId: string, reference: string): Promise<void> {
    const admins = await this.prisma.user.findMany({
      where: { role: { in: [UserRole.ADMIN, UserRole.SUPER_ADMIN] }, status: 'ACTIVE' },
      select: { id: true },
      take: 20,
    });
    await Promise.all(
      admins.map((a) =>
        this.notifications.notify({
          userId: a.id,
          type: NotificationType.SYSTEM,
          params: { reason: `💳 ${reference}: ${BUSINESS_RULES.LOST_LISTING_FEE_UZS} UZS — receipt submitted, please review in Admin → Payments.` },
          payload: { paymentId },
          dedupeKey: `payment-review:${paymentId}:${a.id}`,
        }),
      ),
    );
  }
}

/** Short, unambiguous code (no 0/O/1/I) to match a transfer with a payment, e.g. "TD-7KQ2XM". */
function newReference(): string {
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const bytes = randomBytes(6);
  return `TD-${[...bytes].map((b) => alphabet[b % alphabet.length]).join('')}`;
}
