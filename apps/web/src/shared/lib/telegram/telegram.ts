import type { TelegramLocationData, TelegramWebApp } from './types';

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

/** The app has one, always-light palette (see styles/index.css); Telegram's own colors are matched to it. */
export const APP_BACKGROUND = '#ffffff';

/** Pin the light theme and paint Telegram's header, background and bottom bar white to match the app. */
export function applyTheme(root: HTMLElement = document.documentElement): void {
  root.dataset.theme = 'light';
  root.style.colorScheme = 'light';
  const app = getWebApp();
  if (!app || !isInTelegram()) return;
  try {
    app.setHeaderColor?.(APP_BACKGROUND);
    app.setBackgroundColor?.(APP_BACKGROUND);
    app.setBottomBarColor?.(APP_BACKGROUND);
  } catch {
    // Older clients reject custom colors; the defaults are fine.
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

function isTextField(el: EventTarget | null): el is HTMLElement {
  if (!(el instanceof HTMLElement)) return false;
  if (el instanceof HTMLTextAreaElement || el.isContentEditable) return true;
  return el instanceof HTMLInputElement && !['checkbox', 'radio', 'button', 'submit', 'range', 'file', 'color'].includes(el.type);
}

/**
 * Keep the page still and the field in view:
 * - block pinch and double-tap zoom (iOS ignores user-scalable=no, so cancel its gesture events);
 * - flag <html data-keyboard> while a text field is focused, so fixed bars can step aside;
 * - once the keyboard has opened, scroll the focused field to the middle of what is left of the screen.
 */
export function initViewportGuards(root: HTMLElement = document.documentElement): void {
  const block = (e: Event) => e.preventDefault();
  for (const type of ['gesturestart', 'gesturechange', 'gestureend']) document.addEventListener(type, block, { passive: false });
  document.addEventListener(
    'touchmove',
    (e) => {
      if (e.touches.length > 1) e.preventDefault();
    },
    { passive: false },
  );

  document.addEventListener('focusin', (e) => {
    if (!isTextField(e.target)) return;
    const field = e.target;
    root.dataset.keyboard = 'open';
    window.setTimeout(() => field.scrollIntoView({ block: 'center', behavior: 'smooth' }), 300);
  });
  document.addEventListener('focusout', () => {
    // Moving focus between fields fires focusout then focusin; only clear when nothing editable is focused.
    window.setTimeout(() => {
      if (!isTextField(document.activeElement)) delete root.dataset.keyboard;
    }, 50);
  });
}

/** Call once on boot. */
export function initTelegram(): void {
  const app = getWebApp();
  applyTheme();
  initViewportGuards();
  if (!app || !isInTelegram()) return;
  app.ready();
  app.expand();
  app.disableVerticalSwipes?.();
  applyInsets();
  const refreshInsets = () => applyInsets();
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
