import type { Language, ListingStatus, ListingType, UserStatus } from '@omonat/constants';

/** Payloads of the API's /internal/bot/* endpoints (authenticated with X-Internal-Token). */
export interface TelegramUserPayload {
  id: number;
  first_name: string;
  last_name?: string;
  username?: string;
  language_code?: string;
}

export interface SyncedUser {
  userId: string;
  language: Language;
  status: UserStatus;
  isNew: boolean;
}

export interface ListingPreview {
  id: string;
  title: string;
  type: ListingType;
  status: ListingStatus;
  regionName: string;
}

/** What handlers depend on — lets tests substitute a fake. */
export interface InternalApi {
  syncUser(telegramUser: TelegramUserPayload): Promise<SyncedUser>;
  saveContact(telegramId: number, phoneNumber: string): Promise<void>;
  setBotStatus(telegramId: number, blocked: boolean): Promise<void>;
  /** Returns null when the listing does not exist or is not public (HTTP 404). */
  listingPreview(listingId: string, language: Language): Promise<ListingPreview | null>;
}

export class InternalApiError extends Error {
  constructor(
    readonly status: number,
    readonly code: string,
    message: string,
  ) {
    super(message);
    this.name = 'InternalApiError';
  }
}

interface Options {
  baseUrl: string;
  token: string;
  timeoutMs?: number;
  fetchImpl?: typeof fetch;
}

export class HttpInternalApi implements InternalApi {
  private readonly fetchImpl: typeof fetch;
  private readonly timeoutMs: number;

  constructor(private readonly opts: Options) {
    this.fetchImpl = opts.fetchImpl ?? ((...a) => fetch(...a));
    this.timeoutMs = opts.timeoutMs ?? 5000;
  }

  async syncUser(telegramUser: TelegramUserPayload): Promise<SyncedUser> {
    return this.call<SyncedUser>('POST', '/internal/bot/users/sync', { body: { telegramUser } });
  }

  async saveContact(telegramId: number, phoneNumber: string): Promise<void> {
    await this.call('POST', '/internal/bot/users/contact', { body: { telegramId, phoneNumber } });
  }

  async setBotStatus(telegramId: number, blocked: boolean): Promise<void> {
    await this.call('POST', '/internal/bot/users/bot-status', { body: { telegramId, blocked } });
  }

  async listingPreview(listingId: string, language: Language): Promise<ListingPreview | null> {
    try {
      return await this.call<ListingPreview>('GET', `/internal/bot/listings/${encodeURIComponent(listingId)}/preview`, {
        language,
      });
    } catch (e) {
      if (e instanceof InternalApiError && e.status === 404) return null;
      throw e;
    }
  }

  /** One retry on network errors and 5xx responses; 4xx are final. */
  private async call<T>(method: string, path: string, init: { body?: unknown; language?: Language }): Promise<T> {
    let lastError: unknown;
    for (let attempt = 0; attempt < 2; attempt++) {
      try {
        return await this.once<T>(method, path, init);
      } catch (e) {
        lastError = e;
        const retryable = !(e instanceof InternalApiError) || e.status >= 500;
        if (!retryable) throw e;
        if (attempt === 0) await new Promise((r) => setTimeout(r, 200));
      }
    }
    throw lastError;
  }

  private async once<T>(method: string, path: string, init: { body?: unknown; language?: Language }): Promise<T> {
    const headers: Record<string, string> = { Accept: 'application/json', 'X-Internal-Token': this.opts.token };
    if (init.body !== undefined) headers['Content-Type'] = 'application/json';
    if (init.language) headers['Accept-Language'] = init.language;
    const res = await this.fetchImpl(`${this.opts.baseUrl}${path}`, {
      method,
      headers,
      body: init.body === undefined ? undefined : JSON.stringify(init.body),
      signal: AbortSignal.timeout(this.timeoutMs),
    });
    const text = await res.text();
    let json: unknown;
    try {
      json = text ? JSON.parse(text) : undefined;
    } catch {
      json = undefined;
    }
    if (!res.ok) {
      const err = (json as { error?: { code?: string; message?: string } } | undefined)?.error;
      throw new InternalApiError(res.status, err?.code ?? 'HTTP_ERROR', err?.message ?? `HTTP ${res.status}`);
    }
    return (json as { data: T }).data;
  }
}
