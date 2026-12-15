import { normalizeSearchText } from './text';
import { cyrillicToLatin, uzLatinToCyrillic } from './transliterate';

describe('cyrillicToLatin', () => {
  it('transliterates Russian and Uzbek Cyrillic, lower-cased', () => {
    expect(cyrillicToLatin('Телефон')).toBe('telefon');
    expect(cyrillicToLatin('Ўзбекистон')).toBe('ozbekiston');
    expect(cyrillicToLatin('Қашқадарё')).toBe('qashqadaryo');
    expect(cyrillicToLatin('Шахар')).toBe('shaxar');
  });
});

describe('uzLatinToCyrillic', () => {
  it('converts common place names', () => {
    expect(uzLatinToCyrillic('Toshkent')).toBe('Тошкент');
    expect(uzLatinToCyrillic("O'zbekiston")).toBe('Ўзбекистон');
    expect(uzLatinToCyrillic("Farg'ona")).toBe('Фарғона');
    expect(uzLatinToCyrillic('Chilonzor')).toBe('Чилонзор');
  });
});

describe('normalizeSearchText', () => {
  it('makes Cyrillic and Latin spellings match', () => {
    expect(normalizeSearchText('Телефон')).toBe(normalizeSearchText('telefon'));
  });

  it('removes Uzbek apostrophe variants and punctuation', () => {
    expect(normalizeSearchText('O‘zbekiston!')).toBe('ozbekiston');
    expect(normalizeSearchText("O'zbekiston")).toBe('ozbekiston');
    expect(normalizeSearchText('Oʻzbekiston')).toBe('ozbekiston');
  });

  it('joins parts, skipping empty ones, and collapses whitespace', () => {
    expect(normalizeSearchText('  Qora   hamyon ', null, undefined, '', 'Chilonzor,  2-mavze')).toBe('qora hamyon chilonzor 2 mavze');
  });
});
