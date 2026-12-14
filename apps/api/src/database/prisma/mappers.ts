import { DB_TO_LANGUAGE, LANGUAGE_TO_DB, type DbLanguage, type Language, type LocalizedText } from '@topdim/constants';
import type { Language as PrismaLanguage, Prisma } from '@prisma/client';

export const toLanguage = (db: PrismaLanguage): Language => DB_TO_LANGUAGE[db as DbLanguage];
export const toDbLanguage = (lang: Language): PrismaLanguage => LANGUAGE_TO_DB[lang] as PrismaLanguage;

export function asLocalized(value: Prisma.JsonValue): LocalizedText {
  if (value && typeof value === 'object' && !Array.isArray(value) && typeof (value as Record<string, unknown>)['uz-Latn'] === 'string') {
    return value as unknown as LocalizedText;
  }
  return { 'uz-Latn': '' };
}

export function decimalToNumber(value: Prisma.Decimal | null): number | null {
  return value === null ? null : Number(value);
}
