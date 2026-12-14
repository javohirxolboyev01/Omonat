import type { MiddlewareFn } from 'grammy';
import { type Language, languageFromTelegram } from '@topdim/constants';
import type { SyncedUser } from '../api-client';
import type { BotContext, BotDeps } from '../context';
import { translator } from '../i18n';

/** Short-lived cache of synced accounts, so ordinary updates don't hit the API every time. */
export class AccountCache {
  private readonly entries = new Map<number, { user: SyncedUser; expiresAt: number }>();

  constructor(
    private readonly ttlMs = 5 * 60 * 1000,
    private readonly maxEntries = 20_000,
    private readonly now: () => number = Date.now,
  ) {}

  get(telegramId: number): SyncedUser | null {
    const e = this.entries.get(telegramId);
    if (!e) return null;
    if (e.expiresAt <= this.now()) {
      this.entries.delete(telegramId);
      return null;
    }
    return e.user;
  }

  set(telegramId: number, user: SyncedUser): void {
    this.entries.delete(telegramId);
    this.entries.set(telegramId, { user, expiresAt: this.now() + this.ttlMs });
    while (this.entries.size > this.maxEntries) {
      const oldest = this.entries.keys().next().value;
      if (oldest === undefined) break;
      this.entries.delete(oldest);
    }
  }

  delete(telegramId: number): void {
    this.entries.delete(telegramId);
  }
}

/** Synchronises the Telegram user with the API (or cache) and attaches lang / t / account. */
export async function syncAccount(ctx: BotContext, deps: BotDeps, cache: AccountCache, force: boolean): Promise<void> {
  const from = ctx.from;
  if (!from || from.is_bot) return;
  let account = force ? null : cache.get(from.id);
  if (!account) {
    try {
      account = await deps.api.syncUser({
        id: from.id,
        first_name: from.first_name,
        last_name: from.last_name,
        username: from.username,
        language_code: from.language_code,
      });
      cache.set(from.id, account);
    } catch (err) {
      deps.logger.warn({ err, telegramId: from.id }, 'user sync failed; continuing with Telegram language');
      account = cache.get(from.id);
    }
  }
  ctx.account = account;
  setLanguage(ctx, account?.language ?? languageFromTelegram(from.language_code, deps.config.DEFAULT_LANGUAGE));
}

export function setLanguage(ctx: BotContext, lang: Language): void {
  ctx.lang = lang;
  ctx.t = translator(lang);
}

export function userContext(deps: BotDeps, cache: AccountCache): MiddlewareFn<BotContext> {
  return async (ctx, next) => {
    // Defaults first so even error paths can translate.
    setLanguage(ctx, languageFromTelegram(ctx.from?.language_code, deps.config.DEFAULT_LANGUAGE));
    ctx.account = null;
    // Membership updates and group traffic do not need an account.
    if (ctx.chat?.type === 'private' && !ctx.myChatMember) {
      // /start always refreshes (it also clears the "bot blocked" flag server-side).
      const isStart = ctx.message?.text?.startsWith('/start') ?? false;
      await syncAccount(ctx, deps, cache, isStart);
    }
    await next();
  };
}
