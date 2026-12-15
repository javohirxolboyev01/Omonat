import { z } from 'zod';
import {
  ClaimStatus,
  LANGUAGES,
  LIMITS,
  ListingStatus,
  ListingType,
  MEDIA_DEFAULTS,
  ModerationAction,
  PaymentProvider,
  PaymentStatus,
  PolicyApprovalStatus,
  RegionType,
  ReportReason,
  ReportStatus,
  UserRole,
  UserStatus,
} from '@omonat/constants';

/**
 * Shared request schemas. Used by:
 *  - the Mini App (React Hook Form resolvers), for instant feedback;
 *  - the API (ZodValidationPipe), which is the authority.
 * Error messages are i18n keys (namespace "validation"), never user-facing text.
 */

const trimmed = (min: number, max: number) =>
  z
    .string()
    .trim()
    .min(min, { message: 'validation:tooShort' })
    .max(max, { message: 'validation:tooLong' });

export const uuidSchema = z.uuid({ message: 'validation:invalidId' });

/** Calendar date in YYYY-MM-DD form (the day something was lost/found). */
export const isoDateSchema = z.iso.date({ message: 'validation:invalidDate' });

const positiveInt = z.coerce.number().int().positive();

export const paginationSchema = z.object({
  page: positiveInt.default(1),
  pageSize: z.coerce.number().int().min(1).max(LIMITS.PAGE_SIZE_MAX).default(LIMITS.PAGE_SIZE_DEFAULT),
});
export type PaginationQuery = z.infer<typeof paginationSchema>;

const booleanQuery = z
  .union([z.boolean(), z.enum(['true', 'false', '1', '0'])])
  .transform((v) => v === true || v === 'true' || v === '1');

// ---------------------------------------------------------------- Auth

export const telegramAuthSchema = z.object({
  initData: z.string().min(1).max(8192),
});
export type TelegramAuthInput = z.infer<typeof telegramAuthSchema>;

export const refreshTokenSchema = z.object({
  refreshToken: z.string().min(32).max(256),
});
export type RefreshTokenInput = z.infer<typeof refreshTokenSchema>;

// ---------------------------------------------------------------- Users

export const updateMeSchema = z
  .object({
    language: z.enum(LANGUAGES).optional(),
    notificationsEnabled: z.boolean().optional(),
  })
  .refine((v) => Object.keys(v).length > 0, { message: 'validation:emptyUpdate' });
export type UpdateMeInput = z.infer<typeof updateMeSchema>;

// ---------------------------------------------------------------- Listings

const coordinates = {
  latitude: z.number().min(-90).max(90).nullish(),
  longitude: z.number().min(-180).max(180).nullish(),
};

/** Uzbek mobile number in full international form: "+998" and 9 digits, e.g. "+998901234567". */
export const uzPhoneSchema = z
  .string({ error: 'validation:phoneUz' })
  .trim()
  .regex(/^\+998\d{9}$/, { message: 'validation:phoneUz' });

const listingContentShape = {
  title: trimmed(LIMITS.TITLE_MIN, LIMITS.TITLE_MAX),
  description: trimmed(LIMITS.DESCRIPTION_MIN, LIMITS.DESCRIPTION_MAX),
  categoryId: uuidSchema,
  regionId: uuidSchema,
  districtId: uuidSchema.nullish(),
  addressDescription: z.string().trim().max(LIMITS.ADDRESS_MAX).nullish(),
  ...coordinates,
  eventDate: isoDateSchema,
  /** Shown publicly on the listing so people can call the author. */
  contactPhone: uzPhoneSchema,
  /**
   * Identifying details that are NEVER shown publicly (e.g. serial number, wallpaper, contents).
   * Visible only to the author; used when reviewing ownership claims.
   */
  privateDetails: z.string().trim().max(LIMITS.PRIVATE_DETAILS_MAX).nullish(),
  mediaIds: z.array(uuidSchema).max(MEDIA_DEFAULTS.MAX_IMAGES_PER_LISTING).default([]),
  rewardEnabled: z.boolean().default(false),
  /** Whole UZS. Optional even when a reward is enabled ("reward negotiable"). */
  rewardAmount: z.number().int().positive().max(LIMITS.REWARD_MAX_UZS).nullish(),
};

function rewardRules(
  v: { type?: ListingType; rewardEnabled?: boolean; rewardAmount?: number | null },
  ctx: z.RefinementCtx,
) {
  if (v.type === ListingType.FOUND && v.rewardEnabled) {
    ctx.addIssue({ code: 'custom', path: ['rewardEnabled'], message: 'validation:rewardOnlyForLost' });
  }
  if (!v.rewardEnabled && v.rewardAmount != null) {
    ctx.addIssue({ code: 'custom', path: ['rewardAmount'], message: 'validation:rewardAmountWithoutReward' });
  }
}

