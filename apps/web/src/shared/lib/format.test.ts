import { describe, expect, it } from 'vitest';
import { formatDate, formatMoney } from './format';

describe('formatMoney', () => {
  it('formats UZS in all four languages', () => {
    expect(formatMoney(5000, 'uz-Latn')).toBe("5 000 so'm");
    expect(formatMoney(5000, 'uz-Cyrl')).toBe('5 000 сўм');
    expect(formatMoney(5000, 'ru')).toBe('5 000 сум');
    expect(formatMoney(5000, 'en')).toBe('5 000 UZS');
  });

  it('groups large amounts with regular spaces and drops fractions', () => {
    expect(formatMoney(1250000, 'ru')).toBe('1 250 000 сум');
    expect(formatMoney(999.6, 'en')).toBe('1 000 UZS');
    expect(formatMoney(0, 'uz-Latn')).toBe("0 so'm");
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
