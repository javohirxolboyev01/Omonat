import { describe, expect, it, vi } from 'vitest';
import { BUSINESS_RULES } from '@topdim/constants';
import { dictionaries } from '../src/i18n';
import { buttons, callbackUpdate, chatMemberUpdate, commandUpdate, contactUpdate, makeHarness, textUpdate } from './harness';

const en = dictionaries.en;

describe('/help, /about, /privacy, /language, /support', () => {
  it('/help states the real fee and 0% commission from the business rules', async () => {
    const h = makeHarness();
    await h.bot.handleUpdate(commandUpdate('/help'));
    const text = String(h.sent()[0]?.payload.text);
    expect(text).toContain('5,000\u00a0UZS');
    expect(text).toContain(`<b>${BUSINESS_RULES.REWARD_COMMISSION_PERCENT}%</b>`);
    expect(BUSINESS_RULES.REWARD_COMMISSION_PERCENT).toBe(0);
  });

  it('formats the fee in Uzbek with a space separator', async () => {
    const h = makeHarness({ api: { syncUser: vi.fn(async () => ({ userId: 'u', language: 'uz-Latn' as const, status: 'ACTIVE' as const, isNew: false })) } });
    await h.bot.handleUpdate(commandUpdate('/help'));
    expect(String(h.sent()[0]?.payload.text)).toContain('5\u00a0000\u00a0soʻm');
  });

  it('/privacy links to the policy page in the Mini App', async () => {
    const h = makeHarness();
    await h.bot.handleUpdate(commandUpdate('/privacy'));
    expect(buttons(h.sent()[0])[0]?.web_app?.url).toBe('https://app.topdim.test/policies/privacy');
  });

  it('/language opens Mini App settings', async () => {
    const h = makeHarness();
    await h.bot.handleUpdate(commandUpdate('/language'));
    expect(buttons(h.sent()[0])[0]?.web_app?.url).toBe('https://app.topdim.test/settings');
  });

  it('/support mentions the support account', async () => {
    const h = makeHarness();
    await h.bot.handleUpdate(commandUpdate('/support'));
    expect(String(h.sent()[0]?.payload.text)).toContain('@topdim_support');
  });
});

describe('callback queries', () => {
  it.each(['help', 'about', 'privacy', 'support', 'menu'])('answers "%s" and replies', async (data) => {
    const h = makeHarness();
    await h.bot.handleUpdate(callbackUpdate(data));
    expect(h.calls.some((c) => c.method === 'answerCallbackQuery')).toBe(true);
    expect(h.sent()).toHaveLength(1);
  });

  it('answers unknown callback data without replying', async () => {
    const h = makeHarness();
    await h.bot.handleUpdate(callbackUpdate('stale-button'));
    expect(h.calls.map((c) => c.method)).toEqual(['answerCallbackQuery']);
  });
});

describe('phone sharing', () => {
  it('/phone shows a request_contact keyboard', async () => {
    const h = makeHarness();
    await h.bot.handleUpdate(commandUpdate('/phone'));
    const markup = h.sent()[0]?.payload.reply_markup as { keyboard: Array<Array<{ request_contact?: boolean }>> };
    expect(markup.keyboard[0]?.[0]?.request_contact).toBe(true);
  });

  it('rejects someone else’s contact and does not store it', async () => {
    const h = makeHarness();
    await h.bot.handleUpdate(contactUpdate(777));
    expect(h.api.saveContact).not.toHaveBeenCalled();
    expect(String(h.sent()[0]?.payload.text)).toContain('only share your own number');
  });

  it('rejects a contact without a Telegram user id', async () => {
    const h = makeHarness();
    await h.bot.handleUpdate(contactUpdate(undefined));
    expect(h.api.saveContact).not.toHaveBeenCalled();
  });

  it('stores the user’s own contact and removes the keyboard', async () => {
    const h = makeHarness();
    await h.bot.handleUpdate(contactUpdate(42, '+998901112233'));
    expect(h.api.saveContact).toHaveBeenCalledWith(42, '+998901112233');
    const [msg] = h.sent();
    expect(msg?.payload.text).toBe(en['phone.success']);
    expect(msg?.payload.reply_markup).toEqual({ remove_keyboard: true });
  });

  it('reports a friendly error when the API fails', async () => {
    const h = makeHarness({ api: { saveContact: vi.fn(async () => Promise.reject(new Error('500'))) } });
    await h.bot.handleUpdate(contactUpdate(42));
    expect(h.sent()[0]?.payload.text).toBe(en['phone.error']);
  });

  it('cancel button (any language) removes the keyboard', async () => {
    const h = makeHarness();
    await h.bot.handleUpdate(textUpdate(dictionaries.ru['btn.cancel']));
    expect(h.sent()[0]?.payload.reply_markup).toEqual({ remove_keyboard: true });
  });
});

describe('my_chat_member', () => {
  it('reports when the user blocks and unblocks the bot', async () => {
    const h = makeHarness();
    await h.bot.handleUpdate(chatMemberUpdate('kicked'));
    expect(h.api.setBotStatus).toHaveBeenLastCalledWith(42, true);
    await h.bot.handleUpdate(chatMemberUpdate('member'));
    expect(h.api.setBotStatus).toHaveBeenLastCalledWith(42, false);
    expect(h.api.syncUser).not.toHaveBeenCalled();
    expect(h.sent()).toHaveLength(0);
  });
});

describe('error handling', () => {
  it('a failing Telegram call is caught and does not throw out of handleUpdate', async () => {
    const h = makeHarness();
    h.bot.api.config.use(async (prev, method, payload, signal) => {
      const body = payload as { text?: string; caption?: string };
      // Both the verse photo and its plain-text fallback fail.
      if ((body.text ?? body.caption)?.includes('TOPDIM')) throw new Error('boom');
      return prev(method, payload, signal);
    });
    await expect(h.bot.handleUpdate(commandUpdate('/start'))).resolves.toBeUndefined();
    expect(h.sent().some((c) => c.payload.text === en['error.generic'])).toBe(true);
  });
});
