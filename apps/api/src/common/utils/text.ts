import { cyrillicToLatin } from './transliterate';

/**
 * Normalize free text for search: lower-case, transliterate Cyrillic to Latin, unify Uzbek
 * apostrophes (o‘, oʻ, o') and collapse whitespace/punctuation.
 */
export function normalizeSearchText(...parts: Array<string | null | undefined>): string {
  return cyrillicToLatin(parts.filter(Boolean).join(' '))
    .replace(/[ʻ‘’`ʼ']/g, '')
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim()
    .replace(/\s+/g, ' ');
}
