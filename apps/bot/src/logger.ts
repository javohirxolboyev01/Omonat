import pino, { type Logger } from 'pino';

export function createLogger(level: string): Logger {
  return pino({
    level,
    base: { service: 'topdim-bot' },
    // Never log the bot token or the internal API token, even if they end up inside an error object.
    redact: {
      paths: ['token', '*.token', 'config.TELEGRAM_BOT_TOKEN', 'config.INTERNAL_API_TOKEN', 'headers["x-internal-token"]'],
      censor: '[redacted]',
    },
    hooks: {
      logMethod(args, method) {
        method.apply(
          this,
          args.map((a) => (typeof a === 'string' ? scrubToken(a) : a)) as Parameters<typeof method>,
        );
      },
    },
    formatters: {
      log(obj) {
        if (obj.err instanceof Error) {
          const e = obj.err;
          return { ...obj, err: { type: e.name, message: scrubToken(e.message), stack: e.stack && scrubToken(e.stack) } };
        }
        return obj;
      },
    },
  });
}

/** Telegram API URLs embed the token (/bot<token>/method); strip it from any text. */
export function scrubToken(text: string): string {
  return text.replace(/bot\d+:[A-Za-z0-9_-]+/g, 'bot[redacted]').replace(/\b\d{6,}:[A-Za-z0-9_-]{30,}\b/g, '[redacted]');
}
