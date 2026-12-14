/**
 * Domain enums shared by the API, bot and Mini App.
 *
 * These MUST stay identical to the enums in apps/api/prisma/schema.prisma.
 * A unit test in the API (enums-sync.spec.ts) fails if they drift apart.
 */

const values = <T extends Record<string, string>>(obj: T) => Object.values(obj) as T[keyof T][];

export const UserRole = {
  USER: 'USER',
  MODERATOR: 'MODERATOR',
  ADMIN: 'ADMIN',
  SUPER_ADMIN: 'SUPER_ADMIN',
} as const;
export type UserRole = (typeof UserRole)[keyof typeof UserRole];
export const USER_ROLES = values(UserRole);

/** Higher number = more privileges. Used for "at least role X" checks. */
export const ROLE_RANK: Record<UserRole, number> = {
  USER: 0,
  MODERATOR: 1,
  ADMIN: 2,
  SUPER_ADMIN: 3,
};

export const UserStatus = {
  ACTIVE: 'ACTIVE',
  SUSPENDED: 'SUSPENDED',
  DELETED: 'DELETED',
} as const;
export type UserStatus = (typeof UserStatus)[keyof typeof UserStatus];
export const USER_STATUSES = values(UserStatus);

export const ListingType = {
  LOST: 'LOST',
  FOUND: 'FOUND',
} as const;
export type ListingType = (typeof ListingType)[keyof typeof ListingType];
export const LISTING_TYPES = values(ListingType);

export const ListingStatus = {
  DRAFT: 'DRAFT',
  PENDING_PAYMENT: 'PENDING_PAYMENT',
  PENDING_MODERATION: 'PENDING_MODERATION',
  CHANGES_REQUESTED: 'CHANGES_REQUESTED',
  ACTIVE: 'ACTIVE',
  MATCHED: 'MATCHED',
  RESOLVED: 'RESOLVED',
  REJECTED: 'REJECTED',
  EXPIRED: 'EXPIRED',
  ARCHIVED: 'ARCHIVED',
} as const;
export type ListingStatus = (typeof ListingStatus)[keyof typeof ListingStatus];
export const LISTING_STATUSES = values(ListingStatus);

/** Statuses in which a listing is visible to the public. */
export const PUBLIC_LISTING_STATUSES: readonly ListingStatus[] = [
  ListingStatus.ACTIVE,
  ListingStatus.MATCHED,
  ListingStatus.RESOLVED,
];

export const RegionType = {
  REGION: 'REGION',
  CITY: 'CITY',
  DISTRICT: 'DISTRICT',
} as const;
export type RegionType = (typeof RegionType)[keyof typeof RegionType];

export const MediaType = {
  IMAGE: 'IMAGE',
} as const;
export type MediaType = (typeof MediaType)[keyof typeof MediaType];

export const PaymentPurpose = {
  LOST_LISTING_PUBLICATION: 'LOST_LISTING_PUBLICATION',
} as const;
export type PaymentPurpose = (typeof PaymentPurpose)[keyof typeof PaymentPurpose];

export const PaymentProvider = {
  /** Manual transfer to the project's card; an admin confirms receipt. */
  CARD_TRANSFER: 'CARD_TRANSFER',
  /** Development/test only. The API refuses to enable it when NODE_ENV=production. */
  SANDBOX: 'SANDBOX',
} as const;
export type PaymentProvider = (typeof PaymentProvider)[keyof typeof PaymentProvider];
export const PAYMENT_PROVIDERS = values(PaymentProvider);

export const PaymentStatus = {
  /** Waiting for the user to transfer the money. */
  PENDING: 'PENDING',
  /** The user submitted a receipt; waiting for an admin to check the money arrived. */
  PROCESSING: 'PROCESSING',
  /** An admin confirmed receipt. Only this status publishes a lost listing. */
  PAID: 'PAID',
  /** An admin rejected the proof (money not found, wrong amount, ...). */
  FAILED: 'FAILED',
  CANCELLED: 'CANCELLED',
  EXPIRED: 'EXPIRED',
  REFUNDED: 'REFUNDED',
} as const;
export type PaymentStatus = (typeof PaymentStatus)[keyof typeof PaymentStatus];
export const PAYMENT_STATUSES = values(PaymentStatus);

