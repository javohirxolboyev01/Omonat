import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import en from './locales/en';
import ru from './locales/ru';
import uzCyrl from './locales/uz-Cyrl';
import uzLatn from './locales/uz-Latn';

type Tree = { [k: string]: string | Tree };
const flatten = (o: Tree, p = ''): Record<string, string> =>
  Object.entries(o).reduce<Record<string, string>>(
    (acc, [k, v]) => (typeof v === 'string' ? { ...acc, [p + k]: v } : { ...acc, ...flatten(v, `${p}${k}.`) }),
    {},
  );

const flat = (r: object) => {
  const out: Record<string, string> = {};
  for (const [ns, d] of Object.entries(r)) for (const [k, v] of Object.entries(flatten(d as Tree))) out[`${ns}:${k}`] = v;
  return out;
};
const EN = flat(en);
const placeholders = (s: string) => [...s.matchAll(/\{\{(\w+)\}\}/g)].map((m) => m[1]).sort();

function sourceFiles(dir: string): string[] {
  return readdirSync(dir).flatMap((f) => {
    const p = join(dir, f);
    if (statSync(p).isDirectory()) return f === 'locales' || f === 'test' ? [] : sourceFiles(p);
    return /\.tsx?$/.test(f) && !/\.test\.tsx?$/.test(f) ? [p] : [];
  });
}

describe('translations', () => {
  it.each([
    ['uz-Latn', uzLatn],
    ['uz-Cyrl', uzCyrl],
    ['ru', ru],
  ])('%s has every English key with the same placeholders', (_, dict) => {
    const d = flat(dict);
    for (const [key, value] of Object.entries(EN)) {
      expect(d[key], key).toBeTypeOf('string');
      expect(placeholders(d[key]!), key).toEqual(placeholders(value));
    }
  });

  it('every static key used in the source exists', () => {
    const root = join(__dirname, '../../..');
    const missing: string[] = [];
    for (const file of sourceFiles(root)) {
      const text = readFileSync(file, 'utf8');
      for (const m of text.matchAll(/['"`]((?:common|home|listing|create|search|profile|payments|conversations|notifications|matching|admin|errors|validation|help):[A-Za-z0-9_.]+)['"`]/g)) {
        const key = m[1]!;
        const hasPlural = Object.keys(EN).some((k) => k.startsWith(`${key}_`));
        const isBranch = Object.keys(EN).some((k) => k.startsWith(`${key}.`));
        if (!(key in EN) && !hasPlural && !isBranch) missing.push(`${key} (${file})`);
      }
    }
    expect(missing).toEqual([]);
  });
});
