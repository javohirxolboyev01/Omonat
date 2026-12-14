import { describe, expect, it } from 'vitest';
import { dictionaries } from '../src/i18n';
import { TokenBucketLimiter } from '../src/middleware/rate-limit';
import { commandUpdate, makeHarness } from './harness';

describe('TokenBucketLimiter', () => {
  it('allows a burst, warns once, then stays silent until refilled', () => {
    let now = 0;
    const l = new TokenBucketLimiter({ capacity: 3, refill: 3, intervalMs: 3000, now: () => now });
    expect([l.take(1), l.take(1), l.take(1)]).toEqual(['ok', 'ok', 'ok']);
    expect(l.take(1)).toBe('limited');
    expect(l.take(1)).toBe('silent');
    expect(l.take(2)).toBe('ok'); // independent per user
    now += 1000; // +1 token
    expect(l.take(1)).toBe('ok');
    expect(l.take(1)).toBe('limited');
  });

  it('bounds memory by evicting the least recently seen users', () => {
    const l = new TokenBucketLimiter({ capacity: 1, refill: 1, intervalMs: 1000, maxKeys: 2 });
    l.take(1);
    l.take(2);
    l.take(3);
    expect(l.size).toBe(2);
  });
});

describe('rate limit middleware', () => {
  it('stops a flooding user before reaching the API', async () => {
    const limiter = new TokenBucketLimiter({ capacity: 2, refill: 2, intervalMs: 60_000 });
    const h = makeHarness({ botOptions: { limiter } });
    for (let i = 0; i < 5; i++) await h.bot.handleUpdate(commandUpdate('/start'));
    expect(h.api.syncUser).toHaveBeenCalledTimes(2);
    const texts = h.sent().map((c) => c.payload.text);
    expect(texts.filter((t) => t === dictionaries['uz-Latn']['error.rateLimited'])).toHaveLength(1);
    expect(texts).toHaveLength(3);
  });
});
