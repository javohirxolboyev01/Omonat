import {
  canTransition,
  DELETABLE_LISTING_STATUSES,
  EDITABLE_LISTING_STATUSES,
  ListingStatus,
  pickLocalized,
  publicationFeeUzs,
  requiresPayment,
  type Language,
} from '@omonat/constants';
import type { ListingDetails, ListingOwnerAction, ListingSummary } from '@omonat/shared-types';
import type { Category, Listing, Media, Prisma, Region, User } from '@prisma/client';
import { formatDateOnly } from '../../common/utils/dates';
import { maskSensitiveText } from '../../common/utils/sensitive-data';
import { asLocalized, decimalToNumber } from '../../database/prisma/mappers';
import { parseVerificationFields } from '../categories/categories.service';
import { toMediaItem } from '../media/media.mapper';
import type { MediaUrlSigner } from '../media/media-url.signer';
import { toPublicUser } from '../users/user.mapper';

export const listingSummaryInclude = (viewerId?: string) =>
  ({
    category: true,
    region: true,
    district: true,
    media: { orderBy: { sortOrder: 'asc' }, take: 1 },
    favorites: viewerId ? { where: { userId: viewerId }, select: { id: true } } : false,
  }) satisfies Prisma.ListingInclude;

export type ListingWithSummaryRelations = Listing & {
  category: Category;
  region: Region;
  district: Region | null;
  media: Media[];
  favorites?: Array<{ id: string }>;
};

export type ListingWithDetailRelations = ListingWithSummaryRelations & {
  user: Pick<User, 'id' | 'firstName' | 'lastName' | 'isVerified' | 'createdAt'>;
};

export interface MapContext {
  lang: Language;
  signer: MediaUrlSigner;
  /** True when the viewer may see unmasked text (author or moderator). */
  privileged: boolean;
}

export function toListingSummary(l: ListingWithSummaryRelations, ctx: MapContext): ListingSummary {
  const cover = l.media[0];
  return {
    id: l.id,
    type: l.listingType,
    status: l.status,
    title: ctx.privileged ? l.title : maskSensitiveText(l.title),
    category: { id: l.category.id, name: pickLocalized(asLocalized(l.category.name), ctx.lang), icon: l.category.icon },
    region: { id: l.region.id, name: pickLocalized(asLocalized(l.region.name), ctx.lang) },
    district: l.district ? { id: l.district.id, name: pickLocalized(asLocalized(l.district.name), ctx.lang) } : null,
    eventDate: formatDateOnly(l.eventDate),
    rewardEnabled: l.rewardEnabled,
    rewardAmount: l.rewardAmount,
    coverImage: cover ? toMediaItem(cover, ctx.signer) : null,
    publishedAt: l.publishedAt?.toISOString() ?? null,
    createdAt: l.createdAt.toISOString(),
    isFavorite: (l.favorites?.length ?? 0) > 0,
  };
}

export function ownerActions(l: Pick<Listing, 'status' | 'listingType'>, hasActivePayment: boolean): ListingOwnerAction[] {
  const s = l.status as ListingStatus;
  const actions: ListingOwnerAction[] = [];
  if (EDITABLE_LISTING_STATUSES.includes(s)) actions.push('edit');
  if (s === ListingStatus.DRAFT || s === ListingStatus.CHANGES_REQUESTED) actions.push('submit');
  if (s === ListingStatus.PENDING_PAYMENT) actions.push('pay');
  if (canTransition(s, ListingStatus.MATCHED, 'OWNER')) actions.push('markMatched');
  if (canTransition(s, ListingStatus.ACTIVE, 'OWNER') && s === ListingStatus.MATCHED) actions.push('unmatch');
  if (canTransition(s, ListingStatus.RESOLVED, 'OWNER')) actions.push('resolve');
  if (s === ListingStatus.EXPIRED) actions.push('renew');
  if (canTransition(s, ListingStatus.ARCHIVED, 'OWNER') && !hasActivePayment) actions.push('archive');
  if (DELETABLE_LISTING_STATUSES.includes(s) && !hasActivePayment) actions.push('delete');
  return actions;
}

export function toListingDetails(
  l: ListingWithDetailRelations & { media: Media[] },
  ctx: MapContext & { isOwner: boolean; resolvedCount: number },
): ListingDetails {
  const summary = toListingSummary({ ...l, media: l.media.slice(0, 1) }, ctx);
  return {
    ...summary,
    description: ctx.privileged ? l.description : maskSensitiveText(l.description),
    addressDescription: l.addressDescription,
    latitude: decimalToNumber(l.latitude),
    longitude: decimalToNumber(l.longitude),
    media: l.media.map((m) => toMediaItem(m, ctx.signer)),
    author: toPublicUser(l.user, ctx.resolvedCount),
    isOwner: ctx.isOwner,
    expiresAt: l.expiresAt?.toISOString() ?? null,
    updatedAt: l.updatedAt.toISOString(),
    verificationFields: parseVerificationFields(l.category.verificationFields),
    privateDetails: ctx.privileged ? l.privateDetails : undefined,
    contactPhone: l.contactPhone,
  };
}

export const feeFor = (l: Pick<Listing, 'listingType'>) => ({
  paymentRequired: requiresPayment(l.listingType),
  publicationFeeUzs: publicationFeeUzs(l.listingType),
});
