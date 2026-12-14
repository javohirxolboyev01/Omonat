import type { Composer } from 'grammy';
import type { BotContext, BotDeps } from '../context';
import { backKeyboard } from '../keyboards';
import { HTML, pricingParams } from './shared';

export async function sendAbout(ctx: BotContext): Promise<void> {
  await ctx.reply(ctx.t('about.text', pricingParams(ctx)), { ...HTML, reply_markup: backKeyboard(ctx.t) });
}

export function registerAbout(composer: Composer<BotContext>, _deps: BotDeps): void {
  composer.command('about', (ctx) => sendAbout(ctx));
}
