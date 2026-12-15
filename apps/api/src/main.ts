import 'reflect-metadata';
import { setDefaultResultOrder } from 'node:dns';
import { existsSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { setDefaultAutoSelectFamily } from 'node:net';
import { RequestMethod, VersioningType } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import type { NestExpressApplication } from '@nestjs/platform-express';
import helmet from 'helmet';
import { Logger } from 'nestjs-pino';
import { AppModule } from './app.module';
import { AppConfig } from './config/app-config.service';

// Telegram over IPv6 is slow/unstable on some networks (uploads took 10s+ vs ~1s over IPv4): prefer IPv4.
setDefaultResultOrder('ipv4first');
setDefaultAutoSelectFamily(false);

async function bootstrap(): Promise<void> {
  const app = await NestFactory.create<NestExpressApplication>(AppModule, {
    bufferLogs: true,
    // JSON bodies are small; media uploads go through multer with its own size limit.
    bodyParser: false,
  });
  app.useLogger(app.get(Logger));
  const config = app.get(AppConfig);

  app.useBodyParser('json', { limit: '256kb' });
  app.useBodyParser('urlencoded', { extended: false, limit: '64kb' });
  // Photo pieces for chunked uploads (PUT /media/chunks/:uploadId/:index).
  app.useBodyParser('raw', { type: 'application/octet-stream', limit: '64kb' });

  const hops = config.get('TRUST_PROXY_HOPS');
  if (hops > 0) app.set('trust proxy', hops);
  app.disable('x-powered-by');

  serveWebApp(app);

  app.use(
    helmet({
      // The API serves JSON and images only.
      contentSecurityPolicy: { directives: { defaultSrc: ["'none'"], frameAncestors: ["'none'"] } },
      crossOriginResourcePolicy: { policy: 'cross-origin' },
    }),
  );

  // Only the Mini App origin(s) may call the API from a browser. The bot calls server-to-server.
  const origins = config.corsOrigins.length ? config.corsOrigins : [new URL(config.get('WEB_APP_URL')).origin];
  app.enableCors({
    origin: origins,
    methods: ['GET', 'POST', 'PATCH', 'PUT', 'DELETE'],
    allowedHeaders: ['Authorization', 'Content-Type', 'Accept-Language', 'X-Request-Id', 'Idempotency-Key'],
    exposedHeaders: ['X-Request-Id', 'Retry-After'],
    maxAge: 600,
  });

  app.setGlobalPrefix('api', { exclude: [{ path: '/', method: RequestMethod.GET }] });
  app.enableVersioning({ type: VersioningType.URI, defaultVersion: '1' });

  app.enableShutdownHooks();
  await app.listen(config.get('API_PORT'), '0.0.0.0');
  app.get(Logger).log(`Omonat API listening on :${config.get('API_PORT')} (workers: ${config.get('WORKERS_ENABLED')})`);
}

/**
 * In production the Mini App (apps/web/dist) is served by this process, so the whole product runs
 * on one domain and the web calls the API same-origin. Registered before helmet: the API's strict
 * CSP would block the page's scripts. Skipped when the web build is absent (local dev uses Vite).
 */
function serveWebApp(app: NestExpressApplication): void {
  const dist = resolve(__dirname, '../../web/dist');
  const indexHtml = join(dist, 'index.html');
  if (!existsSync(indexHtml)) return;

  app.useStaticAssets(dist, {
    index: false,
    setHeaders: (res, path) => {
      // Vite puts content-hashed files in /assets; everything else may change between deploys.
      res.setHeader('Cache-Control', path.includes('/assets/') ? 'public, max-age=31536000, immutable' : 'public, max-age=3600');
    },
  });
  // Client-side routes: any other GET outside /api gets the SPA shell.
  app.use((req: { method: string; path: string }, res: { setHeader(k: string, v: string): void; sendFile(p: string): void }, next: () => void) => {
    if ((req.method !== 'GET' && req.method !== 'HEAD') || req.path.startsWith('/api')) return next();
    res.setHeader('Cache-Control', 'no-cache');
    res.sendFile(indexHtml);
  });
}

bootstrap().catch((err: unknown) => {
  // Config validation errors land here before the structured logger exists.
  console.error(err instanceof Error ? err.message : err);
  process.exit(1);
});
