import { DEFAULT_LANGUAGE, type Language, LANGUAGES } from '@topdim/constants';
import en from './locales/en';
import ru from './locales/ru';
import uzCyrl from './locales/uz-Cyrl';
import uzLatn, { type MessageKey, type Messages } from './locales/uz-Latn';

export type { MessageKey, Messages };

export const dictionaries: Record<Language, Messages> = {
  'uz-Latn': uzLatn,
  'uz-Cyrl': uzCyrl,
  ru,
  en,
};

export type TranslateParams = Record<string, string | number>;
export type Translate = (key: MessageKey, params?: TranslateParams) => string;

/** Escape text for Telegram HTML parse mode. Must be applied to every user-provided value. */
export function escapeHtml(text: string): string {
  return text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

/**
 * Returns a translator for a language. Every interpolated value is HTML-escaped, so
 * user-provided strings (names, listing titles) can never inject markup.
 */
export function translator(lang: Language): Translate {
  const dict = dictionaries[lang] ?? dictionaries[DEFAULT_LANGUAGE];
  return (key, params) => {
    const template = dict[key] ?? dictionaries['uz-Latn'][key];
    if (!params) return template;
    return template.replace(/\{(\w+)\}/g, (match, name: string) =>
      name in params ? escapeHtml(String(params[name])) : match,
    );
  };
}

/** "5 000 soʻm" / "5 000 сум" / "5,000 UZS". */
export function formatUzs(amount: number, lang: Language): string {
  const t = translator(lang);
  const grouped =
    lang === 'en'
      ? amount.toLocaleString('en-US')
      : String(Math.trunc(amount)).replace(/\B(?=(\d{3})+(?!\d))/g, '\u00a0');
  return `${grouped}\u00a0${t('currency.uzs')}`;
}

/** All translations of a key — used to recognise reply-keyboard button presses in any language. */
export function allTranslations(key: MessageKey): string[] {
  return LANGUAGES.map((l) => dictionaries[l][key]);
}