function eventDateNotInFuture(v: { eventDate?: string }, ctx: z.RefinementCtx) {
  if (!v.eventDate) return;
  // Allow one day of slack for time zones (Uzbekistan is UTC+5).
  const tomorrow = new Date(Date.now() + 24 * 3600 * 1000).toISOString().slice(0, 10);
  if (v.eventDate > tomorrow) {
    ctx.addIssue({ code: 'custom', path: ['eventDate'], message: 'validation:dateInFuture' });
  }
  const oldest = new Date(Date.now() - LIMITS.EVENT_DATE_MAX_AGE_DAYS * 24 * 3600 * 1000).toISOString().slice(0, 10);
  if (v.eventDate < oldest) {
    ctx.addIssue({ code: 'custom', path: ['eventDate'], message: 'validation:dateTooOld' });
  }
}

function coordinatesTogether(v: { latitude?: number | null; longitude?: number | null }, ctx: z.RefinementCtx) {
  if ((v.latitude == null) !== (v.longitude == null)) {
    ctx.addIssue({ code: 'custom', path: ['latitude'], message: 'validation:coordinatesPair' });
  }
}

export const createListingSchema = z
  .object({ type: z.enum(ListingType), ...listingContentShape })
  .superRefine(rewardRules)
  .superRefine(eventDateNotInFuture)
  .superRefine(coordinatesTogether);
export type CreateListingInput = z.input<typeof createListingSchema>;
export type CreateListingData = z.output<typeof createListingSchema>;

/** Type cannot change after creation. Every field optional; reward rules are re-checked server-side with the stored type. */
export const updateListingSchema = z
  .object({
    title: listingContentShape.title.optional(),
    description: listingContentShape.description.optional(),
    categoryId: uuidSchema.optional(),
    regionId: uuidSchema.optional(),
    districtId: listingContentShape.districtId,
    addressDescription: listingContentShape.addressDescription,
    ...coordinates,
    eventDate: isoDateSchema.optional(),
    privateDetails: listingContentShape.privateDetails,
    contactPhone: uzPhoneSchema.optional(),
    mediaIds: z.array(uuidSchema).max(MEDIA_DEFAULTS.MAX_IMAGES_PER_LISTING).optional(),
    rewardEnabled: z.boolean().optional(),
    rewardAmount: listingContentShape.rewardAmount,
  })
  .superRefine(eventDateNotInFuture)
  .refine((v) => Object.keys(v).length > 0, { message: 'validation:emptyUpdate' });
export type UpdateListingInput = z.input<typeof updateListingSchema>;

export const SEARCH_SORTS = ['newest', 'relevance', 'eventDate'] as const;
export type SearchSort = (typeof SEARCH_SORTS)[number];

export const searchListingsSchema = paginationSchema
  .extend({
    q: z.string().trim().max(LIMITS.SEARCH_QUERY_MAX).optional(),
    type: z.enum(ListingType).optional(),
    categoryId: uuidSchema.optional(),
    regionId: uuidSchema.optional(),
    districtId: uuidSchema.optional(),
    dateFrom: isoDateSchema.optional(),
    dateTo: isoDateSchema.optional(),
    hasReward: booleanQuery.optional(),
    /** Public search only ever returns public statuses; this narrows within them. */
    status: z.enum(['ACTIVE', 'MATCHED', 'RESOLVED']).optional(),
    sort: z.enum(SEARCH_SORTS).optional(),
  })
  .refine((v) => !v.dateFrom || !v.dateTo || v.dateFrom <= v.dateTo, {
    path: ['dateTo'],
    message: 'validation:dateRange',
  });
export type SearchListingsQuery = z.output<typeof searchListingsSchema>;
export type SearchListingsInput = z.input<typeof searchListingsSchema>;

export const suggestionsQuerySchema = z.object({
  q: z.string().trim().min(2).max(LIMITS.SEARCH_QUERY_MAX),
});

export const myListingsQuerySchema = paginationSchema.extend({
  status: z.enum(ListingStatus).optional(),
  type: z.enum(ListingType).optional(),
});
export type MyListingsQuery = z.output<typeof myListingsQuerySchema>;

export const archiveListingSchema = z.object({ reason: z.string().trim().max(300).optional() });

// ---------------------------------------------------------------- Ownership claims

