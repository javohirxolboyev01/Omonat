import { ListingType } from './enums';

/**
 * NON-NEGOTIABLE business rules. Changing any value here requires explicit
 * product-owner approval (see docs/architecture.md → "Business rules").
 * They are deliberately NOT admin-editable settings.
 */
export const BUSINESS_RULES = {
  /** Publication fee for a LOST listing, in whole UZS (so'm). */
  LOST_LISTING_FEE_UZS: 5000,
  /** Publication fee for a FOUND listing. Always free. */
  FOUND_LISTING_FEE_UZS: 0,
  /** Omonat never takes a share of rewards. Rewards are settled directly between people. */
  REWARD_COMMISSION_PERCENT: 0,
  CURRENCY: 'UZS',
} as const;

export function publicationFeeUzs(type: ListingType): number {
  return type === ListingType.LOST ? BUSINESS_RULES.LOST_LISTING_FEE_UZS : BUSINESS_RULES.FOUND_LISTING_FEE_UZS;
}

export function requiresPayment(type: ListingType): boolean {
  return publicationFeeUzs(type) > 0;
}

/** Field-level limits, used by both client and server validation. */
export const LIMITS = {
  TITLE_MIN: 3,
  TITLE_MAX: 120,
  DESCRIPTION_MIN: 10,
  DESCRIPTION_MAX: 3000,
  ADDRESS_MAX: 300,
  PRIVATE_DETAILS_MAX: 1000,
  REWARD_MAX_UZS: 1_000_000_000,
  MESSAGE_MAX: 2000,
  REPORT_DESCRIPTION_MAX: 1000,
  CLAIM_MESSAGE_MAX: 1000,
  CLAIM_ANSWER_MAX: 300,
  MODERATION_REASON_MAX: 500,
  SEARCH_QUERY_MAX: 100,
  PAGE_SIZE_DEFAULT: 20,
  PAGE_SIZE_MAX: 50,
  /** A lost/found event cannot be dated further back than this. */
  EVENT_DATE_MAX_AGE_DAYS: 365 * 5,
} as const;
