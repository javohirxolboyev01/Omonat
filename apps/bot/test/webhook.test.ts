import type { AddressInfo } from 'node:net';
import pino from 'pino';
import { afterEach, describe, expect, it } from 'vitest';
import { createWebhookServer, WEBHOOK_PATH } from '../src/webhook-server';
import { commandUpdate, makeHarness } from './harness';

const SECRET = 'webhook-secret-0123456789';
let close: (() => Promise<void>) | null = null;

async function start() {
  const h = makeHarness();
  const server = createWebhookServer(h.bot, SECRET, pino({ level: 'silent' }));
  await new Promise<void>((r) => server.listen(0, '127.0.0.1', r));
  close = () => new Promise((r) => server.close(() => r()));
  const { port } = server.address() as AddressInfo;
  return { h, base: `http://127.0.0.1:${port}` };
}

afterEach(async () => {
  await close?.();
  close = null;
});

describe('webhook server', () => {
  it('serves /health', async () => {
    const { base } = await start();
    const res = await fetch(`${base}/health`);
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ status: 'ok' });
  });

  it('rejects updates without the secret token', async () => {
    const { h, base } = await start();
    const res = await fetch(`${base}${WEBHOOK_PATH}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Telegram-Bot-Api-Secret-Token': 'wrong' },
      body: JSON.stringify(commandUpdate('/start')),
    });
    expect(res.status).toBe(401);
    expect(h.api.syncUser).not.toHaveBeenCalled();
  });

  it('processes updates with the right secret token', async () => {
    const { h, base } = await start();
    const res = await fetch(`${base}${WEBHOOK_PATH}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Telegram-Bot-Api-Secret-Token': SECRET },
      body: JSON.stringify(commandUpdate('/start')),
    });
    expect(res.status).toBe(200);
    expect(h.api.syncUser).toHaveBeenCalledTimes(1);
    expect(h.sent()).toHaveLength(1);
  });

  it('returns 404 for other paths', async () => {
    const { base } = await start();
    expect((await fetch(`${base}/other`)).status).toBe(404);
  });
});
