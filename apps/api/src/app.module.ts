import { type DynamicModule, Module, type Type } from '@nestjs/common';
import { APP_FILTER, APP_GUARD, APP_INTERCEPTOR } from '@nestjs/core';
import { ThrottlerModule } from '@nestjs/throttler';
import { AllExceptionsFilter } from './common/filters/all-exceptions.filter';
import { AuthGuard } from './common/guards/auth.guard';
import { RolesGuard } from './common/guards/roles.guard';
import { AppThrottlerGuard } from './common/guards/throttler.guard';
import { ResponseEnvelopeInterceptor } from './common/interceptors/response-envelope.interceptor';
import { AppConfigModule } from './config/config.module';
import { PrismaModule } from './database/prisma/prisma.module';
import { HealthModule } from './health/health.module';
import { CacheModule } from './infrastructure/cache/cache.module';
import { LoggingModule } from './infrastructure/logging/logging.module';
import { BackgroundModule } from './infrastructure/background/background.module';
import { TelegramModule } from './infrastructure/telegram/telegram.module';
import { JobsModule } from './jobs/jobs.module';
import { AdminModule } from './modules/admin/admin.module';
import { AuditModule } from './modules/audit/audit.module';
import { AuthModule } from './modules/auth/auth.module';
import { CategoriesModule } from './modules/categories/categories.module';
import { ClaimsModule } from './modules/claims/claims.module';
import { ConversationsModule } from './modules/conversations/conversations.module';
import { FavoritesModule } from './modules/favorites/favorites.module';
import { InternalModule } from './modules/internal/internal.module';
import { ListingsModule } from './modules/listings/listings.module';
import { LocationsModule } from './modules/locations/locations.module';
import { MatchingModule } from './modules/matching/matching.module';
import { MediaModule } from './modules/media/media.module';
import { NotificationsModule } from './modules/notifications/notifications.module';
import { PaymentsModule } from './modules/payments/payments.module';
import { PoliciesModule } from './modules/policies/policies.module';
import { ReportsModule } from './modules/reports/reports.module';
import { RewardsModule } from './modules/rewards/rewards.module';
import { SearchModule } from './modules/search/search.module';
import { SettingsModule } from './modules/settings/settings.module';
import { UsersModule } from './modules/users/users.module';

/**
 * Scheduled jobs run only when WORKERS_ENABLED=true. Read from process.env because module
 * composition happens before ConfigModule validates; the value is validated again by the schema.
 */
const workersEnabled = ['true', '1'].includes(process.env.WORKERS_ENABLED ?? '');
const optional: Array<Type | DynamicModule> = workersEnabled ? [JobsModule] : [];

@Module({
  imports: [
    // Infrastructure (global)
    AppConfigModule,
    LoggingModule,
    PrismaModule,
    CacheModule,
    BackgroundModule,
    TelegramModule,
    // Rate-limit counters are kept in memory (single API process).
    ThrottlerModule.forRoot({ throttlers: [{ name: 'default', ttl: 60_000, limit: 120 }] }),

    // Cross-cutting domain services (global)
    SettingsModule,
    AuditModule,
    AuthModule,
    NotificationsModule,

    // Feature modules
    UsersModule,
    CategoriesModule,
    LocationsModule,
    MediaModule,
    ListingsModule,
    SearchModule,
    MatchingModule,
    PaymentsModule,
    ClaimsModule,
    ConversationsModule,
    FavoritesModule,
    ReportsModule,
    PoliciesModule,
    RewardsModule,
    InternalModule,
    AdminModule,
    HealthModule,

    ...optional,
  ],
  providers: [
    // Order matters: authenticate first (sets req.user), then rate-limit per user, then check roles.
    { provide: APP_GUARD, useClass: AuthGuard },
    { provide: APP_GUARD, useClass: AppThrottlerGuard },
    { provide: APP_GUARD, useClass: RolesGuard },
    { provide: APP_INTERCEPTOR, useClass: ResponseEnvelopeInterceptor },
    { provide: APP_FILTER, useClass: AllExceptionsFilter },
  ],
})
export class AppModule {}
