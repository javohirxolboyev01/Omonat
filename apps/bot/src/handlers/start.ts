import type { Composer } from 'grammy';
import { type DeepLink, parseDeepLink } from '@topdim/constants';
import type { BotContext, BotDeps } from '../context';
import { listingKeyboard, mainMenuKeyboard, singleAppKeyboard, webAppUrl } from '../keyboards';
import { HTML, replyIfRestricted } from './shared';

export function welcomeText(ctx: BotContext): string {
  const name = ctx.from?.first_name ?? '';
  return [ctx.t('start.greeting', { name }), ctx.t('start.intro'), `<i>${ctx.t('start.principles')}</i>`].join('\n\n');
}

export async function sendMainMenu(ctx: BotContext, deps: BotDeps, prefix?: string): Promise<void> {
  const text = prefix ? `${prefix}\n\n${welcomeText(ctx)}` : welcomeText(ctx);
  await ctx.reply(text, { ...HTML, reply_markup: mainMenuKeyboard(ctx.t, deps.config) });
}

async function handleDeepLink(ctx: BotContext, deps: BotDeps, link: DeepLink): Promise<void> {
  const { config } = deps;
  switch (link.kind) {
    case 'home':
      return sendMainMenu(ctx, deps);
    case 'lost':
      await ctx.reply(ctx.t('start.lostIntro'), {
        ...HTML,
        reply_markup: singleAppKeyboard(ctx.t, config, ctx.t('btn.lost'), webAppUrl(config, link)),
      });
      return;
    case 'found':
      await ctx.reply(ctx.t('start.foundIntro'), {
        ...HTML,
        reply_markup: singleAppKeyboard(ctx.t, config, ctx.t('btn.found'), webAppUrl(config, link)),
      });
      return;
    case 'search':
      await ctx.reply(ctx.t('start.searchIntro'), {
        ...HTML,
        reply_markup: singleAppKeyboard(ctx.t, config, ctx.t('btn.search'), webAppUrl(config, link)),
      });
      return;
    case 'conversation':
      await ctx.reply(ctx.t('start.conversationIntro'), {
        ...HTML,
        reply_markup: singleAppKeyboard(ctx.t, config, ctx.t('btn.openConversation'), webAppUrl(config, link)),
      });
      return;
    case 'listing': {
      let preview;
      try {
        preview = await deps.api.listingPreview(link.listingId, ctx.lang);
      } catch (err) {
        // API unreachable: still let the user open the listing; the Mini App will load it.
        deps.logger.warn({ err, listingId: link.listingId }, 'listing preview failed');
        await ctx.reply(welcomeText(ctx), { ...HTML, reply_markup: listingKeyboard(ctx.t, config, link.listingId) });
        return;
      }
      if (!preview) {
        return sendMainMenu(ctx, deps, ctx.t('start.listingUnavailable'));
      }
      await ctx.reply(
        ctx.t('start.listingIntro', {
          typeLabel: ctx.t(preview.type === 'LOST' ? 'type.LOST' : 'type.FOUND'),
          title: preview.title,
          region: preview.regionName,
        }),
        { ...HTML, reply_markup: listingKeyboard(ctx.t, config, preview.id) },
      );
      return;
    }
  }
}

export function registerStart(composer: Composer<BotContext>, deps: BotDeps): void {
  composer.command('start', async (ctx) => {
    if (await replyIfRestricted(ctx, deps)) return;
    const raw = typeof ctx.match === 'string' ? ctx.match.trim() : '';
    const link = parseDeepLink(raw || null);
    if (!link) {
      deps.logger.info({ telegramId: ctx.from?.id }, 'invalid deep link parameter');
      return sendMainMenu(ctx, deps, ctx.t('start.invalidLink'));
    }
    await handleDeepLink(ctx, deps, link);
  });
}
