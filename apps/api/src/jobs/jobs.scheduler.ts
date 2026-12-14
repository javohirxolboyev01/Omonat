import { Injectable, Logger } from '@nestjs/common';
import { Cron } from '@nestjs/schedule';
import { CleanupService } from './cleanup/cleanup.service';
import { ListingExpirationService } from './listing-expiration/listing-expiration.service';
import { NotificationSweepService } from './notifications/notification-sweep.service';

const TZ = 'Asia/Tashkent';

/** Periodic jobs. Each job skips a tick if its previous run is still going. */
@Injectable()
export class JobsScheduler {
  private readonly logger = new Logger(JobsScheduler.name);
  private readonly running = new Set<string>();

  constructor(
    private readonly expiration: ListingExpirationService,
    private readonly cleanup: CleanupService,
    private readonly sweep: NotificationSweepService,
  ) {}

  @Cron('7 * * * *', { name: 'listing-expiration', timeZone: TZ })
  expireListings() {
    return this.once('listing-expiration', async () => ({
      warned: await this.expiration.warnExpiring(),
      expired: await this.expiration.expireDue(),
    }));
  }

  @Cron('30 3 * * *', { name: 'cleanup', timeZone: TZ })
  nightlyCleanup() {
    return this.once('cleanup', () => this.cleanup.run());
  }

  @Cron('* * * * *', { name: 'notification-sweep', timeZone: TZ })
  sweepNotifications() {
    return this.once('notification-sweep', () => this.sweep.run(), false);
  }

  private async once(name: string, job: () => Promise<unknown>, logResult = true): Promise<void> {
    if (this.running.has(name)) return;
    this.running.add(name);
    try {
      const result = await job();
      if (logResult) this.logger.log({ job: name, result }, 'Job finished');
    } catch (e) {
      this.logger.error(`Job ${name} failed: ${(e as Error).message}`);
    } finally {
      this.running.delete(name);
    }
  }
}
