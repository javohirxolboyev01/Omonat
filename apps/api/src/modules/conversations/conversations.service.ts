import { HttpStatus, Injectable } from '@nestjs/common';
import { ConversationStatus, ErrorCode, ListingStatus, NotificationType, type Language } from '@omonat/constants';
import type { ConversationDetails, ConversationMessage, ConversationParticipant, ConversationSummary } from '@omonat/shared-types';
import type { ConversationActionInput, CreateConversationInput } from '@omonat/validation';
import type { Conversation, ConversationMessage as DbMessage, Listing, Media, User } from '@prisma/client';
import { AppException } from '../../common/exceptions/app.exception';
import type { AuthenticatedUser } from '../../common/types/request-context';
import { looksLikeSecret } from '../../common/utils/sensitive-data';
import { PrismaService } from '../../database/prisma/prisma.service';
import { toMediaItem } from '../media/media.mapper';
import { MediaUrlSigner } from '../media/media-url.signer';
import { NotificationsService } from '../notifications/notifications.service';
import { toPublicUser } from '../users/user.mapper';

/** Messages a requester may send before the listing author accepts the contact request. */
const MAX_PENDING_MESSAGES = 3;
const MESSAGE_PAGE = 200;
/** At most one "new message" Telegram notification per conversation per recipient per 10 minutes. */
const MESSAGE_NOTIFY_BUCKET_MS = 10 * 60 * 1000;

/** System message bodies are i18n keys (namespace "conversations", prefix "system."). */
export const SystemMessage = {
  CLAIM_APPROVED: 'claim_approved',
  CONTACT_ACCEPTED: 'contact_accepted',
  CONTACT_DECLINED: 'contact_declined',
  CLOSED: 'conversation_closed',
  BLOCKED: 'user_blocked',
  CONTACT_SHARED: 'contact_shared',
} as const;

type FullConversation = Conversation & {
  listing: Listing & { media: Media[] };
  owner: User;
  participant: User;
};

/**
 * Safe communication between a listing author and another user. Phone numbers and usernames are
 * revealed only after the person explicitly agrees, per conversation. Server-side checks ensure
 * users can only see their own conversations.
 */
