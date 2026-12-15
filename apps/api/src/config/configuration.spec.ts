import { validateEnv } from './configuration';

const base = {
  API_PUBLIC_URL: 'http://localhost:3000',
  DATABASE_URL: 'postgresql://u:p@localhost:5432/db',
  JWT_ACCESS_SECRET: 'a'.repeat(32),
  INTERNAL_API_TOKEN: 'b'.repeat(32),
  TELEGRAM_BOT_TOKEN: '123456:ABC-def_ghi',
  TELEGRAM_BOT_USERNAME: 'topdim_bot',
  TELEGRAM_STORAGE_CHAT_ID: '-1001234567890',
  WEB_APP_URL: 'http://localhost:5173',
  MEDIA_URL_SECRET: 'c'.repeat(32),
};

describe('validateEnv', () => {
  it('accepts a minimal valid configuration and applies defaults', () => {
    const env = validateEnv(base);
    expect(env.NODE_ENV).toBe('development');
    expect(env.API_PORT).toBe(3000);
    expect(env.DEFAULT_LANGUAGE).toBe('uz-Latn');
    expect(env.WORKERS_ENABLED).toBe(false);
    expect(env.SANDBOX_PAYMENTS_ENABLED).toBe(false);
  });

  it('coerces numbers and booleans from strings', () => {
    const env = validateEnv({ ...base, API_PORT: '8080', WORKERS_ENABLED: '1', SANDBOX_PAYMENTS_ENABLED: 'true' });
    expect(env.API_PORT).toBe(8080);
    expect(env.WORKERS_ENABLED).toBe(true);
    expect(env.SANDBOX_PAYMENTS_ENABLED).toBe(true);
  });

  it('normalizes the payment card number and requires a holder', () => {
    expect(() => validateEnv({ ...base, PAYMENT_CARD_NUMBER: '8600 1234 5678 9012' })).toThrow(/PAYMENT_CARD_HOLDER/);
    const env = validateEnv({ ...base, PAYMENT_CARD_NUMBER: '8600 1234 5678 9012', PAYMENT_CARD_HOLDER: 'Omonat' });
    expect(env.PAYMENT_CARD_NUMBER).toBe('8600123456789012');
    expect(() => validateEnv({ ...base, PAYMENT_CARD_NUMBER: '1234', PAYMENT_CARD_HOLDER: 'X' })).toThrow(/16 digits/);
  });

  it('enforces production safety rules', () => {
    const prod = { ...base, NODE_ENV: 'production', API_PUBLIC_URL: 'https://api.topdim.uz' };
    expect(() => validateEnv(prod)).not.toThrow();
    expect(() => validateEnv({ ...prod, API_PUBLIC_URL: 'http://api.topdim.uz' })).toThrow(/must use https/);
    expect(() => validateEnv({ ...prod, SANDBOX_PAYMENTS_ENABLED: 'true' })).toThrow(/must be false in production/);
  });

  it('reports every problem at once without leaking values', () => {
    const leaked = 'short-secret-value';
    let message = '';
    try {
      validateEnv({ ...base, JWT_ACCESS_SECRET: leaked, TELEGRAM_BOT_TOKEN: 'bad', DATABASE_URL: undefined });
    } catch (e) {
      message = (e as Error).message;
    }
    expect(message).toContain('JWT_ACCESS_SECRET');
    expect(message).toContain('TELEGRAM_BOT_TOKEN');
    expect(message).toContain('DATABASE_URL');
    expect(message).not.toContain(leaked);
  });
});
