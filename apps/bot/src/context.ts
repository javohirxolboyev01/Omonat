import type { Context } from 'grammy';
import type { Language } from '@topdim/constants';
import type { Logger } from 'pino';
import type { InternalApi, SyncedUser } from './api-client';
import type { BotConfig } from './config';
import type { Translate } from './i18n';

export interface BotDeps {
  config: BotConfig;
  api: InternalApi;
  logger: Logger;
}

export interface TopdimContextFlavor {
  /** Language used for replies (from the API profile, else Telegram's language_code). */
  lang: Language;
  t: Translate;
  /** The synced TOPDIM account, or null if the API could not be reached. */
  account: SyncedUser | null;
}

export type BotContext = Context & TopdimContextFlavor;
