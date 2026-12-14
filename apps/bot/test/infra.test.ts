import { describe, expect, it, vi } from 'vitest';
import { HttpInternalApi, InternalApiError } from '../src/api-client';
import { loadConfig } from '../src/config';
import { scrubToken } from '../src/logger';

const json = (status: number, body: unknown) =>
  new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });

describe('HttpInternalApi', () => {
  const make = (fetchImpl: typeof fetch) =>
    new HttpInternalApi({ baseUrl: 'http://api/api/v1', token: 'secret-internal', fetchImpl });

  it('sends the internal token and unwraps { data }', async () => {
    const fetchImpl = vi.fn(async () => json(200, { data: { userId: 'u', language: 'ru', status: 'ACTIVE', isNew: true } }));
    const api = make(fetchImpl as unknown as typeof fetch);
    const res = await api.syncUser({ id: 1, first_name: 'A' });
    expect(res.language).toBe('ru');
    const [url, init] = fetchImpl.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe('http://api/api/v1/internal/bot/users/sync');
    expect((init.headers as Record<string, string>)['X-Internal-Token']).toBe('secret-internal');
    expect(JSON.parse(String(init.body))).toEqual({ telegramUser: { id: 1, first_name: 'A' } });
  });

  it('retries once on 5xx, then succeeds', async () => {
    const fetchImpl = vi
      .fn()
      .mockResolvedValueOnce(json(502, {}))
      .mockResolvedValueOnce(json(200, { data: { ok: true } }));
    await make(fetchImpl).setBotStatus(1, true);
    expect(fetchImpl).toHaveBeenCalledTimes(2);
  });

  it('retries once on network error, then gives up', async () => {
    const fetchImpl = vi.fn(async () => Promise.reject(new TypeError('fetch failed')));
    await expect(make(fetchImpl as unknown as typeof fetch).saveContact(1, '+998')).rejects.toThrow('fetch failed');
    expect(fetchImpl).toHaveBeenCalledTimes(2);
  });

  it('does not retry 4xx and exposes the error code', async () => {
    const fetchImpl = vi.fn(async () => json(400, { error: { code: 'VALIDATION_FAILED', message: 'bad' } }));
    const err = await make(fetchImpl as unknown as typeof fetch).saveContact(1, 'x').catch((e: unknown) => e);
    expect(err).toBeInstanceOf(InternalApiError);
    expect((err as InternalApiError).code).toBe('VALIDATION_FAILED');
    expect(fetchImpl).toHaveBeenCalledTimes(1);
  });

  it('listingPreview returns null on 404 and sends Accept-Language', async () => {
    const fetchImpl = vi.fn(async () => json(404, { error: { code: 'LISTING_NOT_FOUND', message: 'no' } }));
    expect(await make(fetchImpl as unknown as typeof fetch).listingPreview('abc', 'uz-Cyrl')).toBeNull();
    const [url, init] = fetchImpl.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe('http://api/api/v1/internal/bot/listings/abc/preview');
    expect((init.headers as Record<string, string>)['Accept-Language']).toBe('uz-Cyrl');
  });
});

describe('config', () => {
  const valid = {
    TELEGRAM_BOT_TOKEN: '123456:ABCDEFGHIJKLMNOPQRSTUVWXYZ',
    TELEGRAM_BOT_USERNAME: 'topdim_bot',
    WEB_APP_URL: 'https://app.example.uz/',
    API_INTERNAL_URL: 'http://api:3000/api/v1/',
    INTERNAL_API_TOKEN: 'x'.repeat(32),
    SUPPORT_TELEGRAM_USERNAME: 'topdim_support',
  };

  it('accepts a valid environment and normalises trailing slashes', () => {
    const cfg = loadConfig(valid);
    expect(cfg.WEB_APP_URL).toBe('https://app.example.uz');
    expect(cfg.API_INTERNAL_URL).toBe('http://api:3000/api/v1');
    expect(cfg.BOT_MODE).toBe('polling');
  });

  it('lists every missing variable without echoing secret values', () => {
    let message = '';
    try {
      loadConfig({ TELEGRAM_BOT_TOKEN: 'not-a-token-secret-value' });
    } catch (e) {
      message = (e as Error).message;
    }
    expect(message).toContain('TELEGRAM_BOT_TOKEN');
    expect(message).toContain('WEB_APP_URL');
    expect(message).toContain('INTERNAL_API_TOKEN');
    expect(message).not.toContain('not-a-token-secret-value');
  });

  it('requires an https webhook URL and a secret in webhook mode', () => {
    expect(() => loadConfig({ ...valid, BOT_MODE: 'webhook' })).toThrow(/BOT_WEBHOOK_URL[\s\S]*BOT_WEBHOOK_SECRET/);
    expect(() =>
      loadConfig({ ...valid, BOT_MODE: 'webhook', BOT_WEBHOOK_URL: 'https://bot.example.uz/telegram/webhook', BOT_WEBHOOK_SECRET: 's'.repeat(32) }),
    ).not.toThrow();
  });

  it('treats empty strings as unset', () => {
    expect(() => loadConfig({ ...valid, TELEGRAM_API_BASE_URL: '' })).not.toThrow();
  });
});

describe('logger', () => {
  it('scrubs bot tokens from text', () => {
    expect(scrubToken('POST https://api.telegram.org/bot123456:AAH-abc_def/sendMessage failed')).toBe(
      'POST https://api.telegram.org/bot[redacted]/sendMessage failed',
    );
  });
});
