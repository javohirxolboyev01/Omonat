import { Injectable } from '@nestjs/common';
import { ListingStatus, NotificationType } from '@omonat/constants';
import type { Listing } from '@prisma/client';
import { BackgroundTasks } from '../../infrastructure/background/background-tasks.service';
import { NotificationsService } from '../notifications/notifications.service';

/**
 * Side effects that run AFTER a listing transaction commits (notifications, matching).
 * Failures here never roll back the business operation.
 */
/** Handled by MatchingService (registered there to avoid a module cycle). */
export const MATCHING_TASK = 'matching';

@Injectable()
export class ListingEventsService {
  constructor(
    private readonly notifications: NotificationsService,
    private readonly tasks: BackgroundTasks,
  ) {}

  /** The listing reached ACTIVE (published, approved, renewed): notify and look for matches. */
  async becameActive(listing: Listing, notification: NotificationType = NotificationType.LISTING_PUBLISHED): Promise<void> {
    await this.notifications.notify({
      userId: listing.userId,
      type: notification,
      params: { listingTitle: listing.title },
      payload: { listingId: listing.id },
      dedupeKey: `${notification}:${listing.id}:${listing.publishedAt?.getTime() ?? 0}:${listing.expiresAt?.getTime() ?? 0}`,
    });
    await this.enqueueMatching(listing.id);
  }

  async contentChanged(listing: Listing): Promise<void> {
    if (listing.status === ListingStatus.ACTIVE) await this.enqueueMatching(listing.id);
  }

  async submittedForReview(listing: Listing): Promise<void> {
    await this.notifications.notify({
      userId: listing.userId,
      type: NotificationType.LISTING_SUBMITTED,
      params: { listingTitle: listing.title },
      payload: { listingId: listing.id },
      dedupeKey: `submitted:${listing.id}:${listing.updatedAt.getTime()}`,
    });
  }

  async enqueueMatching(listingId: string): Promise<void> {
    // Short delay coalesces bursts of edits into one run; a run already waiting is not duplicated.
    this.tasks.enqueue(MATCHING_TASK, listingId, { key: listingId, delayMs: 3000 });
  }
}
