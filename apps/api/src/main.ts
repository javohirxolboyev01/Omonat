import 'reflect-metadata';
import { setDefaultResultOrder } from 'node:dns';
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

  const hops = config.get('TRUST_PROXY_HOPS');
  if (hops > 0) app.set('trust proxy', hops);
  app.disable('x-powered-by');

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
  app.get(Logger).log(`TOPDIM API listening on :${config.get('API_PORT')} (workers: ${config.get('WORKERS_ENABLED')})`);
}

bootstrap().catch((err: unknown) => {
  // Config validation errors land here before the structured logger exists.
  console.error(err instanceof Error ? err.message : err);
  process.exit(1);
});
