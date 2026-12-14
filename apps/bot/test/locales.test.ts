import { describe, expect, it } from 'vitest';
import { LANGUAGES } from '@topdim/constants';
import { dictionaries, escapeHtml, formatUzs, translator } from '../src/i18n';

const reference = dictionaries['uz-Latn'];
const keys = Object.keys(reference).sort();
const placeholders = (s: string) => [...s.matchAll(/\{(\w+)\}/g)].map((m) => m[1]).sort();
const tags = (s: string) => [...s.matchAll(/<\/?(\w+)>/g)].map((m) => m[0]);

describe('locales', () => {
  it.each(LANGUAGES)('%s has exactly the reference keys, all non-empty', (lang) => {
    const dict = dictionaries[lang];
    expect(Object.keys(dict).sort()).toEqual(keys);
    for (const k of keys) expect(dict[k as keyof typeof dict].trim(), `${lang}:${k}`).not.toBe('');
  });

  it.each(LANGUAGES)('%s uses the same placeholders and balanced HTML tags as the reference', (lang) => {
    const dict = dictionaries[lang];
    for (const k of keys) {
      const key = k as keyof typeof dict;
      expect(placeholders(dict[key]), `${lang}:${k}`).toEqual(placeholders(reference[key]));
      const t = tags(dict[key]);
      for (const name of ['b', 'i']) {
        expect(t.filter((x) => x === `<${name}>`).length, `${lang}:${k} <${name}>`).toBe(t.filter((x) => x === `</${name}>`).length);
      }
    }
  });

  it('command descriptions fit Telegram limits (1-256 chars)', () => {
    for (const lang of LANGUAGES) {
      for (const k of keys.filter((x) => x.startsWith('command.'))) {
        const v = dictionaries[lang][k as keyof typeof reference];
        expect(v.length).toBeGreaterThan(0);
        expect(v.length).toBeLessThanOrEqual(256);
      }
    }
  });

  it('button labels fit comfortably (≤ 40 chars)', () => {
    for (const lang of LANGUAGES) {
      for (const k of keys.filter((x) => x.startsWith('btn.'))) {
        expect(dictionaries[lang][k as keyof typeof reference].length, `${lang}:${k}`).toBeLessThanOrEqual(40);
      }
    }
  });
});

describe('i18n helpers', () => {
  it('escapes interpolated values', () => {
    expect(translator('en')('start.greeting', { name: '<b>x</b>&' })).toBe('Assalomu alaykum, &lt;b&gt;x&lt;/b&gt;&amp;! 👋');
    expect(escapeHtml('"<>&')).toBe('&quot;&lt;&gt;&amp;');
  });

  it('formats UZS per language', () => {
    expect(formatUzs(5000, 'uz-Latn')).toBe('5\u00a0000\u00a0soʻm');
    expect(formatUzs(5000, 'uz-Cyrl')).toBe('5\u00a0000\u00a0сўм');
    expect(formatUzs(5000, 'ru')).toBe('5\u00a0000\u00a0сум');
    expect(formatUzs(1250000, 'en')).toBe('1,250,000\u00a0UZS');
  });
});
