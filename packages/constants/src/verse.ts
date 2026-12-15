import type { LocalizedText } from './languages';

/**
 * The verse shown on the bot welcome and the Mini App home page.
 * Qur'on, Niso 4:58, Alouddin Mansur translation (quranenc.com/uz/browse/uzbek_mansour), shortened with "…"
 * to the part about trusts. Do not edit the wording without checking the source translation.
 * Always Uzbek: Russian/English users get the Latin text (pickLocalized falls back to uz-Latn).
 */
export const HOME_VERSE: { text: LocalizedText; source: LocalizedText } = {
  text: {
    'uz-Latn': 'Albatta, Alloh sizlarni omonatlarni oʻz egalariga topshirishga … buyuradi.',
    'uz-Cyrl': 'Албатта, Аллоҳ сизларни омонатларни ўз эгаларига топширишга … буюради.',
  },
  source: {
    'uz-Latn': 'Niso surasi, 58-oyat',
    'uz-Cyrl': 'Нисо сураси, 58-оят',
  },
};
