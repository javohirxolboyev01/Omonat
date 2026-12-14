import { HttpStatus, Injectable } from '@nestjs/common';
import { canTransition, ErrorCode, ListingStatus, type TransitionActor } from '@topdim/constants';
import type { Listing, Prisma } from '@prisma/client';
import { AppException } from '../../common/exceptions/app.exception';
import { addDays } from '../../common/utils/dates';
import type { Tx } from '../../database/prisma/prisma.service';

export interface TransitionOptions {
  actor: TransitionActor;
  actorId: string | null;
  reason?: string | null;
  /** Extra columns to update together with the status. */
  data?: Prisma.ListingUncheckedUpdateManyInput;
  /** Listing lifetime in days when the listing becomes ACTIVE. */
  durationDays?: number;
}

/**
 * The only place that changes Listing.status. Enforces the state machine from @topdim/constants,
 * uses an optimistic `WHERE status = from` guard against concurrent changes, and records history.
 */
@Injectable()
export class ListingStateService {
  async transition(tx: Tx, listing: Pick<Listing, 'id' | 'status'>, to: ListingStatus, opts: TransitionOptions): Promise<Listing> {
    const from = listing.status as ListingStatus;
    if (!canTransition(from, to, opts.actor)) {
      throw new AppException(ErrorCode.LISTING_INVALID_TRANSITION, HttpStatus.CONFLICT, `Cannot move listing from ${from} to ${to}`);
    }
    const now = new Date();
    const data: Prisma.ListingUncheckedUpdateManyInput = { ...opts.data, status: to };
    if (to === ListingStatus.ACTIVE) {
      data.publishedAt ??= now;
      data.expiresAt = addDays(now, opts.durationDays ?? 30);
      data.expiryWarnedAt = null;
    }
    if (to === ListingStatus.RESOLVED) data.resolvedAt = now;

    const { count } = await tx.listing.updateMany({ where: { id: listing.id, status: from }, data });
    if (count !== 1) {
      throw new AppException(ErrorCode.LISTING_INVALID_TRANSITION, HttpStatus.CONFLICT, 'Listing changed concurrently');
    }
    await tx.listingStatusHistory.create({
      data: { listingId: listing.id, fromStatus: from, toStatus: to, actorId: opts.actorId, reason: opts.reason ?? null },
    });
    return tx.listing.findUniqueOrThrow({ where: { id: listing.id } });
  }
}
