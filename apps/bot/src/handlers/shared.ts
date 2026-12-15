import { BUSINESS_RULES } from '@omonat/constants';
import type { BotContext, BotDeps } from '../context';
import { formatUzs } from '../i18n';
import { supportOnlyKeyboard } from '../keyboards';

export const HTML = { parse_mode: 'HTML' as const, link_preview_options: { is_disabled: true } };

/** Suspended accounts get a notice and a support link, never Mini App buttons. Returns true if handled. */
export async function replyIfRestricted(ctx: BotContext, deps: BotDeps): Promise<boolean> {
  if (ctx.account?.status !== 'SUSPENDED') return false;
  await ctx.reply(ctx.t('suspended.text', { username: deps.config.SUPPORT_TELEGRAM_USERNAME }), {
    ...HTML,
    reply_markup: supportOnlyKeyboard(ctx.t, deps.config),
  });
  return true;
}

/** Fee/commission values always come from the shared business rules, never from copy. */
export function pricingParams(ctx: BotContext) {
  return {
    fee: formatUzs(BUSINESS_RULES.LOST_LISTING_FEE_UZS, ctx.lang),
    commission: BUSINESS_RULES.REWARD_COMMISSION_PERCENT,
  };
}
