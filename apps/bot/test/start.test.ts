import { describe, expect, it, vi } from 'vitest';
import { dictionaries } from '../src/i18n';
import { activeUser, buttons, commandUpdate, makeHarness } from './harness';

const LISTING_ID = '0f8fad5b-d9cb-469f-a165-70867728950e';
const LISTING_HEX = LISTING_ID.replace(/-/g, '');
const en = dictionaries.en;

describe('/start and deep links', () => {
  it('plain /start shows the intro with Mini App buttons and syncs the user', async () => {
    const h = makeHarness();
    await h.bot.handleUpdate(commandUpdate('/start'));
    expect(h.api.syncUser).toHaveBeenCalledWith(expect.objectContaining({ id: 42, first_name: 'Aziza' }));
    const [msg] = h.sent();
    expect(msg?.payload.text).toContain('<b>Omonat</b>');
    expect(msg?.payload.parse_mode).toBe('HTML');
    const b = buttons(msg);
    expect(b.find((x) => x.text === en['btn.open'])?.web_app?.url).toBe('https://app.topdim.test');
    expect(b.find((x) => x.text === en['btn.lost'])?.web_app?.url).toBe('https://app.topdim.test?startapp=lost');
    expect(b.find((x) => x.text === en['btn.found'])?.web_app?.url).toBe('https://app.topdim.test?startapp=found');
    expect(b.find((x) => x.text === en['btn.search'])?.web_app?.url).toBe('https://app.topdim.test?startapp=search');
    expect(b.find((x) => x.text === en['btn.help'])?.callback_data).toBe('help');
    expect(b.find((x) => x.text === en['btn.support'])?.url).toBe('https://t.me/topdim_support');
  });

  it('plain /start sends the verse picture with the welcome text as its caption', async () => {
    const h = makeHarness();
    await h.bot.handleUpdate(commandUpdate('/start'));
    await h.bot.handleUpdate(commandUpdate('/start'));
    const photos = h.calls.filter((c) => c.method === 'sendPhoto');
    expect(photos).toHaveLength(2);
    expect(photos[0]?.payload.caption).toContain('<b>Omonat</b>');
    expect(photos[0]?.payload.parse_mode).toBe('HTML');
    expect(photos[1]?.payload.photo).toBe('verse-file-id'); // re-uses Telegram's file_id, no second upload
  });

  it('/start always re-syncs (bypasses the cache) so a returning user unblocks the bot', async () => {
    const h = makeHarness();
    await h.bot.handleUpdate(commandUpdate('/start'));
    await h.bot.handleUpdate(commandUpdate('/start'));
    expect(h.api.syncUser).toHaveBeenCalledTimes(2);
    await h.bot.handleUpdate(commandUpdate('/help'));
    expect(h.api.syncUser).toHaveBeenCalledTimes(2); // cached for other commands
  });

  it.each([
    ['lost', 'btn.lost'],
    ['found', 'btn.found'],
    ['search', 'btn.search'],
  ] as const)('/start %s opens the matching Mini App screen', async (param, key) => {
    const h = makeHarness();
    await h.bot.handleUpdate(commandUpdate(`/start ${param}`));
    const b = buttons(h.sent()[0]);
    expect(b.find((x) => x.text === en[key])?.web_app?.url).toBe(`https://app.topdim.test?startapp=${param}`);
  });

  it('/start listing_<hex> shows an escaped preview and opens that listing', async () => {
    const listingPreview = vi.fn(async () => ({
      id: LISTING_ID,
      title: 'Black <Samsung> & case',
      type: 'FOUND' as const,
      status: 'ACTIVE' as const,
      regionName: 'Tashkent',
    }));
    const h = makeHarness({ api: { listingPreview } });
    await h.bot.handleUpdate(commandUpdate(`/start listing_${LISTING_HEX}`));
    expect(listingPreview).toHaveBeenCalledWith(LISTING_ID, 'en');
    const [msg] = h.sent();
    expect(msg?.payload.text).toContain('Black &lt;Samsung&gt; &amp; case');
    expect(msg?.payload.text).toContain('Found');
    const b = buttons(msg);
    expect(b.find((x) => x.text === en['btn.openListing'])?.web_app?.url).toBe(
      `https://app.topdim.test?startapp=listing_${LISTING_HEX}`,
    );
    expect(b.some((x) => x.url === `https://t.me/topdim_test_bot/app?startapp=listing_${LISTING_HEX}`)).toBe(true);
  });

  it('falls back to the main menu when the listing is not public (API 404)', async () => {
    const h = makeHarness({ api: { listingPreview: vi.fn(async () => null) } });
    await h.bot.handleUpdate(commandUpdate(`/start listing_${LISTING_HEX}`));
    const [msg] = h.sent();
    expect(msg?.payload.text).toContain(en['start.listingUnavailable']);
    expect(buttons(msg).some((x) => x.text === en['btn.open'])).toBe(true);
  });

  it('still offers the listing button when the API is unreachable', async () => {
    const h = makeHarness({ api: { listingPreview: vi.fn(async () => Promise.reject(new Error('ECONNREFUSED'))) } });
    await h.bot.handleUpdate(commandUpdate(`/start listing_${LISTING_HEX}`));
    expect(buttons(h.sent()[0]).some((x) => x.web_app?.url.endsWith(`listing_${LISTING_HEX}`))).toBe(true);
  });

  it('/start conv_<hex> opens the conversation', async () => {
    const h = makeHarness();
    await h.bot.handleUpdate(commandUpdate(`/start conv_${LISTING_HEX}`));
    expect(buttons(h.sent()[0]).find((x) => x.text === en['btn.openConversation'])?.web_app?.url).toBe(
      `https://app.topdim.test?startapp=conv_${LISTING_HEX}`,
    );
  });

  it.each(['listing_123', 'listing_' + 'z'.repeat(32), 'drop table', 'a'.repeat(65), '<b>'])(
    'invalid parameter %j shows a gentle note and the main menu',
    async (param) => {
      const h = makeHarness();
      await h.bot.handleUpdate(commandUpdate(`/start ${param}`));
      expect(h.api.listingPreview).not.toHaveBeenCalled();
      const [msg] = h.sent();
      expect(msg?.payload.text).toContain(en['start.invalidLink']);
      expect(buttons(msg).some((x) => x.text === en['btn.open'])).toBe(true);
    },
  );

  it('still answers /start with buttons when the API is down, in the Telegram language', async () => {
    const h = makeHarness({ api: { syncUser: vi.fn(async () => Promise.reject(new Error('down'))) } });
    const update = commandUpdate('/start');
    (update.message!.from as { language_code?: string }).language_code = 'uz';
    await h.bot.handleUpdate(update);
    const [msg] = h.sent();
    expect(buttons(msg).some((x) => x.text === dictionaries['uz-Latn']['btn.open'])).toBe(true);
  });

  it('answers in Uzbek even when Telegram reports Russian', async () => {
    const h = makeHarness({ api: { syncUser: vi.fn(async () => Promise.reject(new Error('down'))) } });
    const update = commandUpdate('/start');
    (update.message!.from as { language_code?: string }).language_code = 'ru';
    await h.bot.handleUpdate(update);
    expect(buttons(h.sent()[0]).some((x) => x.text === dictionaries['uz-Latn']['btn.open'])).toBe(true);
  });

  it('replies in the language stored in the profile, not the Telegram one', async () => {
    const h = makeHarness({ api: { syncUser: vi.fn(async () => activeUser('uz-Cyrl')) } });
    await h.bot.handleUpdate(commandUpdate('/start'));
    expect(buttons(h.sent()[0]).some((x) => x.text === dictionaries['uz-Cyrl']['btn.open'])).toBe(true);
  });

  it('uses plain URL buttons when WEB_APP_URL is not https (local development)', async () => {
    const h = makeHarness({ config: { WEB_APP_URL: 'http://localhost:5173' } });
    await h.bot.handleUpdate(commandUpdate('/start lost'));
    const b = buttons(h.sent()[0]);
    expect(b.every((x) => !x.web_app)).toBe(true);
    expect(b.find((x) => x.text === en['btn.lost'])?.url).toBe('http://localhost:5173?startapp=lost');
  });
});

