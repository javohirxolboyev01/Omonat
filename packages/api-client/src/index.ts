import type {
  AdminAnalytics,
  AdminCategory,
  AdminDashboard,
  AdminListing,
  AdminPayment,
  AdminPolicy,
  AdminReport,
  AdminSetting,
  AdminUser,
  ApiErrorBody,
  AuditLogEntry,
  AuthResponse,
  AuthTokens,
  Category,
  ConversationDetails,
  ConversationMessage,
  ConversationSummary,
  CurrentUser,
  FavoriteItem,
  ListingDetails,
  ListingMatch,
  ListingSummary,
  MediaItem,
  NotificationItem,
  OwnershipClaim,
  Paginated,
  PaymentCheckout,
  PaymentProviderInfo,
  PaymentSummary,
  PolicyDocument,
  PublicUser,
  Region,
  ReportItem,
  SearchSuggestion,
  UnreadCount,
} from '@omonat/shared-types';
import type {
  AdminUpdateUserInput,
  ConversationActionInput,
  CreateClaimInput,
  CreateConversationInput,
  CreateListingInput,
  CreatePaymentInput,
  CreateReportInput,
  DecideClaimInput,
  ModerationDecisionInput,
  PolicyApprovalInput,
  RejectPaymentInput,
  ResolveReportInput,
  SearchListingsInput,
  SendMessageInput,
  SubmitPaymentProofInput,
  TelegramAuthInput,
  UpdateListingInput,
  UpdateMeInput,
  UpsertCategoryInput,
  UpsertPolicyInput,
  UpsertRegionInput,
} from '@omonat/validation';
import type { ListingStatus, ListingType, Language } from '@omonat/constants';

export class ApiError extends Error {
  constructor(
    public readonly status: number,
    public readonly code: string,
    message: string,
    public readonly fields?: Record<string, string>,
    public readonly requestId?: string,
  ) {
    super(message);
    this.name = 'ApiError';
  }

  static network(cause: unknown): ApiError {
    const err = new ApiError(0, 'NETWORK_ERROR', 'Network request failed');
    (err as { cause?: unknown }).cause = cause;
    return err;
  }
}

export interface TokenStore {
  get(): AuthTokens | null;
  set(tokens: AuthTokens | null): void;
}

export interface ApiClientOptions {
  /** e.g. "https://api.topdim.uz/api/v1" or "/api/v1". */
  baseUrl: string;
  tokens: TokenStore;
  /** Current UI language, sent as Accept-Language so the API localizes names. */
  getLanguage?: () => Language;
  /**
   * Called when the refresh token is rejected. Should re-authenticate (e.g. with Telegram initData)
   * and return true if new tokens were stored.
   */
  onSessionExpired?: () => Promise<boolean>;
  fetchImpl?: typeof fetch;
}

type Query = Record<string, string | number | boolean | null | undefined>;

interface RequestOptions {
  query?: Query;
  body?: unknown;
  auth?: boolean;
  signal?: AbortSignal;
}

function toQueryString(query?: Query): string {
  if (!query) return '';
  const params = new URLSearchParams();
  for (const [k, v] of Object.entries(query)) {
    if (v === undefined || v === null || v === '') continue;
    params.set(k, String(v));
  }
  const s = params.toString();
  return s ? `?${s}` : '';
}

/** True when a JWT access token expires within `marginSeconds`. An unreadable token counts as fresh: the 401 path handles it. */
export function accessTokenExpiresSoon(token: string | undefined, marginSeconds = 30, nowMs = Date.now()): boolean {
  if (!token) return false;
  try {
    const part = token.split('.')[1];
    if (!part) return false;
    const json = atob(part.replace(/-/g, '+').replace(/_/g, '/').padEnd(Math.ceil(part.length / 4) * 4, '='));
    const exp = (JSON.parse(json) as { exp?: unknown }).exp;
    return typeof exp === 'number' && exp * 1000 - nowMs < marginSeconds * 1000;
  } catch {
    return false;
  }
}

