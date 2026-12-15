import { Injectable } from '@nestjs/common';
import { ErrorCode, ReportStatus } from '@omonat/constants';
import type { ReportItem } from '@omonat/shared-types';
import type { CreateReportInput } from '@omonat/validation';
import { AppException } from '../../common/exceptions/app.exception';
import type { AuthenticatedUser } from '../../common/types/request-context';
import { PrismaService } from '../../database/prisma/prisma.service';

/** Open reports that send an already-published listing back to the moderators' queue. */
const AUTO_REVIEW_THRESHOLD = 3;

@Injectable()
export class ReportsService {
  constructor(private readonly prisma: PrismaService) {}

  async create(user: AuthenticatedUser, input: CreateReportInput): Promise<ReportItem> {
    let reportedUserId = input.reportedUserId ?? null;
    if (input.listingId) {
      const listing = await this.prisma.listing.findUnique({ where: { id: input.listingId }, select: { userId: true } });
      if (!listing) throw AppException.notFound(ErrorCode.LISTING_NOT_FOUND);
      reportedUserId ??= listing.userId;
    }
    if (input.conversationId) {
      const c = await this.prisma.conversation.findUnique({ where: { id: input.conversationId } });
      // Only participants may report a conversation (reports reveal it to moderators).
      if (!c || (c.ownerId !== user.id && c.participantId !== user.id)) throw AppException.notFound(ErrorCode.CONVERSATION_NOT_FOUND);
      reportedUserId ??= c.ownerId === user.id ? c.participantId : c.ownerId;
    }
    if (reportedUserId === user.id) throw AppException.badRequest(ErrorCode.VALIDATION_FAILED, 'Cannot report yourself');
    if (reportedUserId && !input.listingId) {
      const exists = await this.prisma.user.findUnique({ where: { id: reportedUserId }, select: { id: true } });
      if (!exists) throw AppException.notFound();
    }

    const duplicate = await this.prisma.report.findFirst({
      where: {
        reporterId: user.id,
        status: ReportStatus.OPEN,
        listingId: input.listingId ?? null,
        conversationId: input.conversationId ?? null,
        reportedUserId,
      },
    });
    if (duplicate) throw AppException.conflict(ErrorCode.REPORT_DUPLICATE);

    const report = await this.prisma.report.create({
      data: {
        reporterId: user.id,
        listingId: input.listingId,
        conversationId: input.conversationId,
        reportedUserId,
        reason: input.reason,
        description: input.description,
      },
    });

    if (input.listingId) {
      const open = await this.prisma.report.count({ where: { listingId: input.listingId, status: ReportStatus.OPEN } });
      if (open >= AUTO_REVIEW_THRESHOLD) {
        await this.prisma.listing.update({ where: { id: input.listingId }, data: { isModerated: false } });
      }
    }
    return { id: report.id, reason: report.reason, description: report.description, status: report.status, createdAt: report.createdAt.toISOString() };
  }
}
