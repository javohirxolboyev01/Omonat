import { ApiClient } from '@omonat/api-client';
import { isLanguage, type Language } from '@omonat/constants';
import i18n from 'i18next';
import { ENV } from '../lib/env';
import { createTokenStore } from './token-store';
import { apiFetch } from './xhr-fetch';

export const tokenStore = createTokenStore();

/** Set by the auth provider: re-runs Telegram authentication when the refresh token is rejected. */
let reauthenticate: (() => Promise<boolean>) | null = null;
export function setReauthenticate(fn: (() => Promise<boolean>) | null): void {
  reauthenticate = fn;
}

export const api = new ApiClient({
  baseUrl: ENV.apiBaseUrl,
  fetchImpl: apiFetch,
  tokens: tokenStore,
  getLanguage: () => (isLanguage(i18n.language) ? (i18n.language as Language) : ENV.defaultLanguage),
  onSessionExpired: () => (reauthenticate ? reauthenticate() : Promise.resolve(false)),
});
