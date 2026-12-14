import { Injectable } from '@nestjs/common';
import { NotificationStatus } from '@topdim/constants';
import { DAY_MS } from '../../common/utils/dates';
import { PrismaService } from '../../database/prisma/prisma.service';
import { BackgroundTasks } from '../../infrastructure/background/background-tasks.service';
import { MAX_DELIVERY_ATTEMPTS, NOTIFICATION_TASK } from '../../modules/notifications/notification-delivery.service';

/**
 * Safety net for notification delivery: picks up notifications still PENDING after a restart or a
 * crash and hands them back to the task runner. Gives up on ones that exhausted their attempts.
 */
@Injectable()
export class NotificationSweepService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly tasks: BackgroundTasks,
  ) {}

  async run(now = new Date()): Promise<{ requeued: number; failed: number }> {
    const { count: failed } = await this.prisma.notification.updateMany({
      where: { deliveryStatus: NotificationStatus.PENDING, deliveryAttempts: { gte: MAX_DELIVERY_ATTEMPTS } },
      data: { deliveryStatus: NotificationStatus.FAILED },
    });
    const stale = await this.prisma.notification.findMany({
      where: {
        deliveryStatus: NotificationStatus.PENDING,
        deliveryAttempts: { lt: MAX_DELIVERY_ATTEMPTS },
        // Older than 2 minutes (fresh ones are still being handled in-process), newer than 2 days.
        createdAt: { lt: new Date(now.getTime() - 2 * 60_000), gt: new Date(now.getTime() - 2 * DAY_MS) },
      },
      select: { id: true },
      orderBy: { createdAt: 'asc' },
      take: 200,
    });
    for (const n of stale) this.tasks.enqueue(NOTIFICATION_TASK, n.id, { key: n.id });
    return { requeued: stale.length, failed };
  }
}
