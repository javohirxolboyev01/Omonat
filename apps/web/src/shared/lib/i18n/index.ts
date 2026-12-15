import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';
import { LANGUAGES, type Language } from '@omonat/constants';
import type { Resources } from './types';

export const NAMESPACES = [
  'common',
  'home',
  'listing',
  'create',
  'search',
  'profile',
  'payments',
  'conversations',
  'notifications',
  'matching',
  'admin',
  'errors',
  'validation',
  'help',
] as const satisfies ReadonlyArray<keyof Resources>;

// Each language is a separate chunk, loaded on demand.
const loaders = import.meta.glob<{ default: Resources }>('./locales/*/index.ts');

export async function loadLanguage(lang: Language): Promise<void> {
  if (i18n.hasResourceBundle(lang, 'common')) return;
  const loader = loaders[`./locales/${lang}/index.ts`];
  if (!loader) throw new Error(`Missing translations for ${lang}`);
  const { default: resources } = await loader();
  for (const ns of NAMESPACES) {
    i18n.addResourceBundle(lang, ns, resources[ns], true, true);
  }
}

export async function initI18n(lang: Language): Promise<typeof i18n> {
  if (!i18n.isInitialized) {
    await i18n.use(initReactI18next).init({
      lng: lang,
      supportedLngs: [...LANGUAGES],
      // Every language is complete (enforced by the Resources type), so no cross-language fallback.
      fallbackLng: false,
      load: 'currentOnly',
      ns: [...NAMESPACES],
      defaultNS: 'common',
      partialBundledLanguages: true,
      resources: {},
      interpolation: { escapeValue: false },
      react: { useSuspense: false },
    });
  }
  await setLanguage(lang);
  return i18n;
}

export async function setLanguage(lang: Language): Promise<void> {
  await loadLanguage(lang);
  await i18n.changeLanguage(lang);
  if (typeof document !== 'undefined') document.documentElement.lang = lang;
}

export { i18n };
