import type { Server } from 'node:http';
import { setDefaultResultOrder } from 'node:dns';
import { setDefaultAutoSelectFamily } from 'node:net';
import { ALLOWED_UPDATES, configureBotProfile, createBot } from './bot';
import { HttpInternalApi } from './api-client';
import { loadConfig, loadDevEnv } from './config';
import { createLogger } from './logger';
import { createWebhookServer, WEBHOOK_PATH } from './webhook-server';

// Telegram over IPv6 is slow/unstable on some networks (uploads took 10s+ vs ~1s over IPv4): prefer IPv4.
setDefaultResultOrder('ipv4first');
setDefaultAutoSelectFamily(false);

async function main(): Promise<void> {
  loadDevEnv();
  let config;
  try {
    config = loadConfig();
  } catch (e) {
    console.error((e as Error).message);
    process.exit(1);
  }
  const logger = createLogger(config.LOG_LEVEL);
  const api = new HttpInternalApi({ baseUrl: config.API_INTERNAL_URL, token: config.INTERNAL_API_TOKEN });
  const deps = { config, api, logger };
  const bot = createBot(deps);

  await bot.init();
  logger.info({ username: bot.botInfo.username, mode: config.BOT_MODE }, 'bot initialised');
  await configureBotProfile(bot, deps);

  let server: Server | null = null;
  if (config.BOT_MODE === 'webhook') {
    const secret = config.BOT_WEBHOOK_SECRET as string; // guaranteed by config validation
    server = createWebhookServer(bot, secret, logger);
    await new Promise<void>((resolve) => server!.listen(config.BOT_PORT, resolve));
    const url = new URL(config.BOT_WEBHOOK_URL as string);
    if (url.pathname === '/' || url.pathname === '') url.pathname = WEBHOOK_PATH;
    await bot.api.setWebhook(url.toString(), { secret_token: secret, allowed_updates: [...ALLOWED_UPDATES] });
    logger.info({ port: config.BOT_PORT, path: url.pathname }, 'webhook server listening');
  } else {
    await bot.api.deleteWebhook();
    void bot.start({
      allowed_updates: [...ALLOWED_UPDATES],
      onStart: () => logger.info('long polling started'),
    });
  }

  let stopping = false;
  const shutdown = async (signal: string) => {
    if (stopping) return;
    stopping = true;
    logger.info({ signal }, 'shutting down');
    const force = setTimeout(() => process.exit(1), 10_000);
    force.unref();
    try {
      if (server) await new Promise<void>((resolve) => server!.close(() => resolve()));
      else await bot.stop();
    } finally {
      process.exit(0);
    }
  };
  process.once('SIGINT', () => void shutdown('SIGINT'));
  process.once('SIGTERM', () => void shutdown('SIGTERM'));
}

main().catch((err: unknown) => {
  // Logger may not exist yet; never print the token (grammY errors can contain the API URL).
  const message = err instanceof Error ? err.message : String(err);
  console.error('Fatal:', message.replace(/bot\d+:[A-Za-z0-9_-]+/g, 'bot[redacted]'));
  process.exit(1);
});
