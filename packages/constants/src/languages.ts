/**
 * Supported interface languages. Codes are BCP-47 tags used by i18next,
 * Intl formatting and the API. The database stores the same strings.
 */
export const LANGUAGES = ['uz-Latn', 'uz-Cyrl', 'ru', 'en'] as const;
export type Language = (typeof LANGUAGES)[number];

/** Product-owner configurable default (overridable with DEFAULT_LANGUAGE / VITE_DEFAULT_LANGUAGE). */
export const DEFAULT_LANGUAGE: Language = 'uz-Latn';

export const LANGUAGE_LABELS: Record<Language, string> = {
  'uz-Latn': "O'zbekcha",
  'uz-Cyrl': 'Ўзбекча',
  ru: 'Русский',
  en: 'English',
};

/** Prisma enum names cannot contain '-', so the DB enum uses these identifiers. */
export const LANGUAGE_TO_DB = { 'uz-Latn': 'UZ_LATN', 'uz-Cyrl': 'UZ_CYRL', ru: 'RU', en: 'EN' } as const;
export type DbLanguage = (typeof LANGUAGE_TO_DB)[Language];
export const DB_TO_LANGUAGE: Record<DbLanguage, Language> = {
  UZ_LATN: 'uz-Latn',
  UZ_CYRL: 'uz-Cyrl',
  RU: 'ru',
  EN: 'en',
};

export function isLanguage(value: unknown): value is Language {
  return typeof value === 'string' && (LANGUAGES as readonly string[]).includes(value);
}

/**
 * Map a Telegram `language_code` to a supported language. The product is Uzbek-first, so only Uzbek codes
 * are honoured here; Russian/English are chosen explicitly in the app settings, never guessed from Telegram.
 */
export function languageFromTelegram(code: string | undefined | null, fallback: Language = DEFAULT_LANGUAGE): Language {
  if (!code) return fallback;
  const lower = code.toLowerCase();
  if (lower.startsWith('uz')) return lower.includes('cyrl') ? 'uz-Cyrl' : 'uz-Latn';
  return fallback;
}

/** Localized text stored as JSON in the database (categories, regions, policies). */
export type LocalizedText = Partial<Record<Language, string>> & { 'uz-Latn': string };

export function pickLocalized(text: LocalizedText | null | undefined, lang: Language): string {
  if (!text) return '';
  return text[lang] ?? text['uz-Latn'] ?? text.en ?? '';
}
