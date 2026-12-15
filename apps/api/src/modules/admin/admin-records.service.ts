import { Injectable } from '@nestjs/common';
import { ErrorCode, ReportStatus, type Language } from '@omonat/constants';
import type { AdminListing, AdminPayment, AdminReport, AuditLogEntry, Paginated } from '@omonat/shared-types';
import type { AdminListingsQuery, PaginationQuery, ResolveReportInput } from '@omonat/validation';
import type { PaymentProvider, PaymentStatus, Prisma } from '@prisma/client';
import { AppException } from '../../common/exceptions/app.exception';
import { paginated, toSkipTake } from '../../common/utils/pagination';
import { normalizeSearchText } from '../../common/utils/text';
import { PrismaService } from '../../database/prisma/prisma.service';
import { AuditService } from '../audit/audit.service';
import { toMediaItem } from '../media/media.mapper';
import { MediaUrlSigner } from '../media/media-url.signer';
import { toListingSummary } from '../listings/listing.mapper';
import { toPaymentProof, toPaymentSummary } from '../payments/payment.mapper';

const listingInclude = {
  category: true,
  region: true,
  district: true,
  media: { orderBy: { sortOrder: 'asc' as const } },
  user: { select: { id: true, firstName: true, username: true, telegramId: true, status: true } },
  paidPayment: { select: { status: true } },
  _count: { select: { reports: { where: { status: 'OPEN' as const } } } },
};

