import type { Language } from '@omonat/constants';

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
    .replace(/[\u00a0\u202f\s]/g, '\u00a0');
  // Non-breaking spaces: "5 000 so'm" never splits across lines.
  return `${grouped}\u00a0${CURRENCY_SUFFIX[lang]}`;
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

const UZ_MONTHS_LATN = [
  'yanvar',
  'fevral',
  'mart',
  'aprel',
  'may',
  'iyun',
  'iyul',
  'avgust',
  'sentabr',
  'oktabr',
  'noyabr',
  'dekabr',
];
const UZ_MONTHS_CYRL = [
  'январ',
  'феврал',
  'март',
  'апрел',
  'май',
  'июн',
  'июл',
  'август',
  'сентабр',
  'октабр',
  'ноябр',
  'декабр',
];

/**
 * "14 dekabr 2026". Uzbek month names are formatted manually because ICU data for
 * uz-Cyrl is missing in some WebViews.
 */
export function formatDate(
  value: string | Date,
  lang: Language,
  opts: { withTime?: boolean } = {},
): string {
  const date = toDate(value);
  if (Number.isNaN(date.getTime())) return '';
  const time = opts.withTime
    ? `, ${String(date.getHours()).padStart(2, '0')}:${String(date.getMinutes()).padStart(2, '0')}`
    : '';
  if (lang === 'uz-Latn' || lang === 'uz-Cyrl') {
    const months = lang === 'uz-Latn' ? UZ_MONTHS_LATN : UZ_MONTHS_CYRL;
    return `${date.getDate()} ${months[date.getMonth()]} ${date.getFullYear()}${time}`;
  }
  const base = new Intl.DateTimeFormat(INTL_LOCALE[lang], {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  }).format(date);
  return `${base}${time}`;
}

/** Relative time ("3 hours ago"), falling back to an absolute date after a week. */
/**
 * Uzbek relative time, written out by hand: browsers ship little or no Uzbek data for
 * Intl.RelativeTimeFormat (Chrome prints "-21 h"), and none at all for Cyrillic.
 */
const UZ_RELATIVE = {
  'uz-Latn': {
    now: 'hozirgina',
    minute: 'daqiqa',
    hour: 'soat',
    yesterday: 'kecha',
    day: 'kun',
    ago: 'oldin',
    in: 'keyin',
  },
  'uz-Cyrl': {
    now: 'ҳозиргина',
    minute: 'дақиқа',
    hour: 'соат',
    yesterday: 'кеча',
    day: 'кун',
    ago: 'олдин',
    in: 'кейин',
  },
} as const;

export function formatRelative(
  value: string | Date,
  lang: Language,
  now: Date = new Date(),
): string {
  const date = toDate(value);
  const diffSec = Math.round((date.getTime() - now.getTime()) / 1000);
  const abs = Math.abs(diffSec);
  if (abs >= 7 * 86400) return formatDate(date, lang);

  if (lang === 'uz-Latn' || lang === 'uz-Cyrl') {
    const w = UZ_RELATIVE[lang];
    if (abs < 60) return w.now;
    const when = diffSec < 0 ? w.ago : w.in;
    if (abs < 3600) return `${Math.round(abs / 60)} ${w.minute} ${when}`;
    if (abs < 86400) return `${Math.round(abs / 3600)} ${w.hour} ${when}`;
    const days = Math.round(abs / 86400);
    if (days === 1 && diffSec < 0) return w.yesterday;
    return `${days} ${w.day} ${when}`;
  }

  let rtf: Intl.RelativeTimeFormat;
  try {
    rtf = new Intl.RelativeTimeFormat(INTL_LOCALE[lang], { numeric: 'auto' });
  } catch {
    return formatDate(date, lang);
  }
  if (abs < 60) return rtf.format(0, 'second');
  if (abs < 3600) return rtf.format(Math.round(diffSec / 60), 'minute');
  if (abs < 86400) return rtf.format(Math.round(diffSec / 3600), 'hour');
  return rtf.format(Math.round(diffSec / 86400), 'day');
}

export function todayIso(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

/** "2026-12-05" ↔ local calendar day. */
export function toIsoDay(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

const capitalize = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

/** Calendar header, e.g. "Dekabr 2026". */
export function formatMonthYear(year: number, month: number, lang: Language): string {
  if (lang === 'uz-Latn' || lang === 'uz-Cyrl') {
    const months = lang === 'uz-Latn' ? UZ_MONTHS_LATN : UZ_MONTHS_CYRL;
    return `${capitalize(months[month]!)} ${year}`;
  }
  const name = new Intl.DateTimeFormat(INTL_LOCALE[lang], { month: 'long' }).format(
    new Date(year, month, 1),
  );
  return `${capitalize(name)} ${year}`;
}

/** Short weekday names, Monday first (written out: WebViews lack Uzbek data). */
export const WEEKDAYS_SHORT: Record<Language, readonly string[]> = {
  'uz-Latn': ['Du', 'Se', 'Ch', 'Pa', 'Ju', 'Sh', 'Ya'],
  'uz-Cyrl': ['Ду', 'Се', 'Чо', 'Па', 'Жу', 'Ша', 'Як'],
  ru: ['Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб', 'Вс'],
  en: ['Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa', 'Su'],
};
