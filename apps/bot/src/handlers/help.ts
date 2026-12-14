import type { Composer } from 'grammy';
import type { BotContext, BotDeps } from '../context';
import { infoKeyboard } from '../keyboards';
import { HTML, pricingParams } from './shared';

export async function sendHelp(ctx: BotContext, deps: BotDeps): Promise<void> {
  await ctx.reply(ctx.t('help.text', pricingParams(ctx)), { ...HTML, reply_markup: infoKeyboard(ctx.t, deps.config) });
}

export function registerHelp(composer: Composer<BotContext>, deps: BotDeps): void {
  composer.command('help', (ctx) => sendHelp(ctx, deps));
}
