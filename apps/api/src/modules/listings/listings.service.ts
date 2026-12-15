import { HttpStatus, Injectable } from '@nestjs/common';
import {
  DELETABLE_LISTING_STATUSES,
  EDITABLE_LISTING_STATUSES,
  ErrorCode,
  ListingStatus,
  ListingType,
  PaymentStatus,
  PUBLIC_LISTING_STATUSES,
  UserRole,
  type Language,
  type LocalizedText,
} from '@omonat/constants';
import type { ListingDetails, ListingSummary, Paginated } from '@omonat/shared-types';
import type { CreateListingData, MyListingsQuery, UpdateListingInput } from '@omonat/validation';
import type { Category, Listing, Prisma } from '@prisma/client';
import { AppException } from '../../common/exceptions/app.exception';
import { hasRole } from '../../common/guards/roles.guard';
import type { AuthenticatedUser } from '../../common/types/request-context';
import { parseDateOnly } from '../../common/utils/dates';
import { paginated, toSkipTake } from '../../common/utils/pagination';
import { normalizeSearchText } from '../../common/utils/text';
import { asLocalized } from '../../database/prisma/mappers';
import { PrismaService } from '../../database/prisma/prisma.service';
import { CategoriesService } from '../categories/categories.service';
import { LocationsService } from '../locations/locations.service';
import { MediaService } from '../media/media.service';
import { MediaUrlSigner } from '../media/media-url.signer';
import { SettingsService } from '../settings/settings.service';
import { ListingEventsService } from './listing-events.service';
import { feeFor, listingSummaryInclude, ownerActions, toListingDetails, toListingSummary } from './listing.mapper';
import { ListingPublicationService } from './listing-publication.service';
import { ListingStateService } from './listing-state.service';

const ACTIVE_PAYMENT_STATUSES = [PaymentStatus.PROCESSING, PaymentStatus.PAID];