/** Read-mostly admin views: listings, reports, payments, audit logs. */
@Injectable()
export class AdminRecordsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly signer: MediaUrlSigner,
    private readonly audit: AuditService,
  ) {}

  async listings(query: AdminListingsQuery, lang: Language): Promise<Paginated<AdminListing>> {
    const where: Prisma.ListingWhereInput = {
      status: query.status,
      listingType: query.type,
      userId: query.userId,
      ...(query.unmoderated ? { isModerated: false, status: query.status ?? { in: ['PENDING_MODERATION', 'ACTIVE', 'MATCHED'] } } : {}),
      ...(query.q ? { searchText: { contains: normalizeSearchText(query.q) } } : {}),
    };
    const [rows, total] = await Promise.all([
      this.prisma.listing.findMany({ where, include: listingInclude, orderBy: { updatedAt: query.status === 'PENDING_MODERATION' ? 'asc' : 'desc' }, ...toSkipTake(query) }),
      this.prisma.listing.count({ where }),
    ]);
    return paginated(rows.map((r) => this.toAdminListing(r, lang)), total, query);
  }

  async listing(id: string, lang: Language): Promise<AdminListing> {
    const row = await this.prisma.listing.findUnique({ where: { id }, include: listingInclude });
    if (!row) throw AppException.notFound(ErrorCode.LISTING_NOT_FOUND);
    return this.toAdminListing(row, lang);
  }

  async reports(query: PaginationQuery & { status?: ReportStatus }): Promise<Paginated<AdminReport>> {
    const where: Prisma.ReportWhereInput = { status: query.status };
    const [rows, total] = await Promise.all([
      this.prisma.report.findMany({
        where,
        include: {
          reporter: { select: { id: true, firstName: true, username: true } },
          listing: { select: { id: true, title: true, status: true } },
          reportedUser: { select: { id: true, firstName: true, username: true, status: true } },
          moderator: { select: { id: true, firstName: true } },
        },
        orderBy: { createdAt: query.status === ReportStatus.OPEN ? 'asc' : 'desc' },
        ...toSkipTake(query),
      }),
      this.prisma.report.count({ where }),
    ]);
    return paginated(
      rows.map((r) => ({
        id: r.id,
        reason: r.reason,
        description: r.description,
        status: r.status,
        createdAt: r.createdAt.toISOString(),
        reporter: r.reporter,
        listing: r.listing,
        reportedUser: r.reportedUser,
        conversationId: r.conversationId,
        moderator: r.moderator,
        resolutionNote: r.resolutionNote,
        resolvedAt: r.resolvedAt?.toISOString() ?? null,
      })),
      total,
      query,
    );
  }

  async resolveReport(id: string, input: ResolveReportInput, moderatorId: string, ip: string | null): Promise<AdminReport> {
    const { count } = await this.prisma.report.updateMany({
      where: { id, status: ReportStatus.OPEN },
      data: { status: input.status, resolutionNote: input.resolutionNote, moderatorId, resolvedAt: new Date() },
    });
    if (count !== 1) throw AppException.conflict(ErrorCode.CONFLICT, 'Report is not open');
    await this.audit.record({ actorId: moderatorId, action: 'report.resolve', entityType: 'Report', entityId: id, metadata: { status: input.status }, ipAddress: ip });
    return this.reportById(id);
  }

  private async reportById(id: string): Promise<AdminReport> {
    const r = await this.prisma.report.findUniqueOrThrow({
      where: { id },
      include: {
        reporter: { select: { id: true, firstName: true, username: true } },
        listing: { select: { id: true, title: true, status: true } },
        reportedUser: { select: { id: true, firstName: true, username: true, status: true } },
        moderator: { select: { id: true, firstName: true } },
      },
    });
    return {
      id: r.id,
      reason: r.reason,
      description: r.description,
      status: r.status,
      createdAt: r.createdAt.toISOString(),
      reporter: r.reporter,
      listing: r.listing,
      reportedUser: r.reportedUser,
      conversationId: r.conversationId,
      moderator: r.moderator,
      resolutionNote: r.resolutionNote,
      resolvedAt: r.resolvedAt?.toISOString() ?? null,
    };
  }

  async payments(query: PaginationQuery & { status?: PaymentStatus; provider?: PaymentProvider }): Promise<Paginated<AdminPayment>> {
    const where: Prisma.PaymentWhereInput = { status: query.status, provider: query.provider };
    const [rows, total] = await Promise.all([
      this.prisma.payment.findMany({
        where,
        include: this.paymentInclude(),
        // The review queue is oldest-first so nobody waits too long.
        orderBy: query.status === 'PROCESSING' ? { proofSubmittedAt: 'asc' } : { createdAt: 'desc' },
        ...toSkipTake(query),
      }),
      this.prisma.payment.count({ where }),
    ]);
    return paginated(rows.map((p) => this.toAdminPayment(p)), total, query);
  }

  async payment(id: string): Promise<AdminPayment> {
    const p = await this.prisma.payment.findUnique({ where: { id }, include: this.paymentInclude() });
    if (!p) throw AppException.notFound(ErrorCode.PAYMENT_NOT_FOUND);
    return this.toAdminPayment(p);
  }

  async auditLogs(query: PaginationQuery & { actorId?: string; entityType?: string; entityId?: string; action?: string }): Promise<Paginated<AuditLogEntry>> {
    const where: Prisma.AuditLogWhereInput = {
      actorId: query.actorId,
      entityType: query.entityType,
      entityId: query.entityId,
      action: query.action ? { startsWith: query.action } : undefined,
    };
    const [rows, total] = await Promise.all([
      this.prisma.auditLog.findMany({
        where,
        include: { actor: { select: { id: true, firstName: true, role: true } } },
        orderBy: { createdAt: 'desc' },
        ...toSkipTake(query),
      }),
      this.prisma.auditLog.count({ where }),
    ]);
    return paginated(
      rows.map((a) => ({
        id: a.id,
        actor: a.actor,
        action: a.action,
        entityType: a.entityType,
        entityId: a.entityId,
        metadata: (a.metadata as Record<string, unknown> | null) ?? null,
        ipAddress: a.ipAddress,
        createdAt: a.createdAt.toISOString(),
      })),
      total,
      query,
    );
  }

  private paymentInclude() {
    return {
      user: { select: { id: true, firstName: true, username: true } },
      listing: { select: { id: true, title: true, status: true } },
      receipt: true,
      reviewedBy: { select: { id: true, firstName: true } },
    };
  }

  private toAdminPayment(p: Prisma.PaymentGetPayload<{ include: ReturnType<AdminRecordsService['paymentInclude']> }>): AdminPayment {
    return {
      ...toPaymentSummary(p),
      user: p.user,
      listing: p.listing,
      reference: p.reference,
      proof: toPaymentProof(p, this.signer),
      failureReason: p.failureReason,
      reviewedBy: p.reviewedBy,
      reviewedAt: p.reviewedAt?.toISOString() ?? null,
    };
  }

  private toAdminListing(r: Prisma.ListingGetPayload<{ include: typeof listingInclude }>, lang: Language): AdminListing {
    return {
      ...toListingSummary({ ...r, media: r.media.slice(0, 1) }, { lang, signer: this.signer, privileged: true }),
      description: r.description,
      privateDetails: r.privateDetails,
      contactPhone: r.contactPhone,
      isModerated: r.isModerated,
      moderationNote: r.moderationNote,
      categoryIsSensitive: r.category.isSensitive,
      author: { id: r.user.id, firstName: r.user.firstName, username: r.user.username, telegramId: r.user.telegramId.toString(), status: r.user.status },
      media: r.media.map((m) => toMediaItem(m, this.signer)),
      openReportsCount: r._count.reports,
      paymentStatus: r.paidPayment?.status ?? null,
    };
  }
}