export const createClaimSchema = z.object({
  message: trimmed(10, LIMITS.CLAIM_MESSAGE_MAX),
  /** Answers keyed by the category's verification field keys. */
  answers: z.record(z.string().max(64), z.string().trim().max(LIMITS.CLAIM_ANSWER_MAX)).default({}),
});
export type CreateClaimInput = z.input<typeof createClaimSchema>;

export const decideClaimSchema = z.object({
  decision: z.enum([ClaimStatus.APPROVED, ClaimStatus.REJECTED]),
  note: z.string().trim().max(500).optional(),
});
export type DecideClaimInput = z.infer<typeof decideClaimSchema>;

// ---------------------------------------------------------------- Matches

export const dismissMatchSchema = z.object({ matchId: uuidSchema });

// ---------------------------------------------------------------- Payments

export const createPaymentSchema = z.object({
  listingId: uuidSchema,
  provider: z.enum(PaymentProvider),
  /** Client-generated per payment attempt; repeating the request returns the same payment. */
  idempotencyKey: z.string().min(16).max(64).regex(/^[A-Za-z0-9_-]+$/),
});
export type CreatePaymentInput = z.infer<typeof createPaymentSchema>;

/** The user's proof of a card transfer. An admin still has to confirm the money arrived. */
export const submitPaymentProofSchema = z.object({
  receiptMediaId: uuidSchema,
  payerCardLast4: z.string().regex(/^\d{4}$/, { message: 'validation:cardLast4' }),
  note: z.string().trim().max(300).optional(),
});
export type SubmitPaymentProofInput = z.infer<typeof submitPaymentProofSchema>;

export const rejectPaymentSchema = z.object({ reason: z.string().trim().min(3).max(500) });
export type RejectPaymentInput = z.infer<typeof rejectPaymentSchema>;

// ---------------------------------------------------------------- Conversations

export const createConversationSchema = z.object({
  listingId: uuidSchema,
  message: trimmed(1, LIMITS.MESSAGE_MAX),
});
export type CreateConversationInput = z.infer<typeof createConversationSchema>;

export const sendMessageSchema = z.object({ body: trimmed(1, LIMITS.MESSAGE_MAX) });
export type SendMessageInput = z.infer<typeof sendMessageSchema>;

export const conversationActionSchema = z.object({
  action: z.enum(['ACCEPT', 'DECLINE', 'CLOSE', 'BLOCK']),
});
export type ConversationActionInput = z.infer<typeof conversationActionSchema>;

export const sharePhoneSchema = z.object({ share: z.boolean() });

// ---------------------------------------------------------------- Reports

export const createReportSchema = z
  .object({
    listingId: uuidSchema.optional(),
    reportedUserId: uuidSchema.optional(),
    conversationId: uuidSchema.optional(),
    reason: z.enum(ReportReason),
    description: z.string().trim().max(LIMITS.REPORT_DESCRIPTION_MAX).optional(),
  })
  .refine((v) => v.listingId || v.reportedUserId || v.conversationId, { message: 'validation:reportTarget' });
export type CreateReportInput = z.infer<typeof createReportSchema>;

// ---------------------------------------------------------------- Admin

export const moderationDecisionSchema = z
  .object({
    action: z.enum([ModerationAction.APPROVE, ModerationAction.REJECT, ModerationAction.REQUEST_CHANGES]),
    reason: z.string().trim().max(LIMITS.MODERATION_REASON_MAX).optional(),
  })
  .refine((v) => v.action === 'APPROVE' || (v.reason && v.reason.length >= 3), {
    path: ['reason'],
    message: 'validation:reasonRequired',
  });
export type ModerationDecisionInput = z.infer<typeof moderationDecisionSchema>;

export const adminListingsQuerySchema = paginationSchema.extend({
  status: z.enum(ListingStatus).optional(),
  type: z.enum(ListingType).optional(),
  q: z.string().trim().max(LIMITS.SEARCH_QUERY_MAX).optional(),
  unmoderated: booleanQuery.optional(),
  userId: uuidSchema.optional(),
});
export type AdminListingsQuery = z.output<typeof adminListingsQuerySchema>;

export const adminUsersQuerySchema = paginationSchema.extend({
  q: z.string().trim().max(LIMITS.SEARCH_QUERY_MAX).optional(),
  role: z.enum(UserRole).optional(),
  status: z.enum(UserStatus).optional(),
});
export type AdminUsersQuery = z.output<typeof adminUsersQuerySchema>;

export const adminUpdateUserSchema = z
  .object({
    role: z.enum(UserRole).optional(),
    status: z.enum(UserStatus).optional(),
    reason: z.string().trim().min(3).max(500),
  })
  .refine((v) => v.role || v.status, { message: 'validation:emptyUpdate' });
