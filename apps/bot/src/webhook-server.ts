import { createServer, type Server } from 'node:http';
import { type Bot, webhookCallback } from 'grammy';
import type { Logger } from 'pino';
import type { BotContext } from './context';

export const WEBHOOK_PATH = '/telegram/webhook';

/**
 * Minimal HTTP server for production webhook mode.
 *  POST /telegram/webhook — Telegram updates (rejected unless X-Telegram-Bot-Api-Secret-Token matches)
 *  GET  /health           — liveness probe
 */
export function createWebhookServer(bot: Bot<BotContext>, secretToken: string, logger: Logger): Server {
  const handle = webhookCallback(bot, 'http', { secretToken, onTimeout: 'return', timeoutMilliseconds: 9_000 });
  return createServer((req, res) => {
    const path = (req.url ?? '').split('?')[0];
    if (req.method === 'GET' && path === '/health') {
      res.writeHead(200, { 'Content-Type': 'application/json' }).end('{"status":"ok"}');
      return;
    }
    if (req.method === 'POST' && path === WEBHOOK_PATH) {
      handle(req, res).catch((err: unknown) => {
        logger.error({ err }, 'webhook handler failed');
        if (!res.headersSent) res.writeHead(500).end();
      });
      return;
    }
    res.writeHead(404).end();
  });
}
