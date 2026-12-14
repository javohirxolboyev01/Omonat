import { HttpStatus, Injectable } from '@nestjs/common';
import { ClaimStatus, ConversationStatus, ErrorCode, ListingStatus, ListingType, NotificationType } from '@topdim/constants';
import type { OwnershipClaim } from '@topdim/shared-types';
import type { CreateClaimInput, DecideClaimInput } from '@topdim/validation';
import type { OwnershipClaim as DbClaim, Prisma, User } from '@prisma/client';
import { AppException } from '../../common/exceptions/app.exception';
import type { AuthenticatedUser } from '../../common/types/request-context';
import { looksLikeSecret } from '../../common/utils/sensitive-data';
import { PrismaService } from '../../database/prisma/prisma.service';
import { parseVerificationFields } from '../categories/categories.service';
import { ListingStateService } from '../listings/listing-state.service';
import { NotificationsService } from '../notifications/notifications.service';
import { toPublicUser } from '../users/user.mapper';

const CLAIMABLE: string[] = [ListingStatus.ACTIVE, ListingStatus.MATCHED];

/**
 * Ownership verification for FOUND items: the claimant answers the category's verification
 * questions; the finder compares them with the hidden details only they know, then approves
 * (which opens a conversation) or rejects. TOPDIM never asks for PINs, passwords or codes.
 */
