import { ListingType, publicationFeeUzs } from '@topdim/constants';

/** Lost listings require the 5,000 UZS publication fee, paid and confirmed server-side before publication. */
export const LOST_LISTING_FLOW = {
  type: ListingType.LOST,
  feeUzs: publicationFeeUzs(ListingType.LOST),
  withReward: true,
  /** Where to go after submit: the server returns PENDING_PAYMENT. */
  afterSubmit: (listingId: string, status: string) =>
    status === 'PENDING_PAYMENT' ? `/listings/${listingId}/pay` : `/listings/${listingId}`,
} as const;
