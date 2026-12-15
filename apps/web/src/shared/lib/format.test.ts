import { describe, expect, it } from 'vitest';
import { formatDate, formatMoney, formatRelative } from './format';

describe('formatMoney', () => {
  it('formats UZS in all four languages', () => {
    expect(formatMoney(5000, 'uz-Latn')).toBe("5\u00a0000\u00a0so'm");
    expect(formatMoney(5000, 'uz-Cyrl')).toBe('5\u00a0000\u00a0сўм');
    expect(formatMoney(5000, 'ru')).toBe('5\u00a0000\u00a0сум');
    expect(formatMoney(5000, 'en')).toBe('5\u00a0000\u00a0UZS');
  });

  it('groups large amounts with non-breaking spaces and drops fractions', () => {
    expect(formatMoney(1250000, 'ru')).toBe('1\u00a0250\u00a0000\u00a0сум');
    expect(formatMoney(999.6, 'en')).toBe('1\u00a0000\u00a0UZS');
    expect(formatMoney(0, 'uz-Latn')).toBe("0\u00a0so'm");
  });
});

describe('formatDate', () => {
  it('formats a calendar date in all four languages', () => {
    expect(formatDate('2026-12-14', 'uz-Latn')).toBe('14 dekabr 2026');
    expect(formatDate('2026-12-14', 'uz-Cyrl')).toBe('14 декабр 2026');
    expect(formatDate('2026-12-14', 'ru')).toMatch(/^14 декабря 2026/);
    expect(formatDate('2026-12-14', 'en')).toBe('14 December 2026');
  });

  it('treats YYYY-MM-DD as a local day and can add the time', () => {
    expect(formatDate('2026-01-01', 'uz-Latn')).toBe('1 yanvar 2026');
    expect(formatDate(new Date(2026, 4, 9, 7, 5), 'en', { withTime: true })).toBe('9 May 2026, 07:05');
    expect(formatDate(new Date(2026, 4, 9, 7, 5), 'uz-Cyrl', { withTime: true })).toBe('9 май 2026, 07:05');
  });

  it('returns an empty string for invalid input', () => {
    expect(formatDate('not a date', 'ru')).toBe('');
  });
});

describe('formatRelative', () => {
  const now = new Date('2026-12-15T12:00:00Z');
  const ago = (sec: number) => new Date(now.getTime() - sec * 1000);

  it('writes Uzbek Latin by hand instead of trusting Intl', () => {
    expect(formatRelative(ago(20), 'uz-Latn', now)).toBe('hozirgina');
    expect(formatRelative(ago(5 * 60), 'uz-Latn', now)).toBe('5 daqiqa oldin');
    expect(formatRelative(ago(21 * 3600), 'uz-Latn', now)).toBe('21 soat oldin');
    expect(formatRelative(ago(30 * 3600), 'uz-Latn', now)).toBe('kecha');
    expect(formatRelative(ago(3 * 86400), 'uz-Latn', now)).toBe('3 kun oldin');
  });

  it('has Uzbek Cyrillic too', () => {
    expect(formatRelative(ago(2 * 3600), 'uz-Cyrl', now)).toBe('2 соат олдин');
    expect(formatRelative(ago(30 * 3600), 'uz-Cyrl', now)).toBe('кеча');
  });

  it('falls back to the date after a week', () => {
    expect(formatRelative(ago(8 * 86400), 'uz-Latn', now)).toBe(formatDate(ago(8 * 86400), 'uz-Latn'));
  });
});
