import { Controller, Get, HttpCode, HttpStatus, Param, Patch, Post, Put, Req } from '@nestjs/common';
import { UserRole, type Language } from '@topdim/constants';
import {
  adminListingsQuerySchema,
  adminPaymentsQuerySchema,
  adminReportsQuerySchema,
  adminUpdateUserSchema,
  adminUsersQuerySchema,
  auditLogQuerySchema,
  moderationDecisionSchema,
  policyApprovalSchema,
  rejectPaymentSchema,
  resolveReportSchema,
  updateSettingSchema,
  upsertCategorySchema,
  upsertPolicySchema,
  upsertRegionSchema,
  type AdminListingsQuery,
  type AdminUpdateUserInput,
  type AdminUsersQuery,
  type ModerationDecisionInput,
  type PolicyApprovalInput,
  type RejectPaymentInput,
  type ResolveReportInput,
  type UpsertCategoryInput,
  type UpsertPolicyInput,
  type UpsertRegionInput,
} from '@topdim/validation';
import type { Request } from 'express';
import { CurrentUser, MinRole } from '../../common/decorators/auth.decorators';
import { Lang } from '../../common/decorators/lang.decorator';
import { ZodBody, ZodQuery } from '../../common/decorators/zod.decorators';
import { UuidPipe } from '../../common/pipes/parse-uuid.pipe';
import type { AuthenticatedUser } from '../../common/types/request-context';
import { AnalyticsService } from '../analytics/analytics.service';
import { ModerationService } from '../moderation/moderation.service';
import { PaymentConfirmationService } from '../payments/payment-confirmation.service';
import { PoliciesService } from '../policies/policies.service';
import { SettingsService } from '../settings/settings.service';
import { AdminCatalogService } from './admin-catalog.service';
import { AdminRecordsService } from './admin-records.service';
import { AdminUsersService } from './admin-users.service';

/**
 * Administration. Every route requires at least MODERATOR (class-level @MinRole); sensitive routes
 * raise the bar to ADMIN. All mutations are written to the audit log.
 */
@MinRole(UserRole.MODERATOR)
@Controller('admin')
export class AdminController {
  constructor(
    private readonly analytics: AnalyticsService,
    private readonly users: AdminUsersService,
    private readonly records: AdminRecordsService,
    private readonly catalog: AdminCatalogService,
    private readonly moderation: ModerationService,
    private readonly payments: PaymentConfirmationService,
    private readonly policies: PoliciesService,
    private readonly settings: SettingsService,
  ) {}

  // ---- dashboard
  @Get('dashboard')
  dashboard() {
    return this.analytics.dashboard();
  }

  @Get('analytics')
  @MinRole(UserRole.ADMIN)
  analyticsReport(@Lang() lang: Language) {
    return this.analytics.analytics(lang);
  }

  // ---- users
  @Get('users')
  listUsers(@ZodQuery(adminUsersQuerySchema) query: AdminUsersQuery) {
    return this.users.list(query);
  }

  @Patch('users/:id')
  updateUser(@CurrentUser() actor: AuthenticatedUser, @Param('id', UuidPipe) id: string, @ZodBody(adminUpdateUserSchema) body: AdminUpdateUserInput, @Req() req: Request) {
    return this.users.update(actor, id, body, req.ip ?? null);
  }

  // ---- listings & moderation
  @Get('listings')
  listListings(@ZodQuery(adminListingsQuerySchema) query: AdminListingsQuery, @Lang() lang: Language) {
    return this.records.listings(query, lang);
  }

  @Get('listings/:id')
  listing(@Param('id', UuidPipe) id: string, @Lang() lang: Language) {
    return this.records.listing(id, lang);
  }

  @Patch('listings/:id/moderation')
  async moderate(
    @CurrentUser() actor: AuthenticatedUser,
    @Param('id', UuidPipe) id: string,
    @ZodBody(moderationDecisionSchema) body: ModerationDecisionInput,
    @Req() req: Request,
    @Lang() lang: Language,
  ) {
    await this.moderation.decide(id, body, actor.id, req.ip ?? null);
    return this.records.listing(id, lang);
  }

  // ---- reports
  @Get('reports')
  listReports(@ZodQuery(adminReportsQuerySchema) query: Parameters<AdminRecordsService['reports']>[0]) {
    return this.records.reports(query);
  }

  @Patch('reports/:id')
  resolveReport(@CurrentUser() actor: AuthenticatedUser, @Param('id', UuidPipe) id: string, @ZodBody(resolveReportSchema) body: ResolveReportInput, @Req() req: Request) {
    return this.records.resolveReport(id, body, actor.id, req.ip ?? null);
  }

