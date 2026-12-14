import type { Composer } from 'grammy';
import type { BotContext, BotDeps } from '../context';
import { supportOnlyKeyboard } from '../keyboards';
import { HTML } from './shared';

export async function sendSupport(ctx: BotContext, deps: BotDeps): Promise<void> {
  await ctx.reply(ctx.t('support.text', { username: deps.config.SUPPORT_TELEGRAM_USERNAME }), {
    ...HTML,
    reply_markup: supportOnlyKeyboard(ctx.t, deps.config),
  });
}

export function registerSupport(composer: Composer<BotContext>, deps: BotDeps): void {
  composer.command('support', (ctx) => sendSupport(ctx, deps));
}
