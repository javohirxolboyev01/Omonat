import { Module } from '@nestjs/common';
import { ScheduleModule } from '@nestjs/schedule';
import { ListingsModule } from '../modules/listings/listings.module';
import { PaymentsModule } from '../modules/payments/payments.module';
import { CleanupService } from './cleanup/cleanup.service';
import { JobsScheduler } from './jobs.scheduler';
import { ListingExpirationService } from './listing-expiration/listing-expiration.service';
import { NotificationSweepService } from './notifications/notification-sweep.service';

/**
 * Scheduled jobs (listing expiration, nightly cleanup, notification sweep). Enabled with
 * WORKERS_ENABLED=true; if you ever run several API processes, enable it in exactly one.
 */
@Module({
  imports: [ScheduleModule.forRoot(), ListingsModule, PaymentsModule],
  providers: [ListingExpirationService, CleanupService, NotificationSweepService, JobsScheduler],
})
export class JobsModule {}
