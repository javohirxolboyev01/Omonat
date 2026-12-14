import { Injectable } from '@nestjs/common';
import { ErrorCode, languageFromTelegram, pickLocalized, PUBLIC_LISTING_STATUSES, UserStatus, type Language } from '@topdim/constants';
import { AppException } from '../../common/exceptions/app.exception';
import { AppConfig } from '../../config/app-config.service';
import { asLocalized, toDbLanguage, toLanguage } from '../../database/prisma/mappers';
import { PrismaService } from '../../database/prisma/prisma.service';
import { UserSessionService } from '../auth/user-session.service';
import type { BotContactInput, BotStatusInput, BotSyncInput } from './internal.schemas';

/** Operations the bot process performs on behalf of Telegram updates it has received. */
@Injectable()
export class InternalService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly config: AppConfig,
    private readonly sessions: UserSessionService,
  ) {}

  async syncUser({ telegramUser: tg }: BotSyncInput) {
    const telegramId = BigInt(tg.id);
    const existing = await this.prisma.user.findUnique({ where: { telegramId }, select: { id: true, status: true } });
    const profile = {
      firstName: tg.first_name.slice(0, 128),
      lastName: tg.last_name?.slice(0, 128) ?? null,
      username: tg.username?.slice(0, 64) ?? null,
    };
    const user = await this.prisma.user.upsert({
      where: { telegramId },
      create: {
        telegramId,
        ...profile,
        language: toDbLanguage(languageFromTelegram(tg.language_code, this.config.get('DEFAULT_LANGUAGE'))),
        lastActiveAt: new Date(),
      },
      update: {
        ...profile,
        botBlockedAt: null,
        lastActiveAt: new Date(),
        // A user who deleted their account and comes back starts fresh.
        ...(existing?.status === UserStatus.DELETED ? { status: UserStatus.ACTIVE } : {}),
      },
    });
    if (existing?.status === UserStatus.DELETED) await this.sessions.invalidate(user.id);
    return { userId: user.id, language: toLanguage(user.language), status: user.status, isNew: !existing };
  }

  /** The bot verified that the contact belongs to the sender (contact.user_id === from.id). */
  async saveContact(input: BotContactInput) {
    const digits = input.phoneNumber.replace(/[^\d]/g, '');
    if (digits.length < 9 || digits.length > 15) throw AppException.badRequest(ErrorCode.VALIDATION_FAILED, 'Invalid phone number');
    const { count } = await this.prisma.user.updateMany({
      where: { telegramId: BigInt(input.telegramId) },
      data: { phoneNumber: `+${digits}`, isVerified: true },
    });
    if (count !== 1) throw AppException.notFound();
    return { ok: true };
  }

  async setBotStatus(input: BotStatusInput) {
    await this.prisma.user.updateMany({
      where: { telegramId: BigInt(input.telegramId) },
      data: { botBlockedAt: input.blocked ? new Date() : null },
    });
    return { ok: true };
  }

  async listingPreview(id: string, lang: Language) {
    const listing = await this.prisma.listing.findUnique({ where: { id }, include: { region: true } });
    if (!listing || !(PUBLIC_LISTING_STATUSES as readonly string[]).includes(listing.status)) {
      throw AppException.notFound(ErrorCode.LISTING_NOT_FOUND);
    }
    return {
      id: listing.id,
      title: listing.title,
      type: listing.listingType,
      status: listing.status,
      regionName: pickLocalized(asLocalized(listing.region.name), lang),
    };
  }
}
