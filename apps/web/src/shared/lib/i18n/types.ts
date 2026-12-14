import type en from './locales/en';

/**
 * Every language must provide exactly the keys of the English dictionary.
 * Plural forms beyond "_one"/"_other" (Russian "_few"/"_many") are allowed as extras.
 */
export type Dictionary<T> = {
  [K in keyof T]: T[K] extends string ? string : Dictionary<T[K]>;
} & { [plural: `${string}_few` | `${string}_many`]: string };

export type Resources = { [NS in keyof typeof en]: Dictionary<(typeof en)[NS]> };
