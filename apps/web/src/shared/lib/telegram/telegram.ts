import type { TelegramLocationData, TelegramThemeParams, TelegramWebApp } from './types';

/**
 * Typed, null-safe wrapper over Telegram.WebApp.
 * Every function degrades gracefully in a normal browser (development, desktop preview).
 */

export function getWebApp(): TelegramWebApp | null {
  if (typeof window === 'undefined') return null;
  const app = window.Telegram?.WebApp;
  // The SDK script defines WebApp even outside Telegram; initData is empty there.
  return app ?? null;
}

/** True only when actually running inside a Telegram client. */
export function isInTelegram(): boolean {
  const app = getWebApp();
  return Boolean(app && app.initData);
}

export function getInitData(): string | null {
  const app = getWebApp();
  return app?.initData ? app.initData : null;
}

export function getStartParam(): string | null {
  return getWebApp()?.initDataUnsafe?.start_param ?? null;
}

export function supports(version: string): boolean {
  const app = getWebApp();
  return Boolean(app && isInTelegram() && app.isVersionAtLeast(version));
}

const THEME_VARS: Array<[keyof TelegramThemeParams, string]> = [
  ['bg_color', '--tg-bg'],
  ['secondary_bg_color', '--tg-secondary-bg'],
  ['section_bg_color', '--tg-section-bg'],
  ['text_color', '--tg-text'],
  ['hint_color', '--tg-hint'],
  ['link_color', '--tg-link'],
  ['button_color', '--tg-button'],
  ['button_text_color', '--tg-button-text'],
  ['accent_text_color', '--tg-accent'],
  ['destructive_text_color', '--tg-destructive'],
  ['section_separator_color', '--tg-separator'],
  ['subtitle_text_color', '--tg-subtitle'],
];

/** Copy Telegram theme params into CSS custom properties (consumed by the Tailwind theme). */
export function applyTheme(root: HTMLElement = document.documentElement): void {
  const app = getWebApp();
  const scheme = app && isInTelegram() ? app.colorScheme : matchMedia?.('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
  root.dataset.theme = scheme;
  root.style.colorScheme = scheme;
  if (!app || !isInTelegram()) return;
  for (const [param, cssVar] of THEME_VARS) {
    const value = app.themeParams[param];
    if (value) root.style.setProperty(cssVar, value);
    else root.style.removeProperty(cssVar);
  }
}

function applyInsets(root: HTMLElement = document.documentElement): void {
  const app = getWebApp();
  if (!app || !isInTelegram()) return;
  const set = (prefix: string, inset?: { top: number; bottom: number; left: number; right: number }) => {
    if (!inset) return;
    for (const side of ['top', 'bottom', 'left', 'right'] as const) {
      root.style.setProperty(`--app-${prefix}-${side}`, `${inset[side]}px`);
    }
  };
  set('safe', app.safeAreaInset);
  set('content-safe', app.contentSafeAreaInset);
  root.style.setProperty('--app-viewport-height', `${app.viewportStableHeight || window.innerHeight}px`);
}

/** Call once on boot. */
export function initTelegram(): void {
  const app = getWebApp();
  applyTheme();
  if (!app || !isInTelegram()) return;
  app.ready();
  app.expand();
  app.disableVerticalSwipes?.();
  applyInsets();
  const refreshTheme = () => applyTheme();
  const refreshInsets = () => applyInsets();
  app.onEvent('themeChanged', refreshTheme);
  app.onEvent('viewportChanged', refreshInsets);
  app.onEvent('safeAreaChanged', refreshInsets);
  app.onEvent('contentSafeAreaChanged', refreshInsets);
}

export function openLink(url: string): void {
  const app = getWebApp();
  if (app && isInTelegram()) app.openLink(url);
  else window.open(url, '_blank', 'noopener,noreferrer');
}

export function openTelegramLink(url: string): void {
  const app = getWebApp();
  if (app && isInTelegram()) app.openTelegramLink(url);
  else window.open(url, '_blank', 'noopener,noreferrer');
}

export function confirmDialog(message: string): Promise<boolean> {
  const app = getWebApp();
  if (app && supports('6.2')) {
    return new Promise((resolve) => app.showConfirm(message, (ok) => resolve(ok)));
  }
  return Promise.resolve(window.confirm(message));
}

export function requestContact(): Promise<boolean> {
  const app = getWebApp();
  if (!app || !supports('6.9')) return Promise.resolve(false);
  return new Promise((resolve) => app.requestContact((shared) => resolve(shared)));
}

export function canRequestContact(): boolean {
  return supports('6.9');
}

export const haptic = {
  impact(style: 'light' | 'medium' | 'heavy' = 'light') {
    if (supports('6.1')) getWebApp()?.HapticFeedback.impactOccurred(style);
  },
  success() {
    if (supports('6.1')) getWebApp()?.HapticFeedback.notificationOccurred('success');
  },
  error() {
    if (supports('6.1')) getWebApp()?.HapticFeedback.notificationOccurred('error');
  },
  selection() {
    if (supports('6.1')) getWebApp()?.HapticFeedback.selectionChanged();
  },
};

/** Current position via Telegram LocationManager (8.0+) or the browser Geolocation API. */
export function getCurrentLocation(): Promise<TelegramLocationData | null> {
  const app = getWebApp();
  const lm = app?.LocationManager;
  if (lm && supports('8.0')) {
    return new Promise((resolve) => {
      const read = () => {
        if (!lm.isLocationAvailable) return resolve(null);
        lm.getLocation((data) => resolve(data));
      };
      if (lm.isInited) read();
      else lm.init(read);
    });
  }
  if (typeof navigator === 'undefined' || !navigator.geolocation) return Promise.resolve(null);
  return new Promise((resolve) =>
    navigator.geolocation.getCurrentPosition(
      (pos) => resolve({ latitude: pos.coords.latitude, longitude: pos.coords.longitude }),
      () => resolve(null),
      { enableHighAccuracy: false, timeout: 10000, maximumAge: 60000 },
    ),
  );
}
