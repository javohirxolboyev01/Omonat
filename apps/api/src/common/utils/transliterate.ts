/**
 * Cyrillic → Latin transliteration used to normalize search text, so that "телефон", "telefon"
 * and "Телефон" all match each other. Covers Uzbek Cyrillic (ў, қ, ғ, ҳ) and Russian.
 * It is a search-normalization tool, not an official orthography converter.
 */
const MAP: Record<string, string> = {
  а: 'a', б: 'b', в: 'v', г: 'g', д: 'd', е: 'e', ё: 'yo', ж: 'j', з: 'z', и: 'i', й: 'y', к: 'k',
  л: 'l', м: 'm', н: 'n', о: 'o', п: 'p', р: 'r', с: 's', т: 't', у: 'u', ф: 'f', х: 'x', ц: 's',
  ч: 'ch', ш: 'sh', щ: 'sh', ъ: '', ы: 'i', ь: '', э: 'e', ю: 'yu', я: 'ya',
  ў: 'o', қ: 'q', ғ: 'g', ҳ: 'h',
};

export function cyrillicToLatin(input: string): string {
  let out = '';
  for (const ch of input.toLowerCase()) out += MAP[ch] ?? ch;
  return out;
}

/**
 * Uzbek Latin → Cyrillic, for generating uz-Cyrl names of places in seed data.
 * Reviewed manually for the seed set; not used at request time.
 */
export function uzLatinToCyrillic(input: string): string {
  const rules: Array<[RegExp, string]> = [
    [/O['ʻ‘’`]/g, 'Ў'], [/o['ʻ‘’`]/g, 'ў'], [/G['ʻ‘’`]/g, 'Ғ'], [/g['ʻ‘’`]/g, 'ғ'],
    [/Sh/g, 'Ш'], [/sh/g, 'ш'], [/Ch/g, 'Ч'], [/ch/g, 'ч'],
    [/Yo/g, 'Ё'], [/yo/g, 'ё'], [/Yu/g, 'Ю'], [/yu/g, 'ю'], [/Ya/g, 'Я'], [/ya/g, 'я'],
    [/\bE/g, 'Э'], [/\be/g, 'э'],
  ];
  let s = input;
  for (const [re, rep] of rules) s = s.replace(re, rep);
  const single: Record<string, string> = {
    A: 'А', B: 'Б', D: 'Д', E: 'Е', F: 'Ф', G: 'Г', H: 'Ҳ', I: 'И', J: 'Ж', K: 'К', L: 'Л', M: 'М', N: 'Н',
    O: 'О', P: 'П', Q: 'Қ', R: 'Р', S: 'С', T: 'Т', U: 'У', V: 'В', X: 'Х', Y: 'Й', Z: 'З',
    a: 'а', b: 'б', d: 'д', e: 'е', f: 'ф', g: 'г', h: 'ҳ', i: 'и', j: 'ж', k: 'к', l: 'л', m: 'м', n: 'н',
    o: 'о', p: 'п', q: 'қ', r: 'р', s: 'с', t: 'т', u: 'у', v: 'в', x: 'х', y: 'й', z: 'з',
    "'": 'ъ', 'ʼ': 'ъ', '’': 'ъ',
  };
  return [...s].map((c) => single[c] ?? c).join('');
}
