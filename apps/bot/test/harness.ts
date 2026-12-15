import pino from 'pino';
import { vi } from 'vitest';
import type { BotConfig as GrammyBotConfig } from 'grammy';
import type { Update } from 'grammy/types';
import type { InternalApi, SyncedUser } from '../src/api-client';
import type { BotContext } from '../src/context';
import { createBot, type CreateBotOptions } from '../src/bot';
import type { BotConfig } from '../src/config';

export const baseConfig: BotConfig = {
  NODE_ENV: 'test',
  LOG_LEVEL: 'silent',
  DEFAULT_LANGUAGE: 'uz-Latn',
  TELEGRAM_BOT_TOKEN: '123456:TEST_TOKEN_abcdefghijklmnopqrstuvwxyz',
  TELEGRAM_BOT_USERNAME: 'topdim_test_bot',
  TELEGRAM_MINI_APP_SHORT_NAME: 'app',
  TELEGRAM_API_BASE_URL: undefined,
  WEB_APP_URL: 'https://app.topdim.test',
  BOT_MODE: 'polling',
  BOT_PORT: 3001,
  BOT_WEBHOOK_URL: undefined,
  BOT_WEBHOOK_SECRET: undefined,
  API_INTERNAL_URL: 'http://api.internal/api/v1',
  INTERNAL_API_TOKEN: 'internal-token-internal-token-123',
  SUPPORT_TELEGRAM_USERNAME: 'topdim_support',
};

type BotInfo = NonNullable<GrammyBotConfig<BotContext>['botInfo']>;

const botInfo = {
  id: 999,
  is_bot: true,
  first_name: 'TOPDIM',
  username: 'topdim_test_bot',
  can_join_groups: false,
  can_read_all_group_messages: false,
  supports_inline_queries: false,
  can_connect_to_business: false,
  has_main_web_app: true,
} as BotInfo;

export interface ApiCall {
  method: string;
  payload: Record<string, unknown>;
}

export function activeUser(language: SyncedUser['language'] = 'en'): SyncedUser {
  return { userId: 'user-1', language, status: 'ACTIVE', isNew: false };
}

export function makeHarness(
  opts: { api?: Partial<InternalApi>; config?: Partial<BotConfig>; botOptions?: CreateBotOptions } = {},
) {
  const calls: ApiCall[] = [];
  const api = {
    syncUser: vi.fn(async () => activeUser()),
    saveContact: vi.fn(async () => undefined),
    setBotStatus: vi.fn(async () => undefined),
    listingPreview: vi.fn(async () => null),
    ...opts.api,
  } satisfies InternalApi;
  const config = { ...baseConfig, ...opts.config };
  const bot = createBot(
    { config, api, logger: pino({ level: 'silent' }) },
    { ...opts.botOptions, grammy: { botInfo } },
  );
  // Intercept every outgoing Bot API call — no network in tests.
  bot.api.config.use(async (_prev, method, payload) => {
    const p = payload as Record<string, unknown>;
    // Photos carry their text as `caption`; expose it as `text` so assertions treat both kinds alike.
    calls.push({ method, payload: method === 'sendPhoto' ? { ...p, text: p.caption } : p });
    const message = { message_id: calls.length, date: 0, chat: { id: 1, type: 'private', first_name: 'x' } };
    const result =
      method === 'sendMessage'
        ? message
        : method === 'sendPhoto'
          ? { ...message, photo: [{ file_id: 'verse-file-id', file_unique_id: 'u', width: 1280, height: 720 }] }
          : true;
    return { ok: true, result } as never;
  });
  const sent = () => calls.filter((c) => c.method === 'sendMessage' || c.method === 'sendPhoto');
  return { bot, api, calls, sent, config };
}

let updateId = 1;
const from = (id = 42, first_name = 'Aziza', language_code = 'en') => ({ id, is_bot: false, first_name, language_code });

export function commandUpdate(text: string, user = from()): Update {
  const command = text.split(' ')[0] ?? text;
  return {
    update_id: updateId++,
    message: {
      message_id: updateId,
      date: Math.floor(Date.now() / 1000),
      chat: { id: user.id, type: 'private', first_name: user.first_name },
      from: user,
      text,
      entities: [{ type: 'bot_command', offset: 0, length: command.length }],
    },
  } as Update;
}

export function textUpdate(text: string, user = from()): Update {
  return {
    update_id: updateId++,
    message: {
      message_id: updateId,
      date: Math.floor(Date.now() / 1000),
      chat: { id: user.id, type: 'private', first_name: user.first_name },
      from: user,
      text,
    },
  } as Update;
}

export function contactUpdate(contactUserId: number | undefined, phone = '+998901234567', user = from()): Update {
  return {
    update_id: updateId++,
    message: {
      message_id: updateId,
      date: Math.floor(Date.now() / 1000),
      chat: { id: user.id, type: 'private', first_name: user.first_name },
      from: user,
      contact: { phone_number: phone, first_name: 'Someone', user_id: contactUserId },
    },
  } as Update;
}

export function callbackUpdate(data: string, user = from()): Update {
  return {
    update_id: updateId++,
    callback_query: {
      id: `cb-${updateId}`,
      from: user,
      chat_instance: 'ci',
      data,
      message: {
        message_id: 1,
        date: 0,
        chat: { id: user.id, type: 'private', first_name: user.first_name },
        text: 'menu',
      },
    },
  } as Update;
}

export function chatMemberUpdate(status: 'kicked' | 'member', user = from()): Update {
  return {
    update_id: updateId++,
    my_chat_member: {
      chat: { id: user.id, type: 'private', first_name: user.first_name },
      from: user,
      date: 0,
      old_chat_member: { status: status === 'kicked' ? 'member' : 'kicked', user: botInfo, ...(status === 'kicked' ? {} : { until_date: 0 }) },
      new_chat_member: { status, user: botInfo, ...(status === 'kicked' ? { until_date: 0 } : {}) },
    },
  } as Update;
}

type Button = { text: string; web_app?: { url: string }; url?: string; callback_data?: string };

export function buttons(call: ApiCall | undefined): Button[] {
  const markup = call?.payload.reply_markup as { inline_keyboard?: Button[][] } | undefined;
  return markup?.inline_keyboard?.flat() ?? [];
}
