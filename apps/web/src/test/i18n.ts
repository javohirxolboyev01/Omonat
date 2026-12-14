import type { Language } from '@topdim/constants';
import { initI18n, setLanguage } from '@/shared/lib/i18n';

/** Loads real translations for component tests. */
export async function setupI18n(lang: Language = 'en') {
  const i18n = await initI18n(lang);
  await setLanguage(lang);
  return i18n;
}
