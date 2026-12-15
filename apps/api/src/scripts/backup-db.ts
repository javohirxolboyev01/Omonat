/* eslint-disable no-console */
/**
 * Dumps the Postgres database (pg_dump, gzip) and uploads it to the private Telegram storage channel.
 * Run: pnpm db:backup
 * Needs pg_dump on PATH. Telegram bots can upload files up to 50 MB.
 */
import { spawn } from 'node:child_process';
import { gzipSync } from 'node:zlib';

for (const f of ['.env', '../../.env']) {
  try {
    process.loadEnvFile(f);
  } catch {
    /* file missing: fine */
  }
}

const { DATABASE_URL, TELEGRAM_BOT_TOKEN, TELEGRAM_STORAGE_CHAT_ID } = process.env;
const API = process.env.TELEGRAM_API_BASE_URL ?? 'https://api.telegram.org';
const MAX_BYTES = 49 * 1024 * 1024;

function dump(url: string): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    // pg_dump does not understand Prisma's ?schema=... query parameter.
    const clean = url.replace(/\?.*$/, '');
    const p = spawn('pg_dump', ['--no-owner', '--no-privileges', clean]);
    const out: Buffer[] = [];
    let err = '';
    p.stdout.on('data', (c: Buffer) => out.push(c));
    p.stderr.on('data', (c: Buffer) => (err += c.toString()));
    p.on('error', reject);
    p.on('close', (code) => (code === 0 ? resolve(Buffer.concat(out)) : reject(new Error(`pg_dump exit ${code}: ${err}`))));
  });
}

async function main() {
  if (!DATABASE_URL || !TELEGRAM_BOT_TOKEN || !TELEGRAM_STORAGE_CHAT_ID) {
    throw new Error('DATABASE_URL, TELEGRAM_BOT_TOKEN and TELEGRAM_STORAGE_CHAT_ID must be set');
  }
  const gz = gzipSync(await dump(DATABASE_URL));
  if (gz.length > MAX_BYTES) throw new Error(`Backup is ${(gz.length / 1048576).toFixed(1)} MB, over the 50 MB Telegram limit`);

  const stamp = new Date().toISOString().replace(/[:T]/g, '-').slice(0, 16);
  const filename = `omonat-backup-${stamp}.sql.gz`;
  const form = new FormData();
  form.set('chat_id', TELEGRAM_STORAGE_CHAT_ID);
  form.set('caption', `DB backup ${stamp} (${(gz.length / 1024).toFixed(0)} KB)`);
  form.set('document', new Blob([new Uint8Array(gz)], { type: 'application/gzip' }), filename);

  const res = await fetch(`${API}/bot${TELEGRAM_BOT_TOKEN}/sendDocument`, { method: 'POST', body: form });
  const body = (await res.json()) as { ok: boolean; description?: string };
  if (!body.ok) throw new Error(`Telegram: ${body.description ?? res.status}`);
  console.log(`Backup uploaded: ${filename} (${(gz.length / 1024).toFixed(0)} KB)`);
}

main().catch((e: unknown) => {
  console.error(e instanceof Error ? e.message : e);
  process.exitCode = 1;
});
