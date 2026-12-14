import type { Language } from '@topdim/constants';

/** Intl locale used for each interface language. */
export const INTL_LOCALE: Record<Language, string> = {
  'uz-Latn': 'uz-Latn-UZ',
  'uz-Cyrl': 'uz-Cyrl-UZ',
  ru: 'ru-RU',
  en: 'en-GB',
};

const CURRENCY_SUFFIX: Record<Language, string> = {
  'uz-Latn': "so'm",
  'uz-Cyrl': 'сўм',
  ru: 'сум',
  en: 'UZS',
};

/** Formats whole UZS, e.g. "5 000 so'm". Grouping uses a regular space for all languages. */
export function formatMoney(amount: number, lang: Language): string {
  const grouped = new Intl.NumberFormat('ru-RU', { maximumFractionDigits: 0 })
    .format(amount)
    .replace(/[\u00a0\u202f]/g, ' ');
  return `${grouped} ${CURRENCY_SUFFIX[lang]}`;
}

function toDate(value: string | Date): Date {
  if (value instanceof Date) return value;
  // Plain calendar dates (YYYY-MM-DD) are local days, not UTC instants.
  if (/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    const [y, m, d] = value.split('-').map(Number) as [number, number, number];
    return new Date(y, m - 1, d);
  }
  return new Date(value);
}

const UZ_MONTHS_LATN = ['yanvar', 'fevral', 'mart', 'aprel', 'may', 'iyun', 'iyul', 'avgust', 'sentabr', 'oktabr', 'noyabr', 'dekabr'];
const UZ_MONTHS_CYRL = ['январ', 'феврал', 'март', 'апрел', 'май', 'июн', 'июл', 'август', 'сентабр', 'октабр', 'ноябр', 'декабр'];

/**
 * "14 dekabr 2026". Uzbek month names are formatted manually because ICU data for
 * uz-Cyrl is missing in some WebViews.
 */
export function formatDate(value: string | Date, lang: Language, opts: { withTime?: boolean } = {}): string {
  const date = toDate(value);
  if (Number.isNaN(date.getTime())) return '';
  const time = opts.withTime
    ? `, ${String(date.getHours()).padStart(2, '0')}:${String(date.getMinutes()).padStart(2, '0')}`
    : '';
  if (lang === 'uz-Latn' || lang === 'uz-Cyrl') {
    const months = lang === 'uz-Latn' ? UZ_MONTHS_LATN : UZ_MONTHS_CYRL;
    return `${date.getDate()} ${months[date.getMonth()]} ${date.getFullYear()}${time}`;
  }
  const base = new Intl.DateTimeFormat(INTL_LOCALE[lang], { day: 'numeric', month: 'long', year: 'numeric' }).format(date);
  return `${base}${time}`;
}

/** Relative time ("3 hours ago"), falling back to an absolute date after a week. */
export function formatRelative(value: string | Date, lang: Language, now: Date = new Date()): string {
  const date = toDate(value);
  const diffSec = Math.round((date.getTime() - now.getTime()) / 1000);
  const abs = Math.abs(diffSec);
  if (abs >= 7 * 86400) return formatDate(date, lang);
  const locale = lang === 'uz-Latn' || lang === 'uz-Cyrl' ? 'uz' : INTL_LOCALE[lang];
  let rtf: Intl.RelativeTimeFormat;
  try {
    rtf = new Intl.RelativeTimeFormat(locale, { numeric: 'auto' });
  } catch {
    return formatDate(date, lang);
  }
  // Intl has no Uzbek Cyrillic data; show the absolute date rather than Latin text.
  if (lang === 'uz-Cyrl') return formatDate(date, lang, { withTime: abs < 86400 });
  if (abs < 60) return rtf.format(0, 'second');
  if (abs < 3600) return rtf.format(Math.round(diffSec / 60), 'minute');
  if (abs < 86400) return rtf.format(Math.round(diffSec / 3600), 'hour');
  return rtf.format(Math.round(diffSec / 86400), 'day');
}

export function todayIso(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}
