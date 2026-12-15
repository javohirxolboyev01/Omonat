import { z } from 'zod';
import { LANGUAGES } from '@omonat/constants';

/**
 * Environment schema. The API refuses to start with an invalid configuration
 * and reports every problem at once (values are never printed).
 */
const bool = z
  .enum(['true', 'false', '1', '0', ''])
  .default('false')
  .transform((v) => v === 'true' || v === '1');

const secret = (name: string) => z.string().min(32, { message: `${name} must be at least 32 characters` });

export const envSchema = z
  .object({
    NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
    LOG_LEVEL: z.enum(['fatal', 'error', 'warn', 'info', 'debug', 'trace', 'silent']).default('info'),
    DEFAULT_LANGUAGE: z.enum(LANGUAGES).default('uz-Latn'),

    API_PORT: z.coerce.number().int().min(1).max(65535).default(3000),
    API_PUBLIC_URL: z.url(),
    CORS_ORIGINS: z.string().default(''),
    TRUST_PROXY_HOPS: z.coerce.number().int().min(0).max(5).default(0),
    WORKERS_ENABLED: bool,

    DATABASE_URL: z.string().min(1),

    JWT_ACCESS_SECRET: secret('JWT_ACCESS_SECRET'),
    JWT_ACCESS_TTL_SECONDS: z.coerce.number().int().min(60).max(3600).default(900),
    REFRESH_TOKEN_TTL_DAYS: z.coerce.number().int().min(1).max(90).default(30),
    TELEGRAM_INIT_DATA_MAX_AGE_SECONDS: z.coerce.number().int().min(60).max(7 * 86400).default(86400),
    INTERNAL_API_TOKEN: secret('INTERNAL_API_TOKEN'),

    TELEGRAM_BOT_TOKEN: z.string().regex(/^\d+:[A-Za-z0-9_-]+$/, { message: 'has an invalid format' }),
    TELEGRAM_BOT_USERNAME: z.string().min(1),
    TELEGRAM_MINI_APP_SHORT_NAME: z.string().default('app'),
    TELEGRAM_API_BASE_URL: z.url().default('https://api.telegram.org'),
    TELEGRAM_STORAGE_CHAT_ID: z.string().regex(/^-?\d+$/),
    WEB_APP_URL: z.url(),

    MEDIA_URL_SECRET: secret('MEDIA_URL_SECRET'),
    MEDIA_URL_TTL_SECONDS: z.coerce.number().int().min(300).max(7 * 86400).default(21600),
    MEDIA_MAX_FILE_SIZE_BYTES: z.coerce.number().int().min(10_000).max(10 * 1024 * 1024).default(8 * 1024 * 1024),
    MEDIA_MAX_IMAGES_PER_LISTING: z.coerce.number().int().min(1).max(10).default(6),

    /** Card that receives the 5,000 UZS publication fee (manual transfer, admin-confirmed). */
    PAYMENT_CARD_NUMBER: z
      .string()
      .default('')
      .transform((v) => v.replace(/\s+/g, ''))
      .refine((v) => v === '' || /^\d{16}$/.test(v), { message: 'must be 16 digits' }),
    PAYMENT_CARD_HOLDER: z.string().default(''),
    PAYMENT_CARD_BANK: z.string().default(''),
    SANDBOX_PAYMENTS_ENABLED: bool,
  })
  .superRefine((env, ctx) => {
    if (env.NODE_ENV === 'production' && env.SANDBOX_PAYMENTS_ENABLED) {
      ctx.addIssue({ code: 'custom', path: ['SANDBOX_PAYMENTS_ENABLED'], message: 'must be false in production' });
    }
    if (env.PAYMENT_CARD_NUMBER && !env.PAYMENT_CARD_HOLDER) {
      ctx.addIssue({ code: 'custom', path: ['PAYMENT_CARD_HOLDER'], message: 'is required when PAYMENT_CARD_NUMBER is set' });
    }
    if (env.NODE_ENV === 'production' && !env.API_PUBLIC_URL.startsWith('https://')) {
      ctx.addIssue({ code: 'custom', path: ['API_PUBLIC_URL'], message: 'must use https in production' });
    }
  });

export type Env = z.infer<typeof envSchema>;

export function validateEnv(raw: Record<string, unknown>): Env {
  const result = envSchema.safeParse(raw);
  if (!result.success) {
    const problems = result.error.issues.map((i) => `  - ${i.path.join('.') || '(root)'}: ${i.message}`).join('\n');
    throw new Error(`Invalid environment configuration:\n${problems}`);
  }
  return result.data;
}
