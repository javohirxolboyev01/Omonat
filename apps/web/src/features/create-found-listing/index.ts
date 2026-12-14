import { ListingType, publicationFeeUzs } from '@topdim/constants';

/** Found listings are always free. No payment step exists in this flow. */
export const FOUND_LISTING_FLOW = {
  type: ListingType.FOUND,
  feeUzs: publicationFeeUzs(ListingType.FOUND),
  withReward: false,
  afterSubmit: (listingId: string) => `/listings/${listingId}`,
} as const;