  // ---- payments (money: ADMIN only)
  @Get('payments')
  @MinRole(UserRole.ADMIN)
  listPayments(@ZodQuery(adminPaymentsQuerySchema) query: Parameters<AdminRecordsService['payments']>[0]) {
    return this.records.payments(query);
  }

  /** Confirm that the card transfer arrived → listing goes to moderation/publication. */
  @Post('payments/:id/confirm')
  @HttpCode(HttpStatus.OK)
  @MinRole(UserRole.ADMIN)
  async confirmPayment(@CurrentUser() actor: AuthenticatedUser, @Param('id', UuidPipe) id: string, @Req() req: Request) {
    await this.payments.confirmByAdmin(id, actor.id, req.ip ?? null);
    return this.records.payment(id);
  }

  @Post('payments/:id/reject')
  @HttpCode(HttpStatus.OK)
  @MinRole(UserRole.ADMIN)
  async rejectPayment(@CurrentUser() actor: AuthenticatedUser, @Param('id', UuidPipe) id: string, @ZodBody(rejectPaymentSchema) body: RejectPaymentInput, @Req() req: Request) {
    await this.payments.rejectByAdmin(id, actor.id, body.reason, req.ip ?? null);
    return this.records.payment(id);
  }

  // ---- audit
  @Get('audit-logs')
  @MinRole(UserRole.ADMIN)
  auditLogs(@ZodQuery(auditLogQuerySchema) query: Parameters<AdminRecordsService['auditLogs']>[0]) {
    return this.records.auditLogs(query);
  }

  // ---- catalog
  @Get('categories')
  @MinRole(UserRole.ADMIN)
  categories(@Lang() lang: Language) {
    return this.catalog.listCategories(lang);
  }

  @Post('categories')
  @MinRole(UserRole.ADMIN)
  createCategory(@CurrentUser() actor: AuthenticatedUser, @ZodBody(upsertCategorySchema) body: UpsertCategoryInput, @Lang() lang: Language) {
    return this.catalog.upsertCategory(null, body, actor.id, lang);
  }

  @Put('categories/:id')
  @MinRole(UserRole.ADMIN)
  updateCategory(@CurrentUser() actor: AuthenticatedUser, @Param('id', UuidPipe) id: string, @ZodBody(upsertCategorySchema) body: UpsertCategoryInput, @Lang() lang: Language) {
    return this.catalog.upsertCategory(id, body, actor.id, lang);
  }

  @Get('regions')
  @MinRole(UserRole.ADMIN)
  regions(@Lang() lang: Language) {
    return this.catalog.listRegions(lang);
  }

  @Post('regions')
  @MinRole(UserRole.ADMIN)
  createRegion(@CurrentUser() actor: AuthenticatedUser, @ZodBody(upsertRegionSchema) body: UpsertRegionInput, @Lang() lang: Language) {
    return this.catalog.upsertRegion(null, body, actor.id, lang);
  }

  @Put('regions/:id')
  @MinRole(UserRole.ADMIN)
  updateRegion(@CurrentUser() actor: AuthenticatedUser, @Param('id', UuidPipe) id: string, @ZodBody(upsertRegionSchema) body: UpsertRegionInput, @Lang() lang: Language) {
    return this.catalog.upsertRegion(id, body, actor.id, lang);
  }

  // ---- policies
  @Get('policies')
  @MinRole(UserRole.ADMIN)
  listPolicies(@Lang() lang: Language) {
    return this.policies.listAdmin(lang);
  }

  @Post('policies')
  @MinRole(UserRole.ADMIN)
  createPolicy(@CurrentUser() actor: AuthenticatedUser, @ZodBody(upsertPolicySchema) body: UpsertPolicyInput, @Lang() lang: Language) {
    return this.policies.createVersion(body, actor.id, lang);
  }

  @Patch('policies/:id/approval')
  @MinRole(UserRole.ADMIN)
  setPolicyApproval(@CurrentUser() actor: AuthenticatedUser, @Param('id', UuidPipe) id: string, @ZodBody(policyApprovalSchema) body: PolicyApprovalInput, @Lang() lang: Language) {
    return this.policies.setApproval(id, body, actor.id, lang);
  }

  // ---- settings
  @Get('settings')
  @MinRole(UserRole.ADMIN)
  listSettings() {
    return this.settings.listForAdmin();
  }

  @Put('settings/:key')
  @MinRole(UserRole.SUPER_ADMIN)
  updateSetting(@CurrentUser() actor: AuthenticatedUser, @Param('key') key: string, @ZodBody(updateSettingSchema) body: { value?: unknown }, @Req() req: Request) {
    return this.settings.update(key.slice(0, 64), body?.value, actor.id, req.ip ?? null);
  }
}