export const NotificationType = {
  LISTING_PUBLISHED: 'LISTING_PUBLISHED',
  LISTING_SUBMITTED: 'LISTING_SUBMITTED',
  PAYMENT_CONFIRMED: 'PAYMENT_CONFIRMED',
  MATCH_FOUND: 'MATCH_FOUND',
  LISTING_EXPIRING: 'LISTING_EXPIRING',
  LISTING_EXPIRED: 'LISTING_EXPIRED',
  LISTING_STATUS_CHANGED: 'LISTING_STATUS_CHANGED',
  MODERATION_APPROVED: 'MODERATION_APPROVED',
  MODERATION_REJECTED: 'MODERATION_REJECTED',
  MODERATION_CHANGES_REQUESTED: 'MODERATION_CHANGES_REQUESTED',
  PAYMENT_REJECTED: 'PAYMENT_REJECTED',
  CLAIM_RECEIVED: 'CLAIM_RECEIVED',
  CLAIM_APPROVED: 'CLAIM_APPROVED',
  CLAIM_REJECTED: 'CLAIM_REJECTED',
  CONTACT_REQUEST: 'CONTACT_REQUEST',
  CONTACT_ACCEPTED: 'CONTACT_ACCEPTED',
  NEW_MESSAGE: 'NEW_MESSAGE',
  ACCOUNT_SUSPENDED: 'ACCOUNT_SUSPENDED',
  SYSTEM: 'SYSTEM',
} as const;
export type NotificationType = (typeof NotificationType)[keyof typeof NotificationType];
export const NOTIFICATION_TYPES = values(NotificationType);

export const NotificationStatus = {
  PENDING: 'PENDING',
  SENT: 'SENT',
  FAILED: 'FAILED',
  SKIPPED: 'SKIPPED',
} as const;
export type NotificationStatus = (typeof NotificationStatus)[keyof typeof NotificationStatus];

export const ReportReason = {
  FRAUD: 'FRAUD',
  SPAM: 'SPAM',
  INAPPROPRIATE: 'INAPPROPRIATE',
  PERSONAL_DATA: 'PERSONAL_DATA',
  DUPLICATE: 'DUPLICATE',
  ABUSE: 'ABUSE',
  OTHER: 'OTHER',
} as const;
export type ReportReason = (typeof ReportReason)[keyof typeof ReportReason];
export const REPORT_REASONS = values(ReportReason);

export const ReportStatus = {
  OPEN: 'OPEN',
  RESOLVED: 'RESOLVED',
  DISMISSED: 'DISMISSED',
} as const;
export type ReportStatus = (typeof ReportStatus)[keyof typeof ReportStatus];
export const REPORT_STATUSES = values(ReportStatus);

export const ConversationStatus = {
  /** Contact request sent, waiting for the listing author to accept. */
  PENDING: 'PENDING',
  ACTIVE: 'ACTIVE',
  DECLINED: 'DECLINED',
  CLOSED: 'CLOSED',
  BLOCKED: 'BLOCKED',
} as const;
export type ConversationStatus = (typeof ConversationStatus)[keyof typeof ConversationStatus];

export const ClaimStatus = {
  PENDING: 'PENDING',
  APPROVED: 'APPROVED',
  REJECTED: 'REJECTED',
  WITHDRAWN: 'WITHDRAWN',
} as const;
export type ClaimStatus = (typeof ClaimStatus)[keyof typeof ClaimStatus];

export const MatchStatus = {
  SUGGESTED: 'SUGGESTED',
  DISMISSED: 'DISMISSED',
  CONFIRMED: 'CONFIRMED',
} as const;
export type MatchStatus = (typeof MatchStatus)[keyof typeof MatchStatus];

export const PolicyApprovalStatus = {
  /** Written by the team, not yet sent for scholarly review. */
  DRAFT: 'DRAFT',
  /** Sent to qualified Hanafi scholars, awaiting their decision. */
  PENDING_SCHOLAR_REVIEW: 'PENDING_SCHOLAR_REVIEW',
  /** Approved by named scholars (approvedBy must be filled). */
  APPROVED: 'APPROVED',
  /** Scholars requested changes. */
  CHANGES_REQUESTED: 'CHANGES_REQUESTED',
  /** Non-religious policy (e.g. privacy) — approved by the product owner. */
  PRODUCT_APPROVED: 'PRODUCT_APPROVED',
} as const;
export type PolicyApprovalStatus = (typeof PolicyApprovalStatus)[keyof typeof PolicyApprovalStatus];
export const POLICY_APPROVAL_STATUSES = values(PolicyApprovalStatus);

export const ModerationAction = {
  APPROVE: 'APPROVE',
  REJECT: 'REJECT',
  REQUEST_CHANGES: 'REQUEST_CHANGES',
} as const;
export type ModerationAction = (typeof ModerationAction)[keyof typeof ModerationAction];
