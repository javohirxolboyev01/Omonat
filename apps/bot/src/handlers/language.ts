import type { Composer } from 'grammy';
import type { BotContext, BotDeps } from '../context';
import { singleAppKeyboard, webAppUrl } from '../keyboards';
import { HTML, replyIfRestricted } from './shared';

/** Language is a profile setting stored by the API; it is changed in the Mini App settings screen. */
export function registerLanguage(composer: Composer<BotContext>, deps: BotDeps): void {
  composer.command('language', async (ctx) => {
    if (await replyIfRestricted(ctx, deps)) return;
    const url = webAppUrl(deps.config, { kind: 'home' }, '/settings');
    await ctx.reply(ctx.t('language.text'), {
      ...HTML,
      reply_markup: singleAppKeyboard(ctx.t, deps.config, ctx.t('btn.settings'), url, false),
    });
  });
}