describe('security & restrictions', () => {
  it('escapes HTML in the user first name', async () => {
    const h = makeHarness();
    const update = commandUpdate('/start');
    (update.message!.from as { first_name: string }).first_name = '<a href="x">Eve</a> & co';
    await h.bot.handleUpdate(update);
    const text = String(h.sent()[0]?.payload.text);
    expect(text).toContain('&lt;a href=&quot;x&quot;&gt;Eve&lt;/a&gt; &amp; co');
    expect(text).not.toContain('<a href');
  });

  it.each(['/start', '/start lost', '/language', '/phone'])(
    'a suspended user gets a notice and no Mini App buttons (%s)',
    async (cmd) => {
      const h = makeHarness({
        api: { syncUser: vi.fn(async () => ({ ...activeUser(), status: 'SUSPENDED' as const })) },
      });
      await h.bot.handleUpdate(commandUpdate(cmd));
      const [msg] = h.sent();
      expect(msg?.payload.text).toContain('@topdim_support');
      const b = buttons(msg);
      expect(b.every((x) => !x.web_app)).toBe(true);
      expect(b).toEqual([{ text: dictionaries.en['btn.support'], url: 'https://t.me/topdim_support' }]);
    },
  );

  it('ignores commands in group chats', async () => {
    const h = makeHarness();
    const update = commandUpdate('/start');
    (update.message as unknown as { chat: unknown }).chat = { id: -100, type: 'group', title: 'g' };
    await h.bot.handleUpdate(update);
    expect(h.sent()).toHaveLength(0);
    expect(h.api.syncUser).not.toHaveBeenCalled();
  });
});