export type AdminUpdateUserInput = z.infer<typeof adminUpdateUserSchema>;

export const adminReportsQuerySchema = paginationSchema.extend({
  status: z.enum([ReportStatus.OPEN, ReportStatus.RESOLVED, ReportStatus.DISMISSED]).optional(),
});

export const resolveReportSchema = z.object({
  status: z.enum([ReportStatus.RESOLVED, ReportStatus.DISMISSED]),
  resolutionNote: z.string().trim().max(500).optional(),
});
export type ResolveReportInput = z.infer<typeof resolveReportSchema>;

export const adminPaymentsQuerySchema = paginationSchema.extend({
  status: z.enum(PaymentStatus).optional(),
  provider: z.enum(PaymentProvider).optional(),
});

export const auditLogQuerySchema = paginationSchema.extend({
  actorId: uuidSchema.optional(),
  entityType: z.string().max(64).optional(),
  entityId: z.string().max(64).optional(),
  action: z.string().max(64).optional(),
});

export const localizedTextSchema = z.object({
  'uz-Latn': z.string().trim().min(1).max(10000),
  'uz-Cyrl': z.string().trim().max(10000).optional(),
  ru: z.string().trim().max(10000).optional(),
  en: z.string().trim().max(10000).optional(),
});

export const verificationFieldSchema = z.object({
  key: z.string().regex(/^[a-z][a-zA-Z0-9]{1,40}$/),
  label: localizedTextSchema,
});

const slugSchema = z.string().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/).max(80);

export const upsertCategorySchema = z.object({
  name: localizedTextSchema,
  slug: slugSchema,
  parentId: uuidSchema.nullish(),
  icon: z.string().max(40).nullish(),
  isActive: z.boolean().default(true),
  sortOrder: z.number().int().min(0).max(10000).default(0),
  verificationFields: z.array(verificationFieldSchema).max(10).default([]),
  /** Documents: public listings must not reveal personal data; moderators get an extra warning. */
  isSensitive: z.boolean().default(false),
});
export type UpsertCategoryInput = z.input<typeof upsertCategorySchema>;

export const upsertRegionSchema = z.object({
  name: localizedTextSchema,
  slug: slugSchema,
  parentId: uuidSchema.nullish(),
  type: z.enum([RegionType.REGION, RegionType.CITY, RegionType.DISTRICT]),
  isActive: z.boolean().default(true),
  sortOrder: z.number().int().min(0).max(10000).default(0),
});
export type UpsertRegionInput = z.input<typeof upsertRegionSchema>;

export const upsertPolicySchema = z.object({
  key: z.string().regex(/^[a-z][a-z0-9-]{1,60}$/),
  title: localizedTextSchema,
  content: localizedTextSchema,
  /** Religious policies must go through scholarly review before being shown as approved. */
  isReligious: z.boolean(),
  effectiveAt: z.iso.datetime().optional(),
});
export type UpsertPolicyInput = z.input<typeof upsertPolicySchema>;

export const policyApprovalSchema = z
  .object({
    approvalStatus: z.enum(PolicyApprovalStatus),
    /** Names of the reviewing scholars / approver. Required for APPROVED. */
    approvedBy: z.string().trim().max(300).optional(),
    reviewNotes: z.string().trim().max(2000).optional(),
  })
  .refine((v) => v.approvalStatus !== 'APPROVED' || (v.approvedBy && v.approvedBy.length >= 3), {
    path: ['approvedBy'],
    message: 'validation:approverRequired',
  });
export type PolicyApprovalInput = z.infer<typeof policyApprovalSchema>;

export const updateSettingSchema = z.object({ value: z.unknown() });

/** Per-key validation of admin-editable settings. */
export const settingValueSchemas = {
  'matching.weights': z
    .object({
      category: z.number().min(0).max(1),
      text: z.number().min(0).max(1),
      location: z.number().min(0).max(1),
      date: z.number().min(0).max(1),
    })
    .refine((w) => Math.abs(w.category + w.text + w.location + w.date - 1) < 0.001, {
      message: 'validation:weightsSum',
    }),
  'matching.suggestThreshold': z.number().min(0).max(1),
  'matching.notifyThreshold': z.number().min(0).max(1),
  'matching.maxDateGapDays': z.number().int().min(1).max(365),
  'moderation.mode': z.enum(['PRE', 'POST']),
  'listings.durationDays': z.number().int().min(7).max(365),
  'listings.expiryWarningDays': z.number().int().min(1).max(14),
  'payments.expiryMinutes': z.number().int().min(60).max(7 * 24 * 60),
} as const;

export { z };
