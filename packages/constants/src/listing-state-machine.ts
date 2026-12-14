import { ListingStatus } from './enums';

/**
 * Who may trigger a listing status transition.
 *  - OWNER: the listing author, through explicit API actions (never a raw "set status").
 *  - SYSTEM: backend workflows (payment confirmation, expiration job, moderation mode).
 *  - MODERATOR: moderators and admins through the moderation endpoints.
 */
export type TransitionActor = 'OWNER' | 'SYSTEM' | 'MODERATOR';

type S = ListingStatus;
const { DRAFT, PENDING_PAYMENT, PENDING_MODERATION, CHANGES_REQUESTED, ACTIVE, MATCHED, RESOLVED, REJECTED, EXPIRED, ARCHIVED } =
  ListingStatus;

/**
 * The single source of truth for permitted listing transitions.
 * Anything not listed here is forbidden.
 */
export const LISTING_TRANSITIONS: ReadonlyArray<{ from: S; to: S; actors: readonly TransitionActor[] }> = [
  // Submission
  { from: DRAFT, to: PENDING_PAYMENT, actors: ['SYSTEM'] }, // lost listing submitted
  { from: DRAFT, to: PENDING_MODERATION, actors: ['SYSTEM'] }, // found listing submitted (pre-moderation)
  { from: DRAFT, to: ACTIVE, actors: ['SYSTEM'] }, // found listing submitted (post-moderation mode)
  // Payment confirmed by the backend (never by the client)
  { from: PENDING_PAYMENT, to: PENDING_MODERATION, actors: ['SYSTEM'] },
  { from: PENDING_PAYMENT, to: ACTIVE, actors: ['SYSTEM'] },
  // Moderation
  { from: PENDING_MODERATION, to: ACTIVE, actors: ['MODERATOR'] },
  { from: PENDING_MODERATION, to: REJECTED, actors: ['MODERATOR'] },
  { from: PENDING_MODERATION, to: CHANGES_REQUESTED, actors: ['MODERATOR'] },
  { from: CHANGES_REQUESTED, to: PENDING_MODERATION, actors: ['SYSTEM'] }, // owner resubmits after editing
  { from: ACTIVE, to: REJECTED, actors: ['MODERATOR'] }, // remove fraudulent content after publication
  { from: ACTIVE, to: CHANGES_REQUESTED, actors: ['MODERATOR'] },
  { from: MATCHED, to: REJECTED, actors: ['MODERATOR'] },
  // Lifecycle
  { from: ACTIVE, to: MATCHED, actors: ['OWNER', 'SYSTEM'] },
  { from: MATCHED, to: ACTIVE, actors: ['OWNER'] }, // the match fell through
  { from: ACTIVE, to: RESOLVED, actors: ['OWNER'] },
  { from: MATCHED, to: RESOLVED, actors: ['OWNER'] },
  { from: ACTIVE, to: EXPIRED, actors: ['SYSTEM'] },
  { from: MATCHED, to: EXPIRED, actors: ['SYSTEM'] },
  { from: EXPIRED, to: ACTIVE, actors: ['OWNER'] }, // free renewal
  // Archive (owner removes the listing from view; kept for history)
  { from: DRAFT, to: ARCHIVED, actors: ['OWNER'] },
  { from: PENDING_PAYMENT, to: ARCHIVED, actors: ['OWNER'] },
  { from: CHANGES_REQUESTED, to: ARCHIVED, actors: ['OWNER'] },
  { from: ACTIVE, to: ARCHIVED, actors: ['OWNER'] },
  { from: MATCHED, to: ARCHIVED, actors: ['OWNER'] },
  { from: RESOLVED, to: ARCHIVED, actors: ['OWNER'] },
  { from: EXPIRED, to: ARCHIVED, actors: ['OWNER'] },
  { from: REJECTED, to: ARCHIVED, actors: ['OWNER'] },
];

export function canTransition(from: S, to: S, actor: TransitionActor): boolean {
  return LISTING_TRANSITIONS.some((t) => t.from === from && t.to === to && t.actors.includes(actor));
}

export function allowedTransitions(from: S, actor: TransitionActor): S[] {
  return LISTING_TRANSITIONS.filter((t) => t.from === from && t.actors.includes(actor)).map((t) => t.to);
}

/** Statuses in which the owner may edit content fields. */
export const EDITABLE_LISTING_STATUSES: readonly S[] = [DRAFT, PENDING_PAYMENT, CHANGES_REQUESTED, ACTIVE, EXPIRED];

/** Statuses in which the owner may hard-delete (only never-published listings). */
export const DELETABLE_LISTING_STATUSES: readonly S[] = [DRAFT, PENDING_PAYMENT];
