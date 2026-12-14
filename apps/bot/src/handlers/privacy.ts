import type { Composer } from 'grammy';
import type { BotContext, BotDeps } from '../context';
import { singleAppKeyboard, webAppUrl } from '../keyboards';
import { HTML } from './shared';

export async function sendPrivacy(ctx: BotContext, deps: BotDeps): Promise<void> {
  const text = ctx.t('privacy.text', { username: deps.config.SUPPORT_TELEGRAM_USERNAME });
  // Suspended users still deserve the privacy summary, but without Mini App buttons.
  if (ctx.account?.status === 'SUSPENDED') {
    await ctx.reply(text, HTML);
    return;
  }
  const url = webAppUrl(deps.config, { kind: 'home' }, '/policies/privacy');
  await ctx.reply(text, { ...HTML, reply_markup: singleAppKeyboard(ctx.t, deps.config, ctx.t('btn.privacy'), url, false) });
}

export function registerPrivacy(composer: Composer<BotContext>, deps: BotDeps): void {
  composer.command('privacy', (ctx) => sendPrivacy(ctx, deps));
}
