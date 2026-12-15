import { DEFAULT_LANGUAGE, isLanguage, type Language } from '@omonat/constants';

const env = import.meta.env;

export const ENV = {
  apiBaseUrl: (env.VITE_API_BASE_URL as string | undefined) ?? '/api/v1',
  botUsername: (env.VITE_BOT_USERNAME as string | undefined) ?? 'topdim_bot',
  miniAppShortName: (env.VITE_MINI_APP_SHORT_NAME as string | undefined) ?? 'app',
  supportUsername: (env.VITE_SUPPORT_USERNAME as string | undefined) ?? 'topdim_support',
  defaultLanguage: (isLanguage(env.VITE_DEFAULT_LANGUAGE) ? env.VITE_DEFAULT_LANGUAGE : DEFAULT_LANGUAGE) as Language,
  /** Only honoured in development builds. */
  devInitData: env.DEV ? ((env.VITE_DEV_INIT_DATA as string | undefined) ?? '') : '',
} as const;

export function miniAppLink(startParam?: string): string {
  const base = `https://t.me/${ENV.botUsername}/${ENV.miniAppShortName}`;
  return startParam ? `${base}?startapp=${encodeURIComponent(startParam)}` : base;
}
