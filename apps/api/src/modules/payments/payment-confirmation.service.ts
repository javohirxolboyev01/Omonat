import { HttpStatus, Injectable, Logger } from '@nestjs/common';
import { BUSINESS_RULES, ErrorCode, ListingStatus, ListingType, NotificationType, PaymentProvider, PaymentStatus } from '@topdim/constants';
import type { Listing, Payment } from '@prisma/client';
import { AppException } from '../../common/exceptions/app.exception';
import { PrismaService, type Tx } from '../../database/prisma/prisma.service';
import { AuditService } from '../audit/audit.service';
import { ListingPublicationService } from '../listings/listing-publication.service';
import { ListingsService } from '../listings/listings.service';
import { NotificationsService } from '../notifications/notifications.service';

/**
 * The ONLY code path that marks a payment PAID. In one database transaction it locks the payment
 * and listing rows, re-checks every invariant, links the payment to the listing and moves the
 * listing into moderation/publication. Repeating a confirmation is a no-op (idempotent).
 */
@Injectable()
export class PaymentConfirmationService {
  private readonly logger = new Logger(PaymentConfirmationService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly publication: ListingPublicationService,
    private readonly listings: ListingsService,
    private readonly notifications: NotificationsService,
    private readonly audit: AuditService,
  ) {}

  /** Admin confirms that a card transfer arrived. */
  async confirmByAdmin(paymentId: string, reviewerId: string, ip: string | null): Promise<Payment> {
    return this.confirm(paymentId, { reviewerId, ip, requireProof: true, expectedProvider: PaymentProvider.CARD_TRANSFER });
  }

  /** Development only (sandbox provider): simulates confirmation. */
  async confirmSandbox(paymentId: string, userId: string): Promise<Payment> {
    return this.confirm(paymentId, { reviewerId: null, ip: null, requireProof: false, expectedProvider: PaymentProvider.SANDBOX, actorId: userId });
  }

  async rejectByAdmin(paymentId: string, reviewerId: string, reason: string, ip: string | null): Promise<Payment> {
    const payment = await this.prisma.$transaction(async (tx) => {
      const p = await this.lockPayment(tx, paymentId);
      if (p.status === PaymentStatus.FAILED) return p;
      if (p.status !== PaymentStatus.PROCESSING && p.status !== PaymentStatus.PENDING) {
        throw AppException.conflict(ErrorCode.CONFLICT, `Payment is ${p.status}`);
      }
      const updated = await tx.payment.update({
        where: { id: p.id },
        data: { status: PaymentStatus.FAILED, failureReason: reason, reviewedById: reviewerId, reviewedAt: new Date() },
      });
      await this.audit.record(
        { actorId: reviewerId, action: 'payment.reject', entityType: 'Payment', entityId: p.id, metadata: { reason, listingId: p.listingId }, ipAddress: ip },
        tx,
      );
      return updated;
    });
    const listing = payment.listingId ? await this.prisma.listing.findUnique({ where: { id: payment.listingId }, select: { title: true } }) : null;
    await this.notifications.notify({
      userId: payment.userId,
      type: NotificationType.PAYMENT_REJECTED,
      params: { listingTitle: listing?.title, reason },
      payload: payment.listingId ? { listingId: payment.listingId } : {},
      dedupeKey: `payment-rejected:${payment.id}`,
    });
    return payment;
  }

  private async confirm(
    paymentId: string,
    opts: { reviewerId: string | null; ip: string | null; requireProof: boolean; expectedProvider: PaymentProvider; actorId?: string },
  ): Promise<Payment> {
    let published: Listing | null = null;
    let alreadyPaid = false;

    const payment = await this.prisma.$transaction(async (tx) => {
      const p = await this.lockPayment(tx, paymentId);
      if (p.provider !== opts.expectedProvider) throw AppException.notFound(ErrorCode.PAYMENT_NOT_FOUND);
      if (p.status === PaymentStatus.PAID) {
        alreadyPaid = true;
        return p;
      }
      const allowed: PaymentStatus[] = opts.requireProof ? [PaymentStatus.PROCESSING] : [PaymentStatus.PENDING, PaymentStatus.PROCESSING];
      if (!allowed.includes(p.status as PaymentStatus)) {
        throw AppException.conflict(ErrorCode.CONFLICT, `Payment is ${p.status}`);
      }
      if (opts.requireProof && !p.proofSubmittedAt) throw AppException.conflict(ErrorCode.CONFLICT, 'No proof submitted');
      if (p.amount !== BUSINESS_RULES.LOST_LISTING_FEE_UZS || p.currency !== BUSINESS_RULES.CURRENCY) {
        throw new Error(`Invariant violated: payment ${p.id} amount ${p.amount} ${p.currency}`);
      }
      if (!p.listingId) throw AppException.conflict(ErrorCode.CONFLICT, 'Payment has no listing');

      await tx.$queryRaw`SELECT id FROM "Listing" WHERE id = ${p.listingId}::uuid FOR UPDATE`;
      const listing = await tx.listing.findUnique({ where: { id: p.listingId } });
      if (!listing || listing.listingType !== ListingType.LOST) throw AppException.conflict(ErrorCode.CONFLICT, 'Listing not payable');
      if (listing.paidPaymentId) throw AppException.conflict(ErrorCode.PAYMENT_ALREADY_PAID, 'Listing already paid');
      if (listing.status !== ListingStatus.PENDING_PAYMENT) {
        // E.g. the user archived the listing while the transfer was under review: an admin must
        // decide manually (refund). Never publish a listing the owner withdrew.
        throw new AppException(ErrorCode.LISTING_INVALID_TRANSITION, HttpStatus.CONFLICT, `Listing is ${listing.status}; refund manually`);
      }

      const now = new Date();
      const paid = await tx.payment.update({
        where: { id: p.id },
        data: { status: PaymentStatus.PAID, paidAt: now, reviewedById: opts.reviewerId, reviewedAt: opts.reviewerId ? now : null },
      });
      const linked = await tx.listing.update({ where: { id: listing.id }, data: { paidPaymentId: paid.id } });
      published = await this.publication.enterReviewOrPublish(tx, linked, {
        actor: 'SYSTEM',
        actorId: opts.reviewerId ?? opts.actorId ?? null,
        reason: 'payment confirmed',
      });
      await this.audit.record(
        {
          actorId: opts.reviewerId ?? opts.actorId ?? null,
          action: 'payment.confirm',
          entityType: 'Payment',
          entityId: p.id,
          metadata: { listingId: listing.id, amount: p.amount, provider: p.provider, reference: p.reference },
          ipAddress: opts.ip,
        },
        tx,
      );
      return paid;
    });

    if (!alreadyPaid && published) {
      const listing = published as Listing;
      await this.notifications.notify({
        userId: payment.userId,
        type: NotificationType.PAYMENT_CONFIRMED,
        params: { listingTitle: listing.title, amount: payment.amount },
        payload: { listingId: listing.id },
        dedupeKey: `payment-confirmed:${payment.id}`,
      });
      await this.listings.afterReviewEntry(listing);
      this.logger.log(`Payment ${payment.id} confirmed; listing ${listing.id} → ${listing.status}`);
    }
    return payment;
  }

  private async lockPayment(tx: Tx, paymentId: string): Promise<Payment> {
    await tx.$queryRaw`SELECT id FROM "Payment" WHERE id = ${paymentId}::uuid FOR UPDATE`;
    const payment = await tx.payment.findUnique({ where: { id: paymentId } });
    if (!payment) throw AppException.notFound(ErrorCode.PAYMENT_NOT_FOUND);
    return payment;
  }
}
