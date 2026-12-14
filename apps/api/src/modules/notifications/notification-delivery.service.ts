import { Injectable, Logger, type OnModuleInit } from '@nestjs/common';
import { NotificationStatus, type DeepLink } from '@topdim/constants';
import { PrismaService } from '../../database/prisma/prisma.service';
import { TelegramApiError } from '../../infrastructure/telegram/telegram-bot-api.client';
import { escapeHtml, TelegramService } from '../../infrastructure/telegram/telegram.service';
import { toLanguage } from '../../database/prisma/mappers';
import { BackgroundTasks } from '../../infrastructure/background/background-tasks.service';
import { renderNotification } from './notification-templates';

export const NOTIFICATION_TASK = 'notification';
/** Delivery attempts before a notification is marked FAILED. */
export const MAX_DELIVERY_ATTEMPTS = 5;

export type DeliveryOutcome = 'sent' | 'skipped' | 'retry';

/** Delivers one stored notification through the Telegram bot, with retries on transient errors. */
@Injectable()
export class NotificationDeliveryService implements OnModuleInit {
  private readonly logger = new Logger(NotificationDeliveryService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly telegram: TelegramService,
    private readonly tasks: BackgroundTasks,
  ) {}

  onModuleInit(): void {
    this.tasks.register<string>(
      NOTIFICATION_TASK,
      async (notificationId) => {
        if ((await this.deliver(notificationId)) === 'retry') throw new Error(`Transient delivery failure for ${notificationId}`);
      },
      {
        attempts: MAX_DELIVERY_ATTEMPTS,
        backoffMs: 5000,
        onGiveUp: async (notificationId) => {
          this.logger.error(`Notification ${String(notificationId)} failed permanently`);
          await this.markFailed(String(notificationId));
        },
      },
    );
  }

  async deliver(notificationId: string): Promise<DeliveryOutcome> {
    const n = await this.prisma.notification.findUnique({
      where: { id: notificationId },
      include: { user: { select: { telegramId: true, notificationsEnabled: true, botBlockedAt: true, status: true, language: true } } },
    });
    if (!n) return 'skipped';
    // Already delivered (job retried after a crash between send and DB update): do not send twice.
    if (n.deliveryStatus === NotificationStatus.SENT || n.deliveryStatus === NotificationStatus.SKIPPED) return 'skipped';

    const user = n.user;
    if (!user.notificationsEnabled || user.botBlockedAt || user.status !== 'ACTIVE') {
      await this.prisma.notification.update({ where: { id: n.id }, data: { deliveryStatus: NotificationStatus.SKIPPED } });
      return 'skipped';
    }

    const payload = (n.payload ?? {}) as Record<string, string>;
    const link: DeepLink = payload.conversationId
      ? { kind: 'conversation', conversationId: payload.conversationId }
      : payload.listingId
        ? { kind: 'listing', listingId: payload.listingId }
        : { kind: 'home' };
    const button = renderNotification(n.type, toLanguage(user.language), {}).button;
    const html = `<b>${escapeHtml(n.title)}</b>\n\n${escapeHtml(n.message)}`;

    await this.prisma.notification.update({ where: { id: n.id }, data: { deliveryAttempts: { increment: 1 } } });
    try {
      const msg = await this.telegram.sendMessage(user.telegramId, html, [[this.telegram.miniAppButton(button, link)]]);
      await this.prisma.notification.update({
        where: { id: n.id },
        data: { deliveryStatus: NotificationStatus.SENT, sentAt: new Date(), telegramMessageId: msg.message_id, deliveryError: null },
      });
      return 'sent';
    } catch (e) {
      const error = e instanceof TelegramApiError ? e : null;
      if (error?.isRecipientUnavailable) {
        await this.prisma.$transaction([
          this.prisma.user.update({ where: { id: n.userId }, data: { botBlockedAt: new Date() } }),
          this.prisma.notification.update({
            where: { id: n.id },
            data: { deliveryStatus: NotificationStatus.SKIPPED, deliveryError: error.description.slice(0, 500) },
          }),
        ]);
        return 'skipped';
      }
      await this.prisma.notification.update({
        where: { id: n.id },
        data: { deliveryError: (e as Error).message.slice(0, 500) },
      });
      if (error && !error.isRetryable) {
        await this.markFailed(n.id);
        return 'skipped';
      }
      return 'retry';
    }
  }

  async markFailed(notificationId: string): Promise<void> {
    await this.prisma.notification.update({ where: { id: notificationId }, data: { deliveryStatus: NotificationStatus.FAILED } });
  }
}
