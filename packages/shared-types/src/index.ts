import type {
  ClaimStatus,
  ConversationStatus,
  DeepLink,
  Language,
  ListingStatus,
  ListingType,
  LocalizedText,
  MatchStatus,
  NotificationType,
  PaymentProvider,
  PaymentPurpose,
  PaymentStatus,
  PolicyApprovalStatus,
  RegionType,
  ReportReason,
  ReportStatus,
  UserRole,
  UserStatus,
  MatchingWeights,
} from '@omonat/constants';

/**
 * API response contracts (JSON over /api/v1).
 * Dates are ISO-8601 strings. Money is whole UZS integers.
 */

// ---------------------------------------------------------------- Envelope

export interface ApiSuccess<T> {
  data: T;
}

export interface ApiErrorBody {
  error: {
    /** Stable machine-readable code, e.g. LISTING_NOT_FOUND. Also an i18n key in the "errors" namespace. */
    code: string;
    message: string;
    /** Field-level validation issues, keyed by dotted path. Values are i18n keys. */
    fields?: Record<string, string>;
    requestId?: string;
  };
}

export interface Paginated<T> {
  items: T[];
  page: number;
  pageSize: number;
  total: number;
  hasMore: boolean;
}

// ---------------------------------------------------------------- Auth & users

export interface AuthTokens {
  accessToken: string;
  /** Seconds until the access token expires. */
  accessTokenExpiresIn: number;
  refreshToken: string;
}

export interface AuthResponse extends AuthTokens {
  user: CurrentUser;
  /** Validated Mini App start parameter, if any. */
  deepLink: DeepLink | null;
}

export interface PublicUser {
  id: string;
  firstName: string;
  /** Last name initial only, for privacy (e.g. "K."). */
  lastNameInitial: string | null;
  isVerified: boolean;
  memberSince: string;
  resolvedListingsCount: number;
}

export interface CurrentUser {
  id: string;
  telegramId: string;
  firstName: string;
  lastName: string | null;
  username: string | null;
  hasPhoneNumber: boolean;
  language: Language;
  role: UserRole;
  status: UserStatus;
  isVerified: boolean;
  notificationsEnabled: boolean;
  createdAt: string;
}

// ---------------------------------------------------------------- Reference data

export interface VerificationField {
  key: string;
  label: LocalizedText;
}

export interface Category {
  id: string;
  slug: string;
  name: string;
  names: LocalizedText;
  parentId: string | null;
  icon: string | null;
  sortOrder: number;
  isActive: boolean;
  isSensitive: boolean;
  verificationFields: VerificationField[];
  children?: Category[];
}

export interface Region {
  id: string;
  slug: string;
  name: string;
  names: LocalizedText;
  parentId: string | null;
  type: RegionType;
  sortOrder: number;
  isActive: boolean;
}

// ---------------------------------------------------------------- Media

export interface MediaItem {
  id: string;
  width: number | null;
  height: number | null;
  sortOrder: number;
  /** Short-lived signed URLs served by the API (never Telegram URLs). */
  thumbUrl: string;
  url: string;
}

// ---------------------------------------------------------------- Listings

export interface ListingSummary {
  id: string;
  type: ListingType;
  status: ListingStatus;
  title: string;
  category: { id: string; name: string; icon: string | null };
  region: { id: string; name: string };
  district: { id: string; name: string } | null;
  eventDate: string;
  rewardEnabled: boolean;
  rewardAmount: number | null;
  coverImage: MediaItem | null;
  publishedAt: string | null;
  createdAt: string;
  isFavorite: boolean;
}

export interface ListingDetails extends ListingSummary {
  description: string;
  addressDescription: string | null;
  latitude: number | null;
  longitude: number | null;
  media: MediaItem[];
  author: PublicUser;
  isOwner: boolean;
  expiresAt: string | null;
  updatedAt: string;
  /** Category verification questions a claimant must answer. */
  verificationFields: VerificationField[];
  /** Only present for the owner (and moderators). */
  privateDetails?: string | null;
  /** "+998XXXXXXXXX", public so people can call the author. Null on older listings. */
  contactPhone: string | null;
  ownerView?: OwnerListingView;
  /** For non-owners: the viewer's existing conversation / claim on this listing. */
  viewerConversationId?: string | null;
  viewerClaimStatus?: ClaimStatus | null;
}

