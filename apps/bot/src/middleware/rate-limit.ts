import type { MiddlewareFn } from 'grammy';
import type { BotContext } from '../context';

export interface RateLimiterOptions {
  /** Bucket size (burst). */
  capacity: number;
  /** Tokens added back per `intervalMs`. */
  refill: number;
  intervalMs: number;
  /** Bound on tracked users; the oldest entries are evicted first. */
  maxKeys?: number;
  now?: () => number;
}

interface Bucket {
  tokens: number;
  updatedAt: number;
  warned: boolean;
}

/** In-memory token bucket per Telegram user. Single-process by design: the bot runs as one instance. */
export class TokenBucketLimiter {
  private readonly buckets = new Map<number, Bucket>();
  private readonly now: () => number;

  constructor(private readonly opts: RateLimiterOptions) {
    this.now = opts.now ?? Date.now;
  }

  /** Returns 'ok', 'limited' (first rejection in a streak — tell the user once) or 'silent'. */
  take(key: number): 'ok' | 'limited' | 'silent' {
    const now = this.now();
    let b = this.buckets.get(key);
    if (b) {
      this.buckets.delete(key); // re-insert to keep Map order = recency
      const elapsed = now - b.updatedAt;
      b.tokens = Math.min(this.opts.capacity, b.tokens + (elapsed / this.opts.intervalMs) * this.opts.refill);
      b.updatedAt = now;
    } else {
      b = { tokens: this.opts.capacity, updatedAt: now, warned: false };
    }
    this.buckets.set(key, b);
    this.evict();
    if (b.tokens >= 1) {
      b.tokens -= 1;
      b.warned = false;
      return 'ok';
    }
    if (b.warned) return 'silent';
    b.warned = true;
    return 'limited';
  }

  get size(): number {
    return this.buckets.size;
  }

  private evict(): void {
    const max = this.opts.maxKeys ?? 50_000;
    while (this.buckets.size > max) {
      const oldest = this.buckets.keys().next().value;
      if (oldest === undefined) break;
      this.buckets.delete(oldest);
    }
  }
}

export function rateLimit(limiter: TokenBucketLimiter): MiddlewareFn<BotContext> {
  return async (ctx, next) => {
    const userId = ctx.from?.id;
    // my_chat_member updates are not user actions; never drop them.
    if (!userId || ctx.myChatMember) return next();
    const verdict = limiter.take(userId);
    if (verdict === 'ok') return next();
    if (verdict === 'limited') {
      if (ctx.callbackQuery) await ctx.answerCallbackQuery({ text: ctx.t('error.rateLimited') });
      else if (ctx.chat?.type === 'private') await ctx.reply(ctx.t('error.rateLimited'));
    } else if (ctx.callbackQuery) {
      await ctx.answerCallbackQuery();
    }
  };
}
