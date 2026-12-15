import { Injectable, Logger } from '@nestjs/common';
import { Prisma, type NotificationType } from '@prisma/client';
import type { NotificationItem, Paginated, UnreadCount } from '@omonat/shared-types';
import { paginated, toSkipTake, type PageParams } from '../../common/utils/pagination';
import { toLanguage } from '../../database/prisma/mappers';
import { PrismaService } from '../../database/prisma/prisma.service';
import { BackgroundTasks } from '../../infrastructure/background/background-tasks.service';
import { NOTIFICATION_TASK } from './notification-delivery.service';
import { renderNotification, type TemplateParams } from './notification-templates';

export interface NotifyInput {
  userId: string;
  type: NotificationType;
  params: TemplateParams;
  /** Navigation data for the Mini App (listingId, conversationId, ...). */
  payload?: Record<string, string>;
  /** Identical events with the same key are delivered once. */
  dedupeKey?: string;
}

@Injectable()
export class NotificationsService {
  private readonly logger = new Logger(NotificationsService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly tasks: BackgroundTasks,
  ) {}

  /**
   * Stores an in-app notification (in the user's language) and schedules Telegram delivery.
   * Never throws: notifications must not break business flows.
   */
  async notify(input: NotifyInput): Promise<void> {
    try {
      const user = await this.prisma.user.findUnique({ where: { id: input.userId }, select: { language: true } });
      if (!user) return;
      const { title, message } = renderNotification(input.type, toLanguage(user.language), input.params);
      const notification = await this.prisma.notification.create({
        data: {
          userId: input.userId,
          type: input.type,
          title,
          message,
          payload: input.payload ?? undefined,
          dedupeKey: input.dedupeKey,
        },
        select: { id: true },
      });
      // Stored as PENDING first: if the process stops before delivery, the sweep job sends it later.
      this.tasks.enqueue(NOTIFICATION_TASK, notification.id, { key: notification.id });
    } catch (e) {
      if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === 'P2002') return; // duplicate event
      this.logger.error(`Failed to create notification ${input.type} for ${input.userId}: ${(e as Error).message}`);
    }
  }

  async list(userId: string, page: PageParams): Promise<Paginated<NotificationItem>> {
    const where = { userId };
    const [rows, total] = await Promise.all([
      this.prisma.notification.findMany({ where, orderBy: { createdAt: 'desc' }, ...toSkipTake(page) }),
      this.prisma.notification.count({ where }),
    ]);
    return paginated(
      rows.map((n) => ({
        id: n.id,
        type: n.type,
        title: n.title,
        message: n.message,
        payload: (n.payload as Record<string, unknown> | null) ?? null,
        isRead: n.isRead,
        createdAt: n.createdAt.toISOString(),
      })),
      total,
      page,
    );
  }

  async unreadCount(userId: string): Promise<UnreadCount> {
    return { count: await this.prisma.notification.count({ where: { userId, isRead: false } }) };
  }

  async markRead(userId: string, id: string): Promise<void> {
    await this.prisma.notification.updateMany({ where: { id, userId }, data: { isRead: true } });
  }

  async markAllRead(userId: string): Promise<void> {
    await this.prisma.notification.updateMany({ where: { userId, isRead: false }, data: { isRead: true } });
  }
}