export interface OwnerListingView {
  moderationNote: string | null;
  isModerated: boolean;
  paymentRequired: boolean;
  publicationFeeUzs: number;
  latestPayment: PaymentSummary | null;
  pendingClaimsCount: number;
  matchesCount: number;
  allowedActions: ListingOwnerAction[];
  statusHistory: ListingStatusEvent[];
}

export type ListingOwnerAction = 'edit' | 'submit' | 'pay' | 'markMatched' | 'unmatch' | 'resolve' | 'renew' | 'archive' | 'delete';

export interface ListingStatusEvent {
  fromStatus: ListingStatus | null;
  toStatus: ListingStatus;
  reason: string | null;
  createdAt: string;
}

export interface SearchSuggestion {
  text: string;
  categoryId: string | null;
}

// ---------------------------------------------------------------- Matching

export interface MatchScoreBreakdown {
  category: number;
  text: number;
  location: number;
  date: number;
  weights: MatchingWeights;
  /** Human-readable reasons, as i18n keys with params. */
  reasons: Array<{ key: string; params?: Record<string, string | number> }>;
}

export interface ListingMatch {
  id: string;
  score: number;
  status: MatchStatus;
  breakdown: MatchScoreBreakdown;
  /** The listing on the other side (opposite type). */
  listing: ListingSummary;
  /** The viewer's own listing that matched. */
  myListingId: string;
  createdAt: string;
}

// ---------------------------------------------------------------- Claims (ownership verification)

export interface OwnershipClaim {
  id: string;
  listingId: string;
  listingTitle: string;
  status: ClaimStatus;
  message: string;
  answers: Record<string, string>;
  claimant: PublicUser;
  isClaimant: boolean;
  conversationId: string | null;
  decisionNote: string | null;
  createdAt: string;
  decidedAt: string | null;
}

// ---------------------------------------------------------------- Payments

export interface PaymentSummary {
  id: string;
  listingId: string | null;
  amount: number;
  currency: string;
  purpose: PaymentPurpose;
  provider: PaymentProvider;
  status: PaymentStatus;
  paidAt: string | null;
  expiresAt: string | null;
  createdAt: string;
}

export interface CardTransferDetails {
  /** Formatted, e.g. "8600 1234 5678 9012". */
  cardNumber: string;
  cardHolder: string;
  bankName: string | null;
  /** Exact amount to transfer, whole UZS. */
  amount: number;
  /** Short code to tell payments apart (optional transfer comment), e.g. "TD-3F9A1C". */
  reference: string;
}

export interface PaymentProof {
  payerCardLast4: string;
  receiptImage: MediaItem | null;
  note: string | null;
  submittedAt: string;
}

export interface PaymentCheckout extends PaymentSummary {
  /** Always null for card transfers (kept for provider-independent clients). */
  checkoutUrl: string | null;
  /** Where to send the money (CARD_TRANSFER, while not yet paid). */
  cardTransfer: CardTransferDetails | null;
  proof: PaymentProof | null;
  rejectionReason: string | null;
}

export interface PaymentProviderInfo {
  provider: PaymentProvider;
  enabled: boolean;
}

// ---------------------------------------------------------------- Favorites

export interface FavoriteItem {
  listing: ListingSummary;
  createdAt: string;
}

// ---------------------------------------------------------------- Notifications

export interface NotificationItem {
  id: string;
  type: NotificationType;
  title: string;
  message: string;
  payload: Record<string, unknown> | null;
  isRead: boolean;
  createdAt: string;
}

export interface UnreadCount {
  count: number;
}

// ---------------------------------------------------------------- Conversations

export interface ConversationParticipant extends PublicUser {
  /** Revealed only if this participant explicitly agreed to share it in this conversation. */
  phoneNumber: string | null;
  /** Revealed only if this participant has a public Telegram username and the conversation is ACTIVE. */
  telegramUsername: string | null;
}

export interface ConversationSummary {
  id: string;
  listing: { id: string; title: string; type: ListingType; coverImage: MediaItem | null };
  status: ConversationStatus;
  isListingOwner: boolean;
  counterpart: ConversationParticipant;
  lastMessage: { body: string; createdAt: string; isMine: boolean } | null;
  unreadCount: number;
  updatedAt: string;
}

