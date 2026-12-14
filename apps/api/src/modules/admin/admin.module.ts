import { Module } from '@nestjs/common';
import { AnalyticsModule } from '../analytics/analytics.module';
import { ListingsModule } from '../listings/listings.module';
import { ModerationModule } from '../moderation/moderation.module';
import { PaymentsModule } from '../payments/payments.module';
import { PoliciesModule } from '../policies/policies.module';
import { AdminCatalogService } from './admin-catalog.service';
import { AdminController } from './admin.controller';
import { AdminRecordsService } from './admin-records.service';
import { AdminUsersService } from './admin-users.service';

@Module({
  imports: [AnalyticsModule, ListingsModule, ModerationModule, PaymentsModule, PoliciesModule],
  controllers: [AdminController],
  providers: [AdminUsersService, AdminRecordsService, AdminCatalogService],
})
export class AdminModule {}
