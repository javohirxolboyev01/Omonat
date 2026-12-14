import { Inject, Injectable, Logger } from '@nestjs/common';
import { DAY_MS } from '../../common/utils/dates';
import { PrismaService } from '../../database/prisma/prisma.service';
import { MEDIA_STORAGE, type MediaStorage } from '../../infrastructure/media-storage/media-storage.interface';
import { PaymentsService } from '../../modules/payments/payments.service';

/** Data-retention housekeeping. See docs/security.md → "Data retention". */
@Injectable()
export class CleanupService {
  private readonly logger = new Logger(CleanupService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly payments: PaymentsService,
    @Inject(MEDIA_STORAGE) private readonly storage: MediaStorage,
  ) {}

  async run(now = new Date()) {
    const expiredPayments = await this.payments.expireStale();

    // Uploads never attached to a listing nor used as a payment receipt, older than 24h.
    const orphans = await this.prisma.media.findMany({
      where: { listingId: null, createdAt: { lt: new Date(now.getTime() - DAY_MS) }, receiptFor: { none: {} } },
      take: 200,
    });
    for (const m of orphans) {
      await this.storage.remove({ location: { chatId: m.telegramChatId, messageId: m.telegramMessageId } });
      await this.prisma.media.delete({ where: { id: m.id } }).catch(() => undefined);
    }

    const tokens = await this.prisma.refreshToken.deleteMany({
      where: { OR: [{ expiresAt: { lt: now } }, { revokedAt: { lt: new Date(now.getTime() - 7 * DAY_MS) } }] },
    });
    // Read in-app notifications are kept 180 days.
    const notifications = await this.prisma.notification.deleteMany({
      where: { isRead: true, createdAt: { lt: new Date(now.getTime() - 180 * DAY_MS) } },
    });
    const result = { expiredPayments, orphanMedia: orphans.length, refreshTokens: tokens.count, notifications: notifications.count };
    this.logger.log(`Cleanup: ${JSON.stringify(result)}`);
    return result;
  }
}