/** Below one 16 KB HTTP/2 frame: on iOS the first ~16 KB of a body went through, then it stalled. */
const CHUNK_BYTES = 15 * 1024;
const CHUNK_CONCURRENCY = 6;
const CHUNK_ATTEMPTS = 4;
const CHUNK_TIMEOUT_MS = 20_000;

export interface ChunkedUploadOptions {
  chunkSize?: number;
  concurrency?: number;
  /** Called with 0..1 as pieces arrive. */
  onProgress?: (fraction: number) => void;
}

function randomUuid(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') return crypto.randomUUID();
  const b = new Uint8Array(16);
  crypto.getRandomValues(b);
  b[6] = (b[6]! & 0x0f) | 0x40;
  b[8] = (b[8]! & 0x3f) | 0x80;
  const h = Array.from(b, (x) => x.toString(16).padStart(2, '0')).join('');
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20)}`;
}

export class ApiClient {
  private refreshing: Promise<boolean> | null = null;
  private readonly fetchImpl: typeof fetch;

  constructor(private readonly opts: ApiClientOptions) {
    this.fetchImpl = opts.fetchImpl ?? ((...args) => fetch(...args));
  }

  // ------------------------------------------------------------ core

  async request<T>(method: string, path: string, options: RequestOptions = {}, retried = false): Promise<T> {
    const { query, body, auth = true, signal } = options;
    const headers: Record<string, string> = { Accept: 'application/json' };
    const lang = this.opts.getLanguage?.();
    if (lang) headers['Accept-Language'] = lang;
    const isForm = typeof FormData !== 'undefined' && body instanceof FormData;
    const isBinary = body instanceof ArrayBuffer;
    if (body !== undefined && !isForm) headers['Content-Type'] = isBinary ? 'application/octet-stream' : 'application/json';
    // Refresh an access token that is about to expire before sending, not after a 401. For uploads
    // this matters: the API rejects an expired token before reading the body, and iOS WebKit reports
    // that early 401 as a network failure ("Load failed"), so the 401 retry below never runs.
    if (auth && !retried && accessTokenExpiresSoon(this.opts.tokens.get()?.accessToken)) {
      await this.refreshSession();
    }
    const tokens = this.opts.tokens.get();
    if (auth && tokens) headers.Authorization = `Bearer ${tokens.accessToken}`;

    let res: Response;
    try {
      res = await this.fetchImpl(`${this.opts.baseUrl}${path}${toQueryString(query)}`, {
        method,
        headers,
        body: body === undefined ? undefined : isForm || isBinary ? (body as BodyInit) : JSON.stringify(body),
        signal,
      });
    } catch (e) {
      if ((e as { name?: string }).name === 'AbortError') throw e;
      // An upload cut off mid-body is usually an early rejection or a dropped mobile connection:
      // refresh the session and send it once more.
      if (isForm && !retried) {
        if (auth && tokens) await this.refreshSession();
        return this.request<T>(method, path, options, true);
      }
      throw ApiError.network(e);
    }

    if (res.status === 401 && auth && !retried) {
      const ok = await this.refreshSession();
      if (ok) return this.request<T>(method, path, options, true);
    }

    if (res.status === 204) return undefined as T;
    const text = await res.text();
    const json: unknown = text ? safeJson(text) : undefined;

    if (!res.ok) {
      const err = (json as ApiErrorBody | undefined)?.error;
      throw new ApiError(res.status, err?.code ?? 'HTTP_ERROR', err?.message ?? res.statusText, err?.fields, err?.requestId);
    }
    return (json as { data: T }).data;
  }

  /** Single-flight refresh: concurrent 401s share one refresh request. */
  private refreshSession(): Promise<boolean> {
    if (!this.refreshing) {
      this.refreshing = (async () => {
        const current = this.opts.tokens.get();
        if (current?.refreshToken) {
          try {
            const tokens = await this.request<AuthTokens>(
              'POST',
              '/auth/refresh',
              { body: { refreshToken: current.refreshToken }, auth: false },
              true,
            );
            this.opts.tokens.set(tokens);
            return true;
          } catch {
            this.opts.tokens.set(null);
          }
        }
        return this.opts.onSessionExpired ? this.opts.onSessionExpired() : false;
      })().finally(() => {
        this.refreshing = null;
      });
    }
    return this.refreshing;
  }

  private get = <T>(path: string, query?: Query, signal?: AbortSignal) => this.request<T>('GET', path, { query, signal });
  private post = <T>(path: string, body?: unknown) => this.request<T>('POST', path, { body });
  private patch = <T>(path: string, body?: unknown) => this.request<T>('PATCH', path, { body });
  private put = <T>(path: string, body?: unknown) => this.request<T>('PUT', path, { body });
  private del = <T>(path: string) => this.request<T>('DELETE', path);

  // ------------------------------------------------------------ endpoints

  readonly auth = {
    telegram: async (input: TelegramAuthInput) => {
      const res = await this.request<AuthResponse>('POST', '/auth/telegram', { body: input, auth: false });
      this.opts.tokens.set({
        accessToken: res.accessToken,
        accessTokenExpiresIn: res.accessTokenExpiresIn,
        refreshToken: res.refreshToken,
      });
      return res;
    },
    logout: async () => {
      const tokens = this.opts.tokens.get();
      try {
        if (tokens) await this.request<void>('POST', '/auth/logout', { body: { refreshToken: tokens.refreshToken } });
      } finally {
        this.opts.tokens.set(null);
      }
    },
  };

  readonly users = {
    me: () => this.get<CurrentUser>('/users/me'),
    updateMe: (input: UpdateMeInput) => this.patch<CurrentUser>('/users/me', input),
    byId: (id: string) => this.get<PublicUser>(`/users/${id}`),
  };

  readonly categories = {
    list: () => this.get<Category[]>('/categories'),
  };

  readonly regions = {
    list: () => this.get<Region[]>('/regions'),
  };

  readonly listings = {
    list: (query: SearchListingsInput, signal?: AbortSignal) =>
      this.get<Paginated<ListingSummary>>('/listings', query as Query, signal),
    mine: (query: { page?: number; pageSize?: number; status?: ListingStatus; type?: ListingType } = {}) =>
      this.get<Paginated<ListingSummary>>('/listings/mine', query),
    byId: (id: string) => this.get<ListingDetails>(`/listings/${id}`),
    similar: (id: string) => this.get<ListingSummary[]>(`/listings/${id}/similar`),
    create: (input: CreateListingInput) => this.post<ListingDetails>('/listings', input),
    update: (id: string, input: UpdateListingInput) => this.patch<ListingDetails>(`/listings/${id}`, input),
    remove: (id: string) => this.del<void>(`/listings/${id}`),
    submit: (id: string) => this.post<ListingDetails>(`/listings/${id}/submit`),
    markMatched: (id: string) => this.post<ListingDetails>(`/listings/${id}/match`),
    unmatch: (id: string) => this.post<ListingDetails>(`/listings/${id}/unmatch`),
    resolve: (id: string) => this.post<ListingDetails>(`/listings/${id}/resolve`),
    renew: (id: string) => this.post<ListingDetails>(`/listings/${id}/renew`),
    archive: (id: string, reason?: string) => this.post<ListingDetails>(`/listings/${id}/archive`, { reason }),
    matches: (id: string) => this.get<ListingMatch[]>(`/listings/${id}/matches`),
    payments: (id: string) => this.get<PaymentSummary[]>(`/listings/${id}/payments`),
    claims: (id: string) => this.get<OwnershipClaim[]>(`/listings/${id}/claims`),
    createClaim: (id: string, input: CreateClaimInput) => this.post<OwnershipClaim>(`/listings/${id}/claims`, input),
  };

  readonly search = {
    listings: (query: SearchListingsInput, signal?: AbortSignal) =>
      this.get<Paginated<ListingSummary>>('/search', query as Query, signal),
    suggestions: (q: string, signal?: AbortSignal) => this.get<SearchSuggestion[]>('/search/suggestions', { q }, signal),
  };

  readonly matches = {
    mine: () => this.get<ListingMatch[]>('/matches'),
    dismiss: (id: string) => this.post<void>(`/matches/${id}/dismiss`),
  };

  readonly claims = {
    mine: () => this.get<OwnershipClaim[]>('/claims/mine'),
    decide: (id: string, input: DecideClaimInput) => this.post<OwnershipClaim>(`/claims/${id}/decision`, input),
    withdraw: (id: string) => this.post<OwnershipClaim>(`/claims/${id}/withdraw`),
  };

  readonly media = {
    upload: (file: Blob, filename: string) => {
      const form = new FormData();
      form.append('file', file, filename);
      return this.request<MediaItem>('POST', '/media/upload', { body: form });
    },
    /**
     * Sends the photo as small pieces, a few at a time, each retried on its own. iOS Telegram WebView
     * stalls on a large request body (a few KB/s, then the request is dropped) but sends small
     * requests at once.
     */
    uploadInChunks: async (bytes: ArrayBuffer, filename: string, opts: ChunkedUploadOptions = {}) => {
      const chunkSize = opts.chunkSize ?? CHUNK_BYTES;
      const count = Math.max(1, Math.ceil(bytes.byteLength / chunkSize));
      const uploadId = randomUuid();
      let next = 0;
      let done = 0;
      const sendChunk = async (index: number) => {
        const body = bytes.slice(index * chunkSize, (index + 1) * chunkSize);
        for (let attempt = 1; ; attempt++) {
          const ctrl = new AbortController();
          const timer = setTimeout(() => ctrl.abort(), CHUNK_TIMEOUT_MS);
          try {
            await this.request<void>('PUT', `/media/chunks/${uploadId}/${index}`, { body, signal: ctrl.signal });
            return;
          } catch (e) {
            const retryable = !(e instanceof ApiError) || e.status === 0 || e.status === 429 || e.status >= 500;
            if (!retryable || attempt >= CHUNK_ATTEMPTS) {
              throw e instanceof ApiError ? e : ApiError.network(e);
            }
            await new Promise((r) => setTimeout(r, 500 * attempt));
          } finally {
            clearTimeout(timer);
          }
        }
      };
      const worker = async () => {
        while (next < count) {
          await sendChunk(next++);
          opts.onProgress?.(++done / count);
        }
      };
      await Promise.all(Array.from({ length: Math.min(opts.concurrency ?? CHUNK_CONCURRENCY, count) }, worker));
      return this.request<MediaItem>('POST', `/media/chunks/${uploadId}/complete`, { body: { count, filename } });
    },
    byId: (id: string) => this.get<MediaItem>(`/media/${id}`),
    remove: (id: string) => this.del<void>(`/media/${id}`),
  };

  readonly payments = {
    providers: () => this.get<PaymentProviderInfo[]>('/payments/providers'),
    create: (input: CreatePaymentInput) => this.post<PaymentCheckout>('/payments/create', input),
    byId: (id: string) => this.get<PaymentCheckout>(`/payments/${id}`),
    mine: () => this.get<PaymentSummary[]>('/payments'),
    /** User's receipt for a card transfer → PROCESSING (an admin confirms). */
    submitProof: (id: string, input: SubmitPaymentProofInput) => this.post<PaymentCheckout>(`/payments/${id}/proof`, input),
    /** Development only: completes a SANDBOX payment. The API returns 404 in production. */
    completeSandbox: (id: string) => this.post<PaymentCheckout>(`/payments/${id}/sandbox-complete`),
  };

  readonly favorites = {
    list: (query: { page?: number; pageSize?: number } = {}) => this.get<Paginated<FavoriteItem>>('/favorites', query),
    add: (listingId: string) => this.post<void>(`/favorites/${listingId}`),
    remove: (listingId: string) => this.del<void>(`/favorites/${listingId}`),
  };

  readonly notifications = {
    list: (query: { page?: number; pageSize?: number } = {}) =>
      this.get<Paginated<NotificationItem>>('/notifications', query),
    unreadCount: () => this.get<UnreadCount>('/notifications/unread-count'),
    markRead: (id: string) => this.patch<void>(`/notifications/${id}/read`),
    markAllRead: () => this.post<void>('/notifications/read-all'),
  };

  readonly reports = {
    create: (input: CreateReportInput) => this.post<ReportItem>('/reports', input),
  };

  readonly conversations = {
    list: () => this.get<ConversationSummary[]>('/conversations'),
    create: (input: CreateConversationInput) => this.post<ConversationDetails>('/conversations', input),
    byId: (id: string) => this.get<ConversationDetails>(`/conversations/${id}`),
    send: (id: string, input: SendMessageInput) => this.post<ConversationMessage>(`/conversations/${id}/messages`, input),
    action: (id: string, input: ConversationActionInput) => this.post<ConversationDetails>(`/conversations/${id}/action`, input),
    sharePhone: (id: string, share: boolean) => this.post<ConversationDetails>(`/conversations/${id}/share-phone`, { share }),
  };

  readonly policies = {
    list: () => this.get<PolicyDocument[]>('/policies'),
    byKey: (key: string) => this.get<PolicyDocument>(`/policies/${key}`),
  };

  readonly admin = {
    dashboard: () => this.get<AdminDashboard>('/admin/dashboard'),
    analytics: () => this.get<AdminAnalytics>('/admin/analytics'),
    users: (query: Query = {}) => this.get<Paginated<AdminUser>>('/admin/users', query),
    updateUser: (id: string, input: AdminUpdateUserInput) => this.patch<AdminUser>(`/admin/users/${id}`, input),
    listings: (query: Query = {}) => this.get<Paginated<AdminListing>>('/admin/listings', query),
    listing: (id: string) => this.get<AdminListing>(`/admin/listings/${id}`),
    moderate: (id: string, input: ModerationDecisionInput) =>
      this.patch<AdminListing>(`/admin/listings/${id}/moderation`, input),
    reports: (query: Query = {}) => this.get<Paginated<AdminReport>>('/admin/reports', query),
    resolveReport: (id: string, input: ResolveReportInput) => this.patch<AdminReport>(`/admin/reports/${id}`, input),
    payments: (query: Query = {}) => this.get<Paginated<AdminPayment>>('/admin/payments', query),
    confirmPayment: (id: string) => this.post<AdminPayment>(`/admin/payments/${id}/confirm`),
    rejectPayment: (id: string, input: RejectPaymentInput) => this.post<AdminPayment>(`/admin/payments/${id}/reject`, input),
    auditLogs: (query: Query = {}) => this.get<Paginated<AuditLogEntry>>('/admin/audit-logs', query),
    categories: () => this.get<AdminCategory[]>('/admin/categories'),
    createCategory: (input: UpsertCategoryInput) => this.post<AdminCategory>('/admin/categories', input),
    updateCategory: (id: string, input: UpsertCategoryInput) => this.put<AdminCategory>(`/admin/categories/${id}`, input),
    regions: () => this.get<Region[]>('/admin/regions'),
    createRegion: (input: UpsertRegionInput) => this.post<Region>('/admin/regions', input),
    updateRegion: (id: string, input: UpsertRegionInput) => this.put<Region>(`/admin/regions/${id}`, input),
    policies: () => this.get<AdminPolicy[]>('/admin/policies'),
    createPolicyVersion: (input: UpsertPolicyInput) => this.post<AdminPolicy>('/admin/policies', input),
    setPolicyApproval: (id: string, input: PolicyApprovalInput) =>
      this.patch<AdminPolicy>(`/admin/policies/${id}/approval`, input),
    settings: () => this.get<AdminSetting[]>('/admin/settings'),
    updateSetting: (key: string, value: unknown) => this.put<AdminSetting>(`/admin/settings/${key}`, { value }),
  };
}

function safeJson(text: string): unknown {
  try {
    return JSON.parse(text);
  } catch {
    return undefined;
  }
}

export type * from '@omonat/shared-types';
