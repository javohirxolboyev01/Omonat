#!/usr/bin/env node
/**
 * Renders the welcome verse images (assets/verse-uz-Latn.png, assets/verse-uz-Cyrl.png) with headless Chrome.
 * The PNGs are committed, so run this only after changing HOME_VERSE in @omonat/constants:
 *   pnpm --filter @omonat/constants build && node apps/bot/scripts/render-verse-image.mjs
 * Set CHROME to the browser binary if it is not at the default macOS path.
 */
import { execFileSync } from 'node:child_process';
import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const { HOME_VERSE } = require('@omonat/constants');

const CHROME = process.env.CHROME ?? '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const assets = join(dirname(fileURLToPath(import.meta.url)), '..', 'assets');
const work = mkdtempSync(join(tmpdir(), 'verse-'));
const W = 1280;
const H = 720;

const page = (text, source) => `<!DOCTYPE html><html><head><meta charset="utf-8"><style>
  html,body{margin:0;width:${W}px;height:${H}px;overflow:hidden}
  body{position:relative;font-family:Georgia,'Times New Roman',serif;color:#fff;
    background:linear-gradient(135deg,#0e9f6e 0%,#0b7a56 50%,#064e3b 100%)}
  .glow{position:absolute;border-radius:50%;filter:blur(60px);background:rgba(255,255,255,.12)}
  .q{position:absolute;right:40px;top:-70px;font-size:520px;line-height:1;color:rgba(255,255,255,.08)}
  .frame{position:absolute;inset:36px;border:2px solid rgba(255,255,255,.18);border-radius:36px}
  .wrap{position:absolute;inset:0;padding:96px 120px;display:flex;flex-direction:column;justify-content:center}
  .head{display:flex;align-items:center;gap:20px;color:rgba(255,255,255,.85);margin-bottom:44px}
  .line{flex:1;height:2px;background:rgba(255,255,255,.25)}
  .text{font-size:60px;line-height:1.35;font-style:italic;font-weight:500;text-shadow:0 2px 12px rgba(0,0,0,.15)}
  .src{margin-top:44px;text-align:right;font-family:system-ui,-apple-system,sans-serif;font-size:30px;
    letter-spacing:.5px;color:rgba(255,255,255,.8)}
</style></head><body>
  <div class="glow" style="width:420px;height:420px;left:-140px;bottom:-180px"></div>
  <div class="glow" style="width:300px;height:300px;right:120px;top:-160px"></div>
  <div class="q">”</div>
  <div class="frame"></div>
  <div class="wrap">
    <div class="head">
      <svg width="44" height="44" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round">
        <path d="M12 6.5C10 5 7 4.5 4 5v13c3-.5 6 0 8 1.5 2-1.5 5-2 8-1.5V5c-3-.5-6 0-8 1.5z"/><path d="M12 6.5v13"/>
      </svg>
      <div class="line"></div>
    </div>
    <div class="text">«${text}»</div>
    <div class="src">— ${source}</div>
  </div>
</body></html>`;

for (const lang of ['uz-Latn', 'uz-Cyrl']) {
  const html = join(work, `${lang}.html`);
  writeFileSync(html, page(HOME_VERSE.text[lang], HOME_VERSE.source[lang]));
  const out = join(assets, `verse-${lang}.png`);
  execFileSync(CHROME, [
    '--headless=new',
    '--disable-gpu',
    '--hide-scrollbars',
    '--force-device-scale-factor=1',
    `--window-size=${W},${H}`,
    `--screenshot=${out}`,
    `file://${html}`,
  ], { stdio: 'ignore' });
  console.log('wrote', out);
}
