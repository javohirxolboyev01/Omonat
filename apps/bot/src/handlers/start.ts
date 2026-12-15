import { join } from 'node:path';
import { type Composer, InputFile } from 'grammy';
import { type DeepLink, type Language, parseDeepLink } from '@topdim/constants';
import type { BotContext, BotDeps } from '../context';
import { listingKeyboard, mainMenuKeyboard, singleAppKeyboard, webAppUrl } from '../keyboards';
import { HTML, replyIfRestricted } from './shared';

export function welcomeText(ctx: BotContext): string {
  const name = ctx.from?.first_name ?? '';
  return [ctx.t('start.greeting', { name }), ctx.t('start.intro'), `<i>${ctx.t('start.principles')}</i>`].join('\n\n');
}

/**
 * The main menu is sent as a photo of the Niso 4:58 verse (HOME_VERSE) with the welcome text as its caption.
 * The images are pre-rendered by scripts/render-verse-image.mjs; Russian/English users get the Latin one.
 */
const ASSETS_DIR = join(__dirname, '..', '..', 'assets');
type VerseScript = 'uz-Latn' | 'uz-Cyrl';
const verseFileIds = new Map<VerseScript, string>(); // Telegram file_id after the first upload

function verseScript(lang: Language): VerseScript {
  return lang === 'uz-Cyrl' ? 'uz-Cyrl' : 'uz-Latn';
}

export async function sendMainMenu(ctx: BotContext, deps: BotDeps, prefix?: string): Promise<void> {
  const text = prefix ? `${prefix}\n\n${welcomeText(ctx)}` : welcomeText(ctx);
  const reply_markup = mainMenuKeyboard(ctx.t, deps.config);
  const script = verseScript(ctx.lang);
  try {
    const photo = verseFileIds.get(script) ?? new InputFile(join(ASSETS_DIR, `verse-${script}.png`));
    const msg = await ctx.replyWithPhoto(photo, { caption: text, parse_mode: 'HTML', reply_markup });
    const fileId = msg.photo?.at(-1)?.file_id;
    if (fileId) verseFileIds.set(script, fileId);
  } catch (err) {
    // Never lose the menu over the picture: drop a stale file_id and fall back to plain text.
    verseFileIds.delete(script);
    deps.logger.warn({ err }, 'verse photo failed, sending text menu');
    await ctx.reply(text, { ...HTML, reply_markup });
  }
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