export interface ConversationMessage {
  id: string;
  body: string;
  isMine: boolean;
  isSystem: boolean;
  createdAt: string;
}

export interface ConversationDetails extends ConversationSummary {
  messages: ConversationMessage[];
  iSharedPhone: boolean;
  canSendMessages: boolean;
}

// ---------------------------------------------------------------- Policies

export interface PolicyDocument {
  key: string;
  title: string;
  content: string;
  version: number;
  isReligious: boolean;
  approvalStatus: PolicyApprovalStatus;
  approvedBy: string | null;
  approvedAt: string | null;
  effectiveAt: string | null;
  updatedAt: string;
}

// ---------------------------------------------------------------- Reports

export interface ReportItem {
  id: string;
  reason: ReportReason;
  description: string | null;
  status: ReportStatus;
  createdAt: string;
}

// ---------------------------------------------------------------- Admin

export interface AdminDashboard {
  users: { total: number; newLast7Days: number; suspended: number };
  listings: {
    total: number;
    active: number;
    pendingModeration: number;
    unmoderatedActive: number;
    resolved: number;
    byType: Record<ListingType, number>;
  };
  reports: { open: number };
  payments: { paidCount: number; paidAmountUzs: number; failedLast7Days: number; paidLast7DaysUzs: number; pendingReviewCount: number };
  matches: { total: number; confirmed: number };
  /** Paid lost listings that were later rejected — need an admin refund decision. */
  paidRejectedListings: number;
  queues: Record<string, { waiting: number; active: number; failed: number; delayed: number }>;
}

export interface AdminUser {
  id: string;
  telegramId: string;
  firstName: string;
  lastName: string | null;
  username: string | null;
  role: UserRole;
  status: UserStatus;
  language: Language;
  isVerified: boolean;
  listingsCount: number;
  reportsAgainstCount: number;
  createdAt: string;
  lastActiveAt: string | null;
}

export interface AdminListing extends ListingSummary {
  description: string;
  privateDetails: string | null;
  contactPhone: string | null;
  isModerated: boolean;
  moderationNote: string | null;
  categoryIsSensitive: boolean;
  author: { id: string; firstName: string; username: string | null; telegramId: string; status: UserStatus };
  media: MediaItem[];
  openReportsCount: number;
  paymentStatus: PaymentStatus | null;
}

export interface AdminReport extends ReportItem {
  reporter: { id: string; firstName: string; username: string | null };
  listing: { id: string; title: string; status: ListingStatus } | null;
  reportedUser: { id: string; firstName: string; username: string | null; status: UserStatus } | null;
  conversationId: string | null;
  moderator: { id: string; firstName: string } | null;
  resolutionNote: string | null;
  resolvedAt: string | null;
}

export interface AdminPayment extends PaymentSummary {
  user: { id: string; firstName: string; username: string | null };
  listing: { id: string; title: string; status: ListingStatus } | null;
  reference: string;
  proof: PaymentProof | null;
  failureReason: string | null;
  reviewedBy: { id: string; firstName: string } | null;
  reviewedAt: string | null;
}

export interface AuditLogEntry {
  id: string;
  actor: { id: string; firstName: string; role: UserRole } | null;
  action: string;
  entityType: string;
  entityId: string | null;
  metadata: Record<string, unknown> | null;
  ipAddress: string | null;
  createdAt: string;
}

export interface AdminPolicy extends PolicyDocument {
  id: string;
  titles: LocalizedText;
  contents: LocalizedText;
  reviewNotes: string | null;
}

export interface AdminSetting {
  key: string;
  value: unknown;
  defaultValue: unknown;
  updatedAt: string | null;
}

export interface AdminCategory extends Category {
  listingsCount: number;
}

export interface AdminAnalytics {
  /** Last 30 days, one entry per day (YYYY-MM-DD). */
  daily: Array<{ date: string; lost: number; found: number; resolved: number; paymentsUzs: number }>;
  topCategories: Array<{ categoryId: string; name: string; count: number }>;
  topRegions: Array<{ regionId: string; name: string; count: number }>;
  resolutionRate: number;
}
