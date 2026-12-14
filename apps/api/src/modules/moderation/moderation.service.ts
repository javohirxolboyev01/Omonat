import { HttpStatus, Injectable } from '@nestjs/common';
import { ErrorCode, ListingStatus, ModerationAction, NotificationType } from '@topdim/constants';
import type { ModerationDecisionInput } from '@topdim/validation';
import type { Listing } from '@prisma/client';
import { AppException } from '../../common/exceptions/app.exception';
import { PrismaService } from '../../database/prisma/prisma.service';
import { AuditService } from '../audit/audit.service';
import { ListingEventsService } from '../listings/listing-events.service';
import { ListingStateService } from '../listings/listing-state.service';
import { NotificationsService } from '../notifications/notifications.service';
import { SettingsService } from '../settings/settings.service';

@Injectable()
export class ModerationService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly state: ListingStateService,
    private readonly events: ListingEventsService,
    private readonly notifications: NotificationsService,
    private readonly settings: SettingsService,
    private readonly audit: AuditService,
  ) {}

  /** Approve / reject / request changes. Every decision is audited and the author is notified. */
  async decide(listingId: string, input: ModerationDecisionInput, moderatorId: string, ip: string | null): Promise<Listing> {
    const listing = await this.prisma.listing.findUnique({ where: { id: listingId } });
    if (!listing) throw AppException.notFound(ErrorCode.LISTING_NOT_FOUND);
    const reason = input.reason ?? null;
    const moderation = { isModerated: true, moderatedById: moderatorId, moderatedAt: new Date(), moderationNote: reason };
    const durationDays = await this.settings.get('listings.durationDays');

    const result = await this.prisma.$transaction(async (tx) => {
      let updated: Listing;
      if (input.action === ModerationAction.APPROVE) {
        if (listing.status === ListingStatus.PENDING_MODERATION) {
          updated = await this.state.transition(tx, listing, ListingStatus.ACTIVE, { actor: 'MODERATOR', actorId: moderatorId, durationDays, data: moderation });
        } else if (listing.status === ListingStatus.ACTIVE || listing.status === ListingStatus.MATCHED) {
          // Post-moderation review of an already public listing.
          updated = await tx.listing.update({ where: { id: listingId }, data: moderation });
        } else {
          throw new AppException(ErrorCode.LISTING_INVALID_TRANSITION, HttpStatus.CONFLICT, `Cannot approve a ${listing.status} listing`);
        }
      } else {
        const to = input.action === ModerationAction.REJECT ? ListingStatus.REJECTED : ListingStatus.CHANGES_REQUESTED;
        updated = await this.state.transition(tx, listing, to, { actor: 'MODERATOR', actorId: moderatorId, reason, data: moderation });
      }
      await this.audit.record(
        {
          actorId: moderatorId,
          action: `moderation.${input.action.toLowerCase()}`,
          entityType: 'Listing',
          entityId: listingId,
          metadata: { from: listing.status, to: updated.status, reason, paidPaymentId: listing.paidPaymentId },
          ipAddress: ip,
        },
        tx,
      );
      return updated;
    });

    if (input.action === ModerationAction.APPROVE) {
      if (listing.status === ListingStatus.PENDING_MODERATION) await this.events.becameActive(result, NotificationType.MODERATION_APPROVED);
    } else {
      await this.notifications.notify({
        userId: listing.userId,
        type: input.action === ModerationAction.REJECT ? NotificationType.MODERATION_REJECTED : NotificationType.MODERATION_CHANGES_REQUESTED,
        params: { listingTitle: listing.title, reason: reason ?? undefined },
        payload: { listingId },
        dedupeKey: `moderation:${listingId}:${result.updatedAt.getTime()}`,
      });
    }
    return result;
  }
}
