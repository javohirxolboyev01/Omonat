import { InlineKeyboard, Keyboard } from 'grammy';
import { buildDeepLinkParam, type DeepLink } from '@topdim/constants';
import type { BotConfig } from './config';
import type { Translate } from './i18n';

type LinkConfig = Pick<
  BotConfig,
  'WEB_APP_URL' | 'TELEGRAM_BOT_USERNAME' | 'TELEGRAM_MINI_APP_SHORT_NAME' | 'SUPPORT_TELEGRAM_USERNAME'
>;

/** Mini App URL for a deep link. The Mini App reads `startapp` from the query string. */
export function webAppUrl(config: LinkConfig, link: DeepLink = { kind: 'home' }, path = ''): string {
  const param = buildDeepLinkParam(link);
  const base = `${config.WEB_APP_URL}${path}`;
  return param ? `${base}?startapp=${encodeURIComponent(param)}` : base;
}

/** t.me direct link (opens the Mini App from anywhere, start_param is signed into initData). */
export function directLink(config: LinkConfig, link: DeepLink = { kind: 'home' }): string {
  const param = buildDeepLinkParam(link);
  const base = `https://t.me/${config.TELEGRAM_BOT_USERNAME}/${config.TELEGRAM_MINI_APP_SHORT_NAME}`;
  return param ? `${base}?startapp=${encodeURIComponent(param)}` : base;
}

export function supportUrl(config: LinkConfig): string {
  return `https://t.me/${config.SUPPORT_TELEGRAM_USERNAME}`;
}

/**
 * Telegram only accepts https URLs for web_app buttons. In local development without a
 * tunnel we fall back to a plain URL button so the bot keeps working.
 */
export function canUseWebApp(config: LinkConfig): boolean {
  return config.WEB_APP_URL.startsWith('https://');
}

function appButton(kb: InlineKeyboard, config: LinkConfig, text: string, url: string): InlineKeyboard {
  return canUseWebApp(config) ? kb.webApp(text, url) : kb.url(text, url);
}

export function mainMenuKeyboard(t: Translate, config: LinkConfig): InlineKeyboard {
  const kb = new InlineKeyboard();
  appButton(kb, config, t('btn.open'), webAppUrl(config)).row();
  appButton(kb, config, t('btn.lost'), webAppUrl(config, { kind: 'lost' }));
  appButton(kb, config, t('btn.found'), webAppUrl(config, { kind: 'found' })).row();
  appButton(kb, config, t('btn.search'), webAppUrl(config, { kind: 'search' })).row();
  kb.text(t('btn.help'), 'help').url(t('btn.support'), supportUrl(config));
  return kb;
}

/** One Mini App button (optionally followed by "Open TOPDIM"). */
export function singleAppKeyboard(
  t: Translate,
  config: LinkConfig,
  text: string,
  url: string,
  withHome = true,
): InlineKeyboard {
  const kb = appButton(new InlineKeyboard(), config, text, url);
  if (withHome) appButton(kb.row(), config, t('btn.open'), webAppUrl(config));
  return kb;
}

export function listingKeyboard(t: Translate, config: LinkConfig, listingId: string): InlineKeyboard {
  const link: DeepLink = { kind: 'listing', listingId };
  const kb = appButton(new InlineKeyboard(), config, t('btn.openListing'), webAppUrl(config, link)).row();
  // A plain t.me link, so it can be forwarded/shared to people who never opened the bot.
  kb.url('🔗 TOPDIM', directLink(config, link));
  return kb;
}

export function supportOnlyKeyboard(t: Translate, config: LinkConfig): InlineKeyboard {
  return new InlineKeyboard().url(t('btn.support'), supportUrl(config));
}

export function backKeyboard(t: Translate): InlineKeyboard {
  return new InlineKeyboard().text(t('btn.back'), 'menu');
}

export function infoKeyboard(t: Translate, config: LinkConfig): InlineKeyboard {
  return new InlineKeyboard()
    .text(t('btn.about'), 'about')
    .text(t('btn.privacy'), 'privacy')
    .row()
    .url(t('btn.support'), supportUrl(config))
    .text(t('btn.back'), 'menu');
}

export function phoneRequestKeyboard(t: Translate): Keyboard {
  return new Keyboard().requestContact(t('btn.sharePhone')).row().text(t('btn.cancel')).resized().oneTime();
}
