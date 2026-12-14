import type { Composer } from 'grammy';
import type { BotContext, BotDeps } from '../context';
import { allTranslations } from '../i18n';
import { phoneRequestKeyboard } from '../keyboards';
import { HTML, replyIfRestricted } from './shared';

const REMOVE_KEYBOARD = { remove_keyboard: true as const };

export function registerPhone(composer: Composer<BotContext>, deps: BotDeps): void {
  composer.command('phone', async (ctx) => {
    if (await replyIfRestricted(ctx, deps)) return;
    await ctx.reply(ctx.t('phone.text'), { ...HTML, reply_markup: phoneRequestKeyboard(ctx.t) });
  });

  composer.hears(allTranslations('btn.cancel'), async (ctx) => {
    await ctx.reply(ctx.t('phone.cancelled'), { reply_markup: REMOVE_KEYBOARD });
  });

  composer.on('message:contact', async (ctx) => {
    const contact = ctx.message.contact;
    // Telegram fills user_id only when the contact is a Telegram user; it must be the sender themself.
    if (!ctx.from || contact.user_id !== ctx.from.id) {
      await ctx.reply(ctx.t('phone.notOwn', { button: ctx.t('btn.sharePhone') }), {
        ...HTML,
        reply_markup: phoneRequestKeyboard(ctx.t),
      });
      return;
    }
    if (await replyIfRestricted(ctx, deps)) return;
    try {
      await deps.api.saveContact(ctx.from.id, contact.phone_number);
    } catch (err) {
      deps.logger.error({ err, telegramId: ctx.from.id }, 'saving contact failed');
      await ctx.reply(ctx.t('phone.error'), { reply_markup: REMOVE_KEYBOARD });
      return;
    }
    await ctx.reply(ctx.t('phone.success'), { reply_markup: REMOVE_KEYBOARD });
  });
}
