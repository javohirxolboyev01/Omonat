import { Injectable } from '@nestjs/common';
import { ListingStatus, ListingType, type TransitionActor } from '@omonat/constants';
import type { Listing } from '@prisma/client';
import type { Tx } from '../../database/prisma/prisma.service';
import { SettingsService } from '../settings/settings.service';
import { ListingStateService } from './listing-state.service';

/**
 * Decides where a listing goes once it is allowed to be reviewed/published
 * (found listing submitted, or lost listing paid): PENDING_MODERATION in PRE-moderation mode,
 * ACTIVE in POST-moderation mode.
 */
@Injectable()
export class ListingPublicationService {
  constructor(
    private readonly state: ListingStateService,
    private readonly settings: SettingsService,
  ) {}

  async enterReviewOrPublish(
    tx: Tx,
    listing: Listing,
    opts: { actor: TransitionActor; actorId: string | null; reason?: string },
  ): Promise<Listing> {
    // Defense in depth (the DB check constraint enforces this too).
    if (listing.listingType === ListingType.LOST && !listing.paidPaymentId) {
      throw new Error(`Invariant violated: lost listing ${listing.id} has no confirmed payment`);
    }
    const settings = await this.settings.getAll();
    if (settings['moderation.mode'] === 'POST') {
      return this.state.transition(tx, listing, ListingStatus.ACTIVE, {
        ...opts,
        durationDays: settings['listings.durationDays'],
        data: { isModerated: false },
      });
    }
    return this.state.transition(tx, listing, ListingStatus.PENDING_MODERATION, opts);
  }
}
