/**
 * Environment for e2e tests. Values are test-only placeholders (never real secrets) and are set
 * only when missing, so a developer can still point the suite at their own configuration.
 */
const defaults: Record<string, string> = {
  NODE_ENV: 'test',
  LOG_LEVEL: 'silent',
  API_PUBLIC_URL: 'http://localhost:3000',
  DATABASE_URL: 'postgresql://topdim:topdim@localhost:5432/topdim_test',
  JWT_ACCESS_SECRET: 'test-jwt-access-secret-0123456789abcdef',
  INTERNAL_API_TOKEN: 'test-internal-api-token-0123456789abcdef',
  TELEGRAM_BOT_TOKEN: '123456:TEST-bot-token',
  TELEGRAM_BOT_USERNAME: 'topdim_test_bot',
  TELEGRAM_STORAGE_CHAT_ID: '-1001234567890',
  WEB_APP_URL: 'http://localhost:5173',
  MEDIA_URL_SECRET: 'test-media-url-secret-0123456789abcdef',
};

for (const [key, value] of Object.entries(defaults)) {
  process.env[key] ??= value;
}
