import { Bot, type BotConfig as GrammyBotConfig, type BotError, GrammyError, HttpError } from 'grammy';
import { type Language, languageFromTelegram } from '@topdim/constants';
import type { LanguageCode } from 'grammy/types';
import type { BotContext, BotDeps } from './context';
import { registerAbout } from './handlers/about';
import { registerCallbacks } from './handlers/callbacks';
import { registerChatMember } from './handlers/chat-member';
import { registerHelp } from './handlers/help';
import { registerLanguage } from './handlers/language';
import { registerPhone } from './handlers/phone';
import { registerPrivacy } from './handlers/privacy';
import { registerStart } from './handlers/start';
import { registerSupport } from './handlers/support';
import { translator } from './i18n';
import { canUseWebApp } from './keyboards';
import { rateLimit, TokenBucketLimiter } from './middleware/rate-limit';
import { AccountCache, setLanguage, userContext } from './middleware/user-context';

export const ALLOWED_UPDATES = ['message', 'callback_query', 'my_chat_member'] as const;

export interface CreateBotOptions {
  grammy?: GrammyBotConfig<BotContext>;
  limiter?: TokenBucketLimiter;
  cache?: AccountCache;
}

export function createBot(deps: BotDeps, options: CreateBotOptions = {}): Bot<BotContext> {
  const { config, logger } = deps;
  const bot = new Bot<BotContext>(config.TELEGRAM_BOT_TOKEN, {
    ...options.grammy,
    client: {
      ...(config.TELEGRAM_API_BASE_URL ? { apiRoot: config.TELEGRAM_API_BASE_URL } : {}),
      ...options.grammy?.client,
    },
  });
  const cache = options.cache ?? new AccountCache();
  const limiter = options.limiter ?? new TokenBucketLimiter({ capacity: 20, refill: 20, intervalMs: 10_000 });

  const handleError = async (err: BotError<BotContext>) => {
    const e = err.error;
    const updateId = err.ctx.update.update_id;
    if (e instanceof GrammyError) {
      logger.error({ updateId, method: e.method, code: e.error_code, description: e.description }, 'telegram api error');
    } else if (e instanceof HttpError) {
      logger.error({ updateId, err: e.error }, 'telegram network error');
    } else {
      logger.error({ updateId, err: e }, 'unhandled error in update handler');
    }
    try {
      if (err.ctx.callbackQuery) await err.ctx.answerCallbackQuery();
      else if (err.ctx.chat?.type === 'private') {
        const t = err.ctx.t ?? translator(config.DEFAULT_LANGUAGE);
        await err.ctx.reply(t('error.generic'));
      }
    } catch {
      // Nothing more we can do; already logged.
    }
  };

  // Every handler runs inside an error boundary: in both polling and webhook mode a failing
  // handler is logged and answered, and never makes Telegram redeliver the update.
  const root = bot.errorBoundary(handleError);

  // 1. Language defaults (so even rate-limit replies are translated), 2. rate limit before any API call, 3. account sync.
  root.use((ctx, next) => {
    setLanguage(ctx, languageFromTelegram(ctx.from?.language_code, config.DEFAULT_LANGUAGE));
    ctx.account = null;
    return next();
  });
  root.use(rateLimit(limiter));
  root.use(userContext(deps, cache));

  // Membership updates arrive for any chat type; everything else is private-chat only.
  registerChatMember(root, deps, cache);
  // Plain (non-narrowing) filter so handlers can share the BotContext type.
  const pm = root.filter((ctx) => ctx.chat?.type === 'private');
  registerStart(pm, deps);
  registerHelp(pm, deps);
  registerAbout(pm, deps);
  registerSupport(pm, deps);
  registerPrivacy(pm, deps);
  registerLanguage(pm, deps);
  registerPhone(pm, deps);
  registerCallbacks(root, deps);

  // Last resort for errors outside the boundary (e.g. in polling internals).
  bot.catch(handleError);

  return bot;
}

/** Commands per Telegram language_code; the default list uses DEFAULT_LANGUAGE. */
const COMMANDS = ['start', 'help', 'about', 'support', 'privacy', 'language', 'phone'] as const;

export function commandsFor(lang: Language) {
  const t = translator(lang);
  return COMMANDS.map((command) => ({ command, description: t(`command.${command}`) }));
}

/** One-time setup on startup: commands and the chat menu button. Failures are logged, not fatal. */
export async function configureBotProfile(bot: Bot<BotContext>, deps: BotDeps): Promise<void> {
  const { config, logger } = deps;
  const perCode: Array<[LanguageCode, Language]> = [
    ['uz', 'uz-Latn'],
    ['ru', 'ru'],
    ['en', 'en'],
  ];
  try {
    await bot.api.setMyCommands(commandsFor(config.DEFAULT_LANGUAGE));
    for (const [code, lang] of perCode) {
      await bot.api.setMyCommands(commandsFor(lang), { language_code: code });
    }
  } catch (err) {
    logger.warn({ err }, 'setMyCommands failed');
  }
  if (!canUseWebApp(config)) {
    logger.warn('WEB_APP_URL is not https: Telegram will not open it as a Mini App. Using plain URL buttons (development only).');
    return;
  }
  try {
    await bot.api.setChatMenuButton({
      menu_button: { type: 'web_app', text: translator(config.DEFAULT_LANGUAGE)('menu.button'), web_app: { url: config.WEB_APP_URL } },
    });
  } catch (err) {
    logger.warn({ err }, 'setChatMenuButton failed');
  }
}