@Injectable()
export class ListingsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly categories: CategoriesService,
    private readonly locations: LocationsService,
    private readonly media: MediaService,
    private readonly signer: MediaUrlSigner,
    private readonly state: ListingStateService,
    private readonly publication: ListingPublicationService,
    private readonly events: ListingEventsService,
    private readonly settings: SettingsService,
  ) {}

  // ------------------------------------------------------------------ create / update

  async create(user: AuthenticatedUser, input: CreateListingData, lang: Language): Promise<ListingDetails> {
    const category = await this.requireCategory(input.categoryId);
    await this.requireRegion(input.regionId, input.districtId);

    const listing = await this.prisma.$transaction(async (tx) => {
      const created = await tx.listing.create({
        data: {
          userId: user.id,
          listingType: input.type,
          title: input.title,
          description: input.description,
          categoryId: input.categoryId,
          regionId: input.regionId,
          districtId: input.districtId ?? null,
          addressDescription: input.addressDescription ?? null,
          latitude: input.latitude ?? null,
          longitude: input.longitude ?? null,
          eventDate: parseDateOnly(input.eventDate),
          privateDetails: input.privateDetails ?? null,
          contactPhone: input.contactPhone,
          rewardEnabled: input.type === ListingType.LOST ? input.rewardEnabled : false,
          rewardAmount: input.type === ListingType.LOST && input.rewardEnabled ? (input.rewardAmount ?? null) : null,
          searchText: await this.buildSearchText(input.title, input.description, category),
          status: ListingStatus.DRAFT,
        },
      });
      await tx.listingStatusHistory.create({ data: { listingId: created.id, toStatus: ListingStatus.DRAFT, actorId: user.id } });
      await this.media.syncListingMedia(tx, created.id, user.id, input.mediaIds);
      return created;
    });
    return this.getDetails(listing.id, user, lang);
  }

  async update(user: AuthenticatedUser, id: string, input: UpdateListingInput, lang: Language): Promise<ListingDetails> {
    const listing = await this.loadOwned(id, user.id);
    if (!EDITABLE_LISTING_STATUSES.includes(listing.status as ListingStatus)) {
      throw new AppException(ErrorCode.LISTING_NOT_EDITABLE, HttpStatus.CONFLICT, 'Listing cannot be edited in its current status');
    }

    const rewardEnabled = input.rewardEnabled ?? listing.rewardEnabled;
    if (listing.listingType === ListingType.FOUND && rewardEnabled) {
      throw AppException.badRequest(ErrorCode.REWARD_NOT_ALLOWED, 'Rewards are offered by owners of lost items only', {
        rewardEnabled: 'validation:rewardOnlyForLost',
      });
    }
    const latitude = input.latitude !== undefined ? input.latitude : listing.latitude === null ? null : Number(listing.latitude);
    const longitude = input.longitude !== undefined ? input.longitude : listing.longitude === null ? null : Number(listing.longitude);
    if ((latitude == null) !== (longitude == null)) {
      throw AppException.badRequest(ErrorCode.VALIDATION_FAILED, 'Coordinates must be set together', { latitude: 'validation:coordinatesPair' });
    }

    const categoryId = input.categoryId ?? listing.categoryId;
    const category = await this.requireCategory(categoryId);
    const regionId = input.regionId ?? listing.regionId;
    const districtId = input.districtId !== undefined ? input.districtId : listing.districtId;
    if (input.regionId !== undefined || input.districtId !== undefined) await this.requireRegion(regionId, districtId);

    const title = input.title ?? listing.title;
    const description = input.description ?? listing.description;
    const contentChanged =
      input.title !== undefined ||
      input.description !== undefined ||
      input.mediaIds !== undefined ||
      input.categoryId !== undefined ||
      // A new public phone number is re-checked too (it could be swapped for a scammer's).
      (input.contactPhone !== undefined && input.contactPhone !== listing.contactPhone);

    const updated = await this.prisma.$transaction(async (tx) => {
      const row = await tx.listing.update({
        where: { id },
        data: {
          title,
          description,
          categoryId,
          regionId,
          districtId: districtId ?? null,
          addressDescription: input.addressDescription !== undefined ? input.addressDescription : undefined,
          latitude,
          longitude,
          eventDate: input.eventDate ? parseDateOnly(input.eventDate) : undefined,
          privateDetails: input.privateDetails !== undefined ? input.privateDetails : undefined,
          contactPhone: input.contactPhone,
          rewardEnabled,
          rewardAmount: rewardEnabled ? (input.rewardAmount !== undefined ? input.rewardAmount : listing.rewardAmount) : null,
          searchText: await this.buildSearchText(title, description, category),
          // Edited public content goes back into the moderators' queue (post-moderation review).
          isModerated: contentChanged && listing.status === ListingStatus.ACTIVE ? false : undefined,
        },
      });
      if (input.mediaIds) await this.media.syncListingMedia(tx, id, user.id, input.mediaIds);
      return row;
    });
    await this.events.contentChanged(updated);
    return this.getDetails(id, user, lang);
  }

  // ------------------------------------------------------------------ lifecycle

  /**
   * DRAFT → PENDING_PAYMENT (lost) or → review/publication (found, free).
   * CHANGES_REQUESTED → PENDING_MODERATION (resubmission after edits).
   */
  async submit(user: AuthenticatedUser, id: string, lang: Language): Promise<ListingDetails> {
    const listing = await this.loadOwned(id, user.id);
    const result = await this.prisma.$transaction(async (tx) => {
      if (listing.status === ListingStatus.CHANGES_REQUESTED) {
        return this.state.transition(tx, listing, ListingStatus.PENDING_MODERATION, { actor: 'SYSTEM', actorId: user.id, reason: 'resubmitted' });
      }
      if (listing.status !== ListingStatus.DRAFT) {
        throw new AppException(ErrorCode.LISTING_INVALID_TRANSITION, HttpStatus.CONFLICT, 'Only drafts can be submitted');
      }
      if (listing.listingType === ListingType.LOST) {
        return this.state.transition(tx, listing, ListingStatus.PENDING_PAYMENT, { actor: 'SYSTEM', actorId: user.id });
      }
      return this.publication.enterReviewOrPublish(tx, listing, { actor: 'SYSTEM', actorId: user.id });
    });
    await this.afterReviewEntry(result);
    return this.getDetails(id, user, lang);
  }

  async markMatched(user: AuthenticatedUser, id: string, lang: Language) {
    return this.ownerTransition(user, id, ListingStatus.MATCHED, lang);
  }

  async unmatch(user: AuthenticatedUser, id: string, lang: Language) {
    const listing = await this.loadOwned(id, user.id);
    if (listing.status !== ListingStatus.MATCHED) {
      throw new AppException(ErrorCode.LISTING_INVALID_TRANSITION, HttpStatus.CONFLICT, 'Listing is not matched');
    }
    return this.ownerTransition(user, id, ListingStatus.ACTIVE, lang);
  }

  async resolve(user: AuthenticatedUser, id: string, lang: Language) {
    return this.ownerTransition(user, id, ListingStatus.RESOLVED, lang);
  }

  /** Free renewal of an expired listing. */
  async renew(user: AuthenticatedUser, id: string, lang: Language) {
    const listing = await this.loadOwned(id, user.id);
    if (listing.status !== ListingStatus.EXPIRED) {
      throw new AppException(ErrorCode.LISTING_INVALID_TRANSITION, HttpStatus.CONFLICT, 'Only expired listings can be renewed');
    }
    const durationDays = await this.settings.get('listings.durationDays');
    const renewed = await this.prisma.$transaction((tx) =>
      this.state.transition(tx, listing, ListingStatus.ACTIVE, { actor: 'OWNER', actorId: user.id, durationDays, reason: 'renewed' }),
    );
    await this.events.enqueueMatching(renewed.id);
    return this.getDetails(id, user, lang);
  }

  async archive(user: AuthenticatedUser, id: string, reason: string | undefined, lang: Language) {
    await this.assertNoActivePayment(id, [PaymentStatus.PROCESSING]);
    return this.ownerTransition(user, id, ListingStatus.ARCHIVED, lang, reason);
  }

  /** Hard delete — only for listings that were never published and have no payment in flight or completed. */
  async remove(user: AuthenticatedUser, id: string): Promise<void> {
    const listing = await this.loadOwned(id, user.id);
    if (!DELETABLE_LISTING_STATUSES.includes(listing.status as ListingStatus)) {
      throw new AppException(ErrorCode.LISTING_NOT_DELETABLE, HttpStatus.CONFLICT, 'Archive published listings instead of deleting them');
    }
    await this.assertNoActivePayment(id, ACTIVE_PAYMENT_STATUSES);
    await this.prisma.$transaction(async (tx) => {
      await tx.media.updateMany({ where: { listingId: id }, data: { listingId: null } });
      await tx.listing.delete({ where: { id } });
    });
  }

  private async ownerTransition(user: AuthenticatedUser, id: string, to: ListingStatus, lang: Language, reason?: string) {
    const listing = await this.loadOwned(id, user.id);
    await this.prisma.$transaction((tx) => this.state.transition(tx, listing, to, { actor: 'OWNER', actorId: user.id, reason }));
    return this.getDetails(id, user, lang);
  }

  /** Called after a listing enters review or goes live (submit, payment confirmation). */
  async afterReviewEntry(listing: Listing): Promise<void> {
    if (listing.status === ListingStatus.ACTIVE) await this.events.becameActive(listing);
    else if (listing.status === ListingStatus.PENDING_MODERATION) await this.events.submittedForReview(listing);
  }

  // ------------------------------------------------------------------ reads

  async getDetails(id: string, viewer: AuthenticatedUser | undefined, lang: Language): Promise<ListingDetails> {
    const listing = await this.prisma.listing.findUnique({
      where: { id },
      include: {
        ...listingSummaryInclude(viewer?.id),
        media: { orderBy: { sortOrder: 'asc' } },
        user: { select: { id: true, firstName: true, lastName: true, isVerified: true, createdAt: true, status: true } },
      },
    });
    if (!listing) throw AppException.notFound(ErrorCode.LISTING_NOT_FOUND);

    const isOwner = viewer?.id === listing.userId;
    const isModerator = hasRole(viewer, UserRole.MODERATOR);
    const isPublic = (PUBLIC_LISTING_STATUSES as readonly string[]).includes(listing.status);
    if (!isPublic && !isOwner && !isModerator) throw AppException.notFound(ErrorCode.LISTING_NOT_FOUND);

    const resolvedCount = await this.prisma.listing.count({ where: { userId: listing.userId, status: ListingStatus.RESOLVED } });
    const details = toListingDetails(listing, {
      lang,
      signer: this.signer,
      privileged: isOwner || isModerator,
      isOwner,
      resolvedCount,
    });

    if (isOwner) {
      const [history, latestPayment, pendingClaimsCount, matchesCount, activePayment] = await Promise.all([
        this.prisma.listingStatusHistory.findMany({ where: { listingId: id }, orderBy: { createdAt: 'asc' } }),
        this.prisma.payment.findFirst({ where: { listingId: id }, orderBy: { createdAt: 'desc' } }),
        this.prisma.ownershipClaim.count({ where: { listingId: id, status: 'PENDING' } }),
        this.prisma.listingMatch.count({
          where: { status: { not: 'DISMISSED' }, OR: [{ lostListingId: id }, { foundListingId: id }] },
        }),
        this.prisma.payment.count({ where: { listingId: id, status: { in: [PaymentStatus.PROCESSING] } } }),
      ]);
      details.ownerView = {
        moderationNote: listing.moderationNote,
        isModerated: listing.isModerated,
        ...feeFor(listing),
        latestPayment: latestPayment
          ? {
              id: latestPayment.id,
              listingId: latestPayment.listingId,
              amount: latestPayment.amount,
              currency: latestPayment.currency,
              purpose: latestPayment.purpose,
              provider: latestPayment.provider,
              status: latestPayment.status,
              paidAt: latestPayment.paidAt?.toISOString() ?? null,
              expiresAt: latestPayment.expiresAt?.toISOString() ?? null,
              createdAt: latestPayment.createdAt.toISOString(),
            }
          : null,
        pendingClaimsCount,
        matchesCount,
        allowedActions: ownerActions(listing, activePayment > 0 || (listing.status === ListingStatus.PENDING_PAYMENT && latestPayment?.status === PaymentStatus.PAID)),
        statusHistory: history.map((h) => ({
          fromStatus: h.fromStatus,
          toStatus: h.toStatus,
          reason: h.reason,
          createdAt: h.createdAt.toISOString(),
        })),
      };
    } else if (viewer) {
      const [conversation, claim] = await Promise.all([
        this.prisma.conversation.findUnique({ where: { listingId_participantId: { listingId: id, participantId: viewer.id } }, select: { id: true } }),
        this.prisma.ownershipClaim.findFirst({ where: { listingId: id, claimantId: viewer.id }, orderBy: { createdAt: 'desc' }, select: { status: true } }),
      ]);
      details.viewerConversationId = conversation?.id ?? null;
      details.viewerClaimStatus = claim?.status ?? null;
    }
    return details;
  }

  async mine(user: AuthenticatedUser, query: MyListingsQuery, lang: Language): Promise<Paginated<ListingSummary>> {
    const where: Prisma.ListingWhereInput = { userId: user.id, status: query.status, listingType: query.type };
    const [rows, total] = await Promise.all([
      this.prisma.listing.findMany({
        where,
        include: listingSummaryInclude(user.id),
        orderBy: { updatedAt: 'desc' },
        ...toSkipTake(query),
      }),
      this.prisma.listing.count({ where }),
    ]);
    return paginated(
      rows.map((r) => toListingSummary(r, { lang, signer: this.signer, privileged: true })),
      total,
      query,
    );
  }

  // ------------------------------------------------------------------ helpers

  /** Loads a listing owned by the user; 404 otherwise (never reveals other users' listings). */
  async loadOwned(id: string, userId: string): Promise<Listing> {
    const listing = await this.prisma.listing.findUnique({ where: { id } });
    if (!listing || listing.userId !== userId) throw AppException.notFound(ErrorCode.LISTING_NOT_FOUND);
    return listing;
  }

  private async assertNoActivePayment(listingId: string, statuses: PaymentStatus[]): Promise<void> {
    const count = await this.prisma.payment.count({ where: { listingId, status: { in: statuses } } });
    if (count > 0) throw AppException.conflict(ErrorCode.PAYMENT_IN_PROGRESS, 'A payment for this listing is in progress or completed');
  }

  private async requireCategory(id: string): Promise<Category> {
    const category = await this.categories.findActive(id);
    if (!category) throw AppException.badRequest(ErrorCode.CATEGORY_INVALID, 'Unknown category', { categoryId: 'validation:invalidCategory' });
    return category;
  }

  private async requireRegion(regionId: string, districtId: string | null | undefined): Promise<void> {
    if (!(await this.locations.validatePair(regionId, districtId))) {
      throw AppException.badRequest(ErrorCode.REGION_INVALID, 'Unknown region/district', { regionId: 'validation:invalidRegion' });
    }
  }

  /** Title + description + category (and parent) names in every language, normalized to Latin. */
  async buildSearchText(title: string, description: string, category: Category): Promise<string> {
    const names = (c: Category) => Object.values(asLocalized(c.name) as LocalizedText);
    const parent = category.parentId ? await this.categories.findById(category.parentId) : null;
    return normalizeSearchText(title, description, ...names(category), ...(parent ? names(parent) : []));
  }
}