@Injectable()
export class ConversationsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly notifications: NotificationsService,
    private readonly signer: MediaUrlSigner,
  ) {}

  /**
   * Opens a chat with the author of any listing (lost or found), straight from the listing page.
   * The chat is active at once: no accept step. Owners can still close or block it, and report the sender.
   * Found items additionally have ownership claims ("this is mine") for the verified handover.
   */
  async create(user: AuthenticatedUser, input: CreateConversationInput, lang: Language): Promise<ConversationDetails> {
    const listing = await this.prisma.listing.findUnique({ where: { id: input.listingId } });
    if (!listing || (listing.status !== ListingStatus.ACTIVE && listing.status !== ListingStatus.MATCHED)) {
      throw AppException.notFound(ErrorCode.LISTING_NOT_FOUND);
    }
    if (listing.userId === user.id) throw AppException.badRequest(ErrorCode.CANNOT_CONTACT_OWN_LISTING);
    await this.assertNotBlocked(listing.userId, user.id);
    this.assertNoSecrets(input.message);

    const existing = await this.prisma.conversation.findUnique({
      where: { listingId_participantId: { listingId: listing.id, participantId: user.id } },
    });
    if (existing) {
      if (existing.status === ConversationStatus.DECLINED || existing.status === ConversationStatus.BLOCKED) {
        throw AppException.forbidden(ErrorCode.CONVERSATION_CLOSED);
      }
      // A request made before chats opened directly: it becomes a normal chat. Closed chats stay closed.
      if (existing.status === ConversationStatus.PENDING) {
        await this.prisma.conversation.update({ where: { id: existing.id }, data: { status: ConversationStatus.ACTIVE } });
      }
      await this.send(user, existing.id, input.message);
      return this.details(user, existing.id, lang);
    }

    const conversation = await this.prisma.conversation.create({
      data: {
        listingId: listing.id,
        ownerId: listing.userId,
        participantId: user.id,
        status: ConversationStatus.ACTIVE,
        lastMessageAt: new Date(),
        participantLastReadAt: new Date(),
        messages: { create: { senderId: user.id, body: input.message } },
      },
    });
    const sender = await this.prisma.user.findUniqueOrThrow({ where: { id: user.id }, select: { firstName: true } });
    await this.notifications.notify({
      userId: listing.userId,
      type: NotificationType.NEW_MESSAGE,
      params: { listingTitle: listing.title, senderName: sender.firstName },
      payload: { listingId: listing.id, conversationId: conversation.id },
      dedupeKey: `contact:${conversation.id}`,
    });
    return this.details(user, conversation.id, lang);
  }

  async list(user: AuthenticatedUser): Promise<ConversationSummary[]> {
    const rows = await this.prisma.conversation.findMany({
      where: { OR: [{ ownerId: user.id }, { participantId: user.id }] },
      include: this.include(),
      orderBy: { updatedAt: 'desc' },
      take: 100,
    });
    if (!rows.length) return [];
    // One query for the last message of each conversation, one for unread counts (no N+1).
    const ids = rows.map((r) => r.id);
    const [lastMessages, unread] = await Promise.all([
      this.prisma.$queryRaw<Array<DbMessage>>`
        SELECT DISTINCT ON ("conversationId") * FROM "ConversationMessage"
        WHERE "conversationId" = ANY(${ids}::uuid[]) ORDER BY "conversationId", "createdAt" DESC`,
      this.prisma.$queryRaw<Array<{ conversationId: string; count: bigint }>>`
        SELECT m."conversationId", COUNT(*)::bigint AS count
        FROM "ConversationMessage" m JOIN "Conversation" c ON c.id = m."conversationId"
        WHERE m."conversationId" = ANY(${ids}::uuid[])
          AND (m."senderId" IS NULL OR m."senderId" <> ${user.id}::uuid)
          AND m."createdAt" > COALESCE(CASE WHEN c."ownerId" = ${user.id}::uuid THEN c."ownerLastReadAt" ELSE c."participantLastReadAt" END, 'epoch')
        GROUP BY m."conversationId"`,
    ]);
    const lastBy = new Map(lastMessages.map((m) => [m.conversationId, m]));
    const unreadBy = new Map(unread.map((u) => [u.conversationId, Number(u.count)]));
    return rows.map((c) => this.toSummary(c, user.id, lastBy.get(c.id) ?? null, unreadBy.get(c.id) ?? 0));
  }

  async details(user: AuthenticatedUser, id: string, _lang: Language): Promise<ConversationDetails> {
    const c = await this.loadOwn(user, id);
    const messages = await this.prisma.conversationMessage.findMany({
      where: { conversationId: id },
      orderBy: { createdAt: 'desc' },
      take: MESSAGE_PAGE,
    });
    const isOwner = c.ownerId === user.id;
    await this.prisma.conversation.update({
      where: { id },
      data: isOwner ? { ownerLastReadAt: new Date() } : { participantLastReadAt: new Date() },
    });
    const ordered = messages.reverse();
    return {
      ...this.toSummary(c, user.id, ordered[ordered.length - 1] ?? null, 0),
      messages: ordered.map((m) => this.toMessage(m, user.id)),
      iSharedPhone: isOwner ? c.ownerSharedPhone : c.participantSharedPhone,
      canSendMessages: this.canSend(c, user.id, ordered),
    };
  }

  async send(user: AuthenticatedUser, id: string, body: string): Promise<ConversationMessage> {
    const c = await this.loadOwn(user, id);
    this.assertNoSecrets(body);
    const recent = await this.prisma.conversationMessage.findMany({ where: { conversationId: id }, orderBy: { createdAt: 'desc' }, take: MAX_PENDING_MESSAGES + 1 });
    if (!this.canSend(c, user.id, recent)) throw AppException.forbidden(ErrorCode.CONVERSATION_CLOSED);

    const now = new Date();
    const isOwner = c.ownerId === user.id;
    const [message] = await this.prisma.$transaction([
      this.prisma.conversationMessage.create({ data: { conversationId: id, senderId: user.id, body } }),
      this.prisma.conversation.update({
        where: { id },
        data: { lastMessageAt: now, ...(isOwner ? { ownerLastReadAt: now } : { participantLastReadAt: now }) },
      }),
    ]);
    const recipient = isOwner ? c.participant : c.owner;
    const sender = isOwner ? c.owner : c.participant;
    await this.notifications.notify({
      userId: recipient.id,
      type: NotificationType.NEW_MESSAGE,
      params: { listingTitle: c.listing.title, senderName: sender.firstName },
      payload: { listingId: c.listingId, conversationId: id },
      dedupeKey: `msg:${id}:${recipient.id}:${Math.floor(now.getTime() / MESSAGE_NOTIFY_BUCKET_MS)}`,
    });
    return this.toMessage(message, user.id);
  }

  async action(user: AuthenticatedUser, id: string, input: ConversationActionInput, lang: Language): Promise<ConversationDetails> {
    const c = await this.loadOwn(user, id);
    const isOwner = c.ownerId === user.id;
    const transition = async (to: ConversationStatus, systemBody: string, from: ConversationStatus[]) => {
      if (!from.includes(c.status as ConversationStatus)) throw AppException.conflict(ErrorCode.CONFLICT, `Conversation is ${c.status}`);
      await this.prisma.$transaction([
        this.prisma.conversation.update({ where: { id }, data: { status: to } }),
        this.prisma.conversationMessage.create({ data: { conversationId: id, senderId: null, body: systemBody } }),
      ]);
    };

    switch (input.action) {
      case 'ACCEPT':
        if (!isOwner) throw AppException.forbidden();
        await transition(ConversationStatus.ACTIVE, SystemMessage.CONTACT_ACCEPTED, [ConversationStatus.PENDING]);
        await this.notifications.notify({
          userId: c.participantId,
          type: NotificationType.CONTACT_ACCEPTED,
          params: { listingTitle: c.listing.title },
          payload: { listingId: c.listingId, conversationId: id },
          dedupeKey: `contact-accepted:${id}`,
        });
        break;
      case 'DECLINE':
        if (!isOwner) throw AppException.forbidden();
        await transition(ConversationStatus.DECLINED, SystemMessage.CONTACT_DECLINED, [ConversationStatus.PENDING]);
        break;
      case 'CLOSE':
        await transition(ConversationStatus.CLOSED, SystemMessage.CLOSED, [ConversationStatus.PENDING, ConversationStatus.ACTIVE]);
        break;
      case 'BLOCK': {
        const otherId = isOwner ? c.participantId : c.ownerId;
        await this.prisma.$transaction([
          this.prisma.userBlock.upsert({
            where: { blockerId_blockedId: { blockerId: user.id, blockedId: otherId } },
            create: { blockerId: user.id, blockedId: otherId },
            update: {},
          }),
          this.prisma.conversation.updateMany({
            where: {
              status: { notIn: [ConversationStatus.BLOCKED] },
              OR: [
                { ownerId: user.id, participantId: otherId },
                { ownerId: otherId, participantId: user.id },
              ],
            },
            data: { status: ConversationStatus.BLOCKED },
          }),
          this.prisma.conversationMessage.create({ data: { conversationId: id, senderId: null, body: SystemMessage.BLOCKED } }),
        ]);
        break;
      }
    }
    return this.details(user, id, lang);
  }

  /** Explicit, per-conversation consent to reveal one's phone number and Telegram username. */
  async sharePhone(user: AuthenticatedUser, id: string, share: boolean, lang: Language): Promise<ConversationDetails> {
    const c = await this.loadOwn(user, id);
    const isOwner = c.ownerId === user.id;
    const me = isOwner ? c.owner : c.participant;
    if (share && !me.phoneNumber && !me.username) throw AppException.badRequest(ErrorCode.PHONE_NOT_SHARED, 'Share your phone number with the bot first');
    if (share && c.status !== ConversationStatus.ACTIVE) throw AppException.conflict(ErrorCode.CONVERSATION_CLOSED);
    await this.prisma.$transaction([
      this.prisma.conversation.update({ where: { id }, data: isOwner ? { ownerSharedPhone: share } : { participantSharedPhone: share } }),
      ...(share ? [this.prisma.conversationMessage.create({ data: { conversationId: id, senderId: null, body: SystemMessage.CONTACT_SHARED } })] : []),
    ]);
    return this.details(user, id, lang);
  }

  private canSend(c: Conversation, userId: string, recentDesc: DbMessage[]): boolean {
    if (c.status === ConversationStatus.ACTIVE) return true;
    if (c.status !== ConversationStatus.PENDING || c.participantId !== userId) return false;
    const pendingSent = recentDesc.filter((m) => m.senderId === userId).length;
    return pendingSent < MAX_PENDING_MESSAGES;
  }

  private async loadOwn(user: AuthenticatedUser, id: string): Promise<FullConversation> {
    const c = await this.prisma.conversation.findUnique({ where: { id }, include: this.include() });
    if (!c || (c.ownerId !== user.id && c.participantId !== user.id)) throw new AppException(ErrorCode.CONVERSATION_NOT_FOUND, HttpStatus.NOT_FOUND);
    return c;
  }

  private include() {
    return {
      listing: { include: { media: { orderBy: { sortOrder: 'asc' as const }, take: 1 } } },
      owner: true,
      participant: true,
    };
  }

  private async assertNotBlocked(a: string, b: string): Promise<void> {
    const block = await this.prisma.userBlock.findFirst({ where: { OR: [{ blockerId: a, blockedId: b }, { blockerId: b, blockedId: a }] } });
    if (block) throw AppException.forbidden(ErrorCode.USER_BLOCKED);
  }

  private assertNoSecrets(text: string): void {
    if (looksLikeSecret(text)) {
      throw AppException.badRequest(ErrorCode.VALIDATION_FAILED, 'Do not share card numbers, PINs or codes', { body: 'validation:sensitiveData' });
    }
  }

  private toSummary(c: FullConversation, viewerId: string, last: DbMessage | null, unreadCount: number): ConversationSummary {
    const isOwner = c.ownerId === viewerId;
    const counterpart = isOwner ? c.participant : c.owner;
    const counterpartShared = isOwner ? c.participantSharedPhone : c.ownerSharedPhone;
    const reveal = counterpartShared && c.status === ConversationStatus.ACTIVE;
    const participant: ConversationParticipant = {
      ...toPublicUser(counterpart),
      phoneNumber: reveal ? counterpart.phoneNumber : null,
      telegramUsername: reveal ? counterpart.username : null,
    };
    const cover = c.listing.media[0];
    return {
      id: c.id,
      listing: { id: c.listing.id, title: c.listing.title, type: c.listing.listingType, coverImage: cover ? toMediaItem(cover, this.signer) : null },
      status: c.status,
      isListingOwner: isOwner,
      counterpart: participant,
      lastMessage: last ? { body: last.body, createdAt: last.createdAt.toISOString(), isMine: last.senderId === viewerId } : null,
      unreadCount,
      updatedAt: (c.lastMessageAt ?? c.updatedAt).toISOString(),
    };
  }

  private toMessage(m: DbMessage, viewerId: string): ConversationMessage {
    return { id: m.id, body: m.body, isMine: m.senderId === viewerId, isSystem: m.senderId === null, createdAt: m.createdAt.toISOString() };
  }
}
