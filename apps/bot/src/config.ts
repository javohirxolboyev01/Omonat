import { existsSync } from 'node:fs';
import { resolve } from 'node:path';
import { z } from 'zod';
import { LANGUAGES } from '@topdim/constants';

/** Load the monorepo root .env in development (no dotenv dependency). Real env vars win. */
export function loadDevEnv(): void {
  if (process.env.NODE_ENV === 'production') return;
  for (const candidate of [resolve(__dirname, '../../../.env'), resolve(process.cwd(), '.env')]) {
    if (existsSync(candidate)) {
      process.loadEnvFile(candidate);
      return;
    }
  }
}

const httpUrl = z.url({ protocol: /^https?$/ });

const schema = z
  .object({
    NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
    LOG_LEVEL: z.enum(['fatal', 'error', 'warn', 'info', 'debug', 'trace', 'silent']).default('info'),
    DEFAULT_LANGUAGE: z.enum(LANGUAGES).default('uz-Latn'),
    TELEGRAM_BOT_TOKEN: z.string().regex(/^\d+:[A-Za-z0-9_-]{20,}$/, 'must look like 123456:ABC...'),
    TELEGRAM_BOT_USERNAME: z.string().regex(/^[A-Za-z0-9_]{5,32}$/),
    TELEGRAM_MINI_APP_SHORT_NAME: z.string().regex(/^[A-Za-z0-9_]{3,30}$/).default('app'),
    TELEGRAM_API_BASE_URL: httpUrl.optional(),
    WEB_APP_URL: httpUrl,
    BOT_MODE: z.enum(['polling', 'webhook']).default('polling'),
    BOT_PORT: z.coerce.number().int().min(1).max(65535).default(3001),
    BOT_WEBHOOK_URL: httpUrl.optional(),
    BOT_WEBHOOK_SECRET: z.string().regex(/^[A-Za-z0-9_-]{16,256}$/).optional(),
    API_INTERNAL_URL: httpUrl,
    INTERNAL_API_TOKEN: z.string().min(24),
    SUPPORT_TELEGRAM_USERNAME: z.string().regex(/^[A-Za-z0-9_]{5,32}$/),
  })
  .superRefine((v, ctx) => {
    if (v.BOT_MODE === 'webhook') {
      if (!v.BOT_WEBHOOK_URL?.startsWith('https://')) {
        ctx.addIssue({ code: 'custom', path: ['BOT_WEBHOOK_URL'], message: 'required (https) in webhook mode' });
      }
      if (!v.BOT_WEBHOOK_SECRET) {
        ctx.addIssue({ code: 'custom', path: ['BOT_WEBHOOK_SECRET'], message: 'required in webhook mode' });
      }
    }
    if (v.NODE_ENV === 'production' && !v.WEB_APP_URL.startsWith('https://')) {
      ctx.addIssue({ code: 'custom', path: ['WEB_APP_URL'], message: 'Telegram requires https for Mini Apps' });
    }
  });

export type BotConfig = z.infer<typeof schema>;

/** Validates the environment. Throws one error listing every problem (never echoes values). */
export function loadConfig(env: NodeJS.ProcessEnv = process.env): BotConfig {
  const blankToUndefined = Object.fromEntries(Object.entries(env).map(([k, v]) => [k, v === '' ? undefined : v]));
  const parsed = schema.safeParse(blankToUndefined);
  if (!parsed.success) {
    const lines = parsed.error.issues.map((i) => `  - ${i.path.join('.') || '(root)'}: ${i.message}`);
    throw new Error(`Invalid bot configuration:\n${lines.join('\n')}`);
  }
  const cfg = parsed.data;
  return { ...cfg, WEB_APP_URL: cfg.WEB_APP_URL.replace(/\/+$/, ''), API_INTERNAL_URL: cfg.API_INTERNAL_URL.replace(/\/+$/, '') };
}
