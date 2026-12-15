import { Injectable, Logger } from '@nestjs/common';
import { ListingStatus, NotificationType } from '@omonat/constants';
import { DAY_MS } from '../../common/utils/dates';
import { PrismaService } from '../../database/prisma/prisma.service';
import { ListingStateService } from '../../modules/listings/listing-state.service';
import { NotificationsService } from '../../modules/notifications/notifications.service';
import { SettingsService } from '../../modules/settings/settings.service';

const BATCH = 200;

@Injectable()
export class ListingExpirationService {
  private readonly logger = new Logger(ListingExpirationService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly state: ListingStateService,
    private readonly notifications: NotificationsService,
    private readonly settings: SettingsService,
  ) {}

  /** Warn owners a few days before expiry (once per publication period). */
  async warnExpiring(now = new Date()): Promise<number> {
    const days = await this.settings.get('listings.expiryWarningDays');
    const listings = await this.prisma.listing.findMany({
      where: {
        status: { in: [ListingStatus.ACTIVE, ListingStatus.MATCHED] },
        expiresAt: { gt: now, lte: new Date(now.getTime() + days * DAY_MS) },
        expiryWarnedAt: null,
      },
      take: BATCH,
    });
    for (const l of listings) {
      const { count } = await this.prisma.listing.updateMany({ where: { id: l.id, expiryWarnedAt: null }, data: { expiryWarnedAt: now } });
      if (count !== 1) continue;
      await this.notifications.notify({
        userId: l.userId,
        type: NotificationType.LISTING_EXPIRING,
        params: { listingTitle: l.title, days: Math.max(1, Math.ceil((l.expiresAt!.getTime() - now.getTime()) / DAY_MS)) },
        payload: { listingId: l.id },
        dedupeKey: `expiring:${l.id}:${l.expiresAt!.getTime()}`,
      });
    }
    return listings.length;
  }

  async expireDue(now = new Date()): Promise<number> {
    const due = await this.prisma.listing.findMany({
      where: { status: { in: [ListingStatus.ACTIVE, ListingStatus.MATCHED] }, expiresAt: { lte: now } },
      take: BATCH,
    });
    let expired = 0;
    for (const l of due) {
      try {
        await this.prisma.$transaction((tx) => this.state.transition(tx, l, ListingStatus.EXPIRED, { actor: 'SYSTEM', actorId: null, reason: 'expired' }));
        expired++;
        await this.notifications.notify({
          userId: l.userId,
          type: NotificationType.LISTING_EXPIRED,
          params: { listingTitle: l.title },
          payload: { listingId: l.id },
          dedupeKey: `expired:${l.id}:${l.expiresAt!.getTime()}`,
        });
      } catch (e) {
        // Concurrent change (e.g. owner resolved it): skip.
        this.logger.warn(`Could not expire ${l.id}: ${(e as Error).message}`);
      }
    }
    return expired;
  }
}
