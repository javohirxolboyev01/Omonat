import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  applyTheme,
  canRequestContact,
  confirmDialog,
  getCurrentLocation,
  getInitData,
  getStartParam,
  getWebApp,
  haptic,
  initTelegram,
  isInTelegram,
  openLink,
  openTelegramLink,
  requestContact,
  supports,
} from './telegram';

type W = { Telegram?: unknown };

afterEach(() => {
  delete (window as W).Telegram;
  vi.restoreAllMocks();
});

describe('telegram wrapper outside Telegram', () => {
  it('reports no WebApp when the SDK is missing', () => {
    expect(getWebApp()).toBeNull();
    expect(isInTelegram()).toBe(false);
    expect(getInitData()).toBeNull();
    expect(getStartParam()).toBeNull();
    expect(supports('6.0')).toBe(false);
    expect(canRequestContact()).toBe(false);
  });

  it('treats an SDK without initData (plain browser) as outside Telegram', () => {
    const isVersionAtLeast = vi.fn(() => true);
    (window as W).Telegram = { WebApp: { initData: '', initDataUnsafe: {}, isVersionAtLeast } };
    expect(getWebApp()).not.toBeNull();
    expect(isInTelegram()).toBe(false);
    expect(getInitData()).toBeNull();
    expect(supports('6.0')).toBe(false);
  });

  it('boot, theme and haptics are safe no-ops', () => {
    expect(() => initTelegram()).not.toThrow();
    expect(() => applyTheme()).not.toThrow();
    expect(['light', 'dark']).toContain(document.documentElement.dataset.theme);
    expect(() => {
      haptic.impact();
      haptic.success();
      haptic.error();
      haptic.selection();
    }).not.toThrow();
  });

  it('falls back to window.open and window.confirm', async () => {
    const open = vi.spyOn(window, 'open').mockImplementation(() => null);
    openLink('https://example.com');
    openTelegramLink('https://t.me/example');
    expect(open).toHaveBeenCalledTimes(2);
    expect(open).toHaveBeenCalledWith('https://example.com', '_blank', 'noopener,noreferrer');

    vi.spyOn(window, 'confirm').mockReturnValue(true);
    await expect(confirmDialog('Sure?')).resolves.toBe(true);
  });

  it('cannot request a contact and resolves location to null without geolocation', async () => {
    await expect(requestContact()).resolves.toBe(false);
    const original = navigator.geolocation;
    Object.defineProperty(navigator, 'geolocation', { value: undefined, configurable: true });
    await expect(getCurrentLocation()).resolves.toBeNull();
    Object.defineProperty(navigator, 'geolocation', { value: original, configurable: true });
  });
});

describe('telegram wrapper inside Telegram', () => {
  it('uses the native APIs and theme params', async () => {
    const app = {
      initData: 'query_id=1&hash=abc',
      initDataUnsafe: { start_param: 'lost' },
      colorScheme: 'dark',
      themeParams: { bg_color: '#111111' },
      isVersionAtLeast: () => true,
      ready: vi.fn(),
      expand: vi.fn(),
      onEvent: vi.fn(),
      openLink: vi.fn(),
      showConfirm: vi.fn((_m: string, cb: (ok: boolean) => void) => cb(false)),
      HapticFeedback: { impactOccurred: vi.fn(), notificationOccurred: vi.fn(), selectionChanged: vi.fn() },
    };
    (window as W).Telegram = { WebApp: app };
    expect(isInTelegram()).toBe(true);
    expect(getInitData()).toBe('query_id=1&hash=abc');
    expect(getStartParam()).toBe('lost');
    initTelegram();
    expect(app.ready).toHaveBeenCalled();
    expect(document.documentElement.dataset.theme).toBe('dark');
    expect(document.documentElement.style.getPropertyValue('--tg-bg')).toBe('#111111');
    openLink('https://example.com');
    expect(app.openLink).toHaveBeenCalledWith('https://example.com');
    await expect(confirmDialog('Sure?')).resolves.toBe(false);
    haptic.success();
    expect(app.HapticFeedback.notificationOccurred).toHaveBeenCalledWith('success');
  });
});