@Injectable()
export class ClaimsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly state: ListingStateService,
    private readonly notifications: NotificationsService,
  ) {}

  async create(user: AuthenticatedUser, listingId: string, input: CreateClaimInput): Promise<OwnershipClaim> {
    const listing = await this.prisma.listing.findUnique({ where: { id: listingId }, include: { category: true } });
    if (!listing || !CLAIMABLE.includes(listing.status)) throw AppException.notFound(ErrorCode.LISTING_NOT_FOUND);
    if (listing.userId === user.id) throw AppException.badRequest(ErrorCode.CANNOT_CONTACT_OWN_LISTING);
    if (listing.listingType !== ListingType.FOUND) {
      throw AppException.badRequest(ErrorCode.CLAIM_NOT_ALLOWED, 'Ownership claims are for found items; contact the owner instead');
    }
    await this.assertNotBlocked(listing.userId, user.id);

    const existing = await this.prisma.ownershipClaim.findFirst({
      where: { listingId, claimantId: user.id, status: { in: [ClaimStatus.PENDING, ClaimStatus.APPROVED] } },
    });
    if (existing) throw AppException.conflict(ErrorCode.CLAIM_ALREADY_EXISTS);

    // Keep only answers to the configured questions.
    const allowedKeys = new Set(parseVerificationFields(listing.category.verificationFields).map((f) => f.key));
    const answers: Record<string, string> = {};
    for (const [key, value] of Object.entries(input.answers ?? {})) {
      if (allowedKeys.has(key) && value) answers[key] = value;
    }
    for (const [field, value] of [['message', input.message], ...Object.entries(answers)] as Array<[string, string]>) {
      if (looksLikeSecret(value)) {
        throw AppException.badRequest(ErrorCode.VALIDATION_FAILED, 'Do not share card numbers, PINs or codes', {
          [field === 'message' ? 'message' : `answers.${field}`]: 'validation:sensitiveData',
        });
      }
    }

    const claim = await this.prisma.ownershipClaim.create({
      data: { listingId, claimantId: user.id, message: input.message, answers },
      include: { claimant: true, listing: { select: { title: true, userId: true } } },
    });
    await this.notifications.notify({
      userId: listing.userId,
      type: NotificationType.CLAIM_RECEIVED,
      params: { listingTitle: listing.title },
      payload: { listingId },
      dedupeKey: `claim:${claim.id}`,
    });
    return this.toDto(claim, user.id);
  }

  /** Claims on one of the viewer's listings. */
  async forListing(user: AuthenticatedUser, listingId: string): Promise<OwnershipClaim[]> {
    const listing = await this.prisma.listing.findUnique({ where: { id: listingId }, select: { userId: true } });
    if (!listing || listing.userId !== user.id) throw AppException.notFound(ErrorCode.LISTING_NOT_FOUND);
    const claims = await this.prisma.ownershipClaim.findMany({
      where: { listingId },
      include: { claimant: true, listing: { select: { title: true, userId: true } } },
      orderBy: { createdAt: 'desc' },
    });
    return claims.map((c) => this.toDto(c, user.id));
  }

  async mine(user: AuthenticatedUser): Promise<OwnershipClaim[]> {
    const claims = await this.prisma.ownershipClaim.findMany({
      where: { claimantId: user.id },
      include: { claimant: true, listing: { select: { title: true, userId: true } } },
      orderBy: { createdAt: 'desc' },
      take: 100,
    });
    return claims.map((c) => this.toDto(c, user.id));
  }

  async decide(user: AuthenticatedUser, claimId: string, input: DecideClaimInput): Promise<OwnershipClaim> {
    const claim = await this.prisma.ownershipClaim.findUnique({ where: { id: claimId }, include: { listing: true } });
    if (!claim || claim.listing.userId !== user.id) throw AppException.notFound(ErrorCode.NOT_FOUND);
    if (claim.status !== ClaimStatus.PENDING) throw AppException.conflict(ErrorCode.CONFLICT, 'Claim already decided');

    const updated = await this.prisma.$transaction(async (tx) => {
      const { count } = await tx.ownershipClaim.updateMany({
        where: { id: claimId, status: ClaimStatus.PENDING },
        data: { status: input.decision, decisionNote: input.note ?? null, decidedAt: new Date() },
      });
      if (count !== 1) throw AppException.conflict(ErrorCode.CONFLICT, 'Claim already decided');

      if (input.decision === ClaimStatus.APPROVED) {
        const conversation = await tx.conversation.upsert({
          where: { listingId_participantId: { listingId: claim.listingId, participantId: claim.claimantId } },
          create: { listingId: claim.listingId, ownerId: user.id, participantId: claim.claimantId, status: ConversationStatus.ACTIVE, lastMessageAt: new Date() },
          update: { status: ConversationStatus.ACTIVE },
        });
        await tx.conversationMessage.create({ data: { conversationId: conversation.id, senderId: null, body: 'claim_approved' } });
        await tx.ownershipClaim.update({ where: { id: claimId }, data: { conversationId: conversation.id } });
        if (claim.listing.status === ListingStatus.ACTIVE) {
          await this.state.transition(tx, claim.listing, ListingStatus.MATCHED, { actor: 'OWNER', actorId: user.id, reason: 'ownership claim approved' });
        }
      }
      return tx.ownershipClaim.findUniqueOrThrow({
        where: { id: claimId },
        include: { claimant: true, listing: { select: { title: true, userId: true } } },
      });
    });

    await this.notifications.notify({
      userId: claim.claimantId,
      type: input.decision === ClaimStatus.APPROVED ? NotificationType.CLAIM_APPROVED : NotificationType.CLAIM_REJECTED,
      params: { listingTitle: claim.listing.title, reason: input.note },
      payload: updated.conversationId ? { listingId: claim.listingId, conversationId: updated.conversationId } : { listingId: claim.listingId },
      dedupeKey: `claim-decision:${claimId}`,
    });
    return this.toDto(updated, user.id);
  }

  async withdraw(user: AuthenticatedUser, claimId: string): Promise<OwnershipClaim> {
    const { count } = await this.prisma.ownershipClaim.updateMany({
      where: { id: claimId, claimantId: user.id, status: ClaimStatus.PENDING },
      data: { status: ClaimStatus.WITHDRAWN },
    });
    if (count !== 1) throw new AppException(ErrorCode.NOT_FOUND, HttpStatus.NOT_FOUND, 'No pending claim');
    const claim = await this.prisma.ownershipClaim.findUniqueOrThrow({
      where: { id: claimId },
      include: { claimant: true, listing: { select: { title: true, userId: true } } },
    });
    return this.toDto(claim, user.id);
  }

  private async assertNotBlocked(ownerId: string, userId: string): Promise<void> {
    const block = await this.prisma.userBlock.findFirst({
      where: { OR: [{ blockerId: ownerId, blockedId: userId }, { blockerId: userId, blockedId: ownerId }] },
    });
    if (block) throw AppException.forbidden(ErrorCode.USER_BLOCKED);
  }

  private toDto(c: DbClaim & { claimant: User; listing: { title: string; userId: string } }, viewerId: string): OwnershipClaim {
    return {
      id: c.id,
      listingId: c.listingId,
      listingTitle: c.listing.title,
      status: c.status,
      message: c.message,
      answers: (c.answers ?? {}) as Prisma.JsonObject as Record<string, string>,
      claimant: toPublicUser(c.claimant),
      isClaimant: c.claimantId === viewerId,
      conversationId: c.conversationId,
      decisionNote: c.decisionNote,
      createdAt: c.createdAt.toISOString(),
      decidedAt: c.decidedAt?.toISOString() ?? null,
    };
  }
}
