import type { Composer } from 'grammy';
import type { BotContext, BotDeps } from '../context';
import { sendAbout } from './about';
import { sendHelp } from './help';
import { sendPrivacy } from './privacy';
import { replyIfRestricted } from './shared';
import { sendMainMenu } from './start';
import { sendSupport } from './support';

export const CALLBACKS = ['help', 'about', 'privacy', 'support', 'menu'] as const;

export function registerCallbacks(composer: Composer<BotContext>, deps: BotDeps): void {
  composer.callbackQuery('help', async (ctx) => {
    await ctx.answerCallbackQuery();
    await sendHelp(ctx, deps);
  });
  composer.callbackQuery('about', async (ctx) => {
    await ctx.answerCallbackQuery();
    await sendAbout(ctx);
  });
  composer.callbackQuery('privacy', async (ctx) => {
    await ctx.answerCallbackQuery();
    await sendPrivacy(ctx, deps);
  });
  composer.callbackQuery('support', async (ctx) => {
    await ctx.answerCallbackQuery();
    await sendSupport(ctx, deps);
  });
  composer.callbackQuery('menu', async (ctx) => {
    await ctx.answerCallbackQuery();
    if (await replyIfRestricted(ctx, deps)) return;
    await sendMainMenu(ctx, deps);
  });
  // Unknown / stale buttons: always answer so the client stops showing a spinner.
  composer.on('callback_query', (ctx) => ctx.answerCallbackQuery());
}
