import type { AuthTokens } from '@omonat/shared-types';
import type { TokenStore } from '@omonat/api-client';

const KEY = 'topdim.auth';

/**
 * Tokens live in memory and in sessionStorage (cleared when the Mini App is closed).
 * Every launch re-authenticates with fresh Telegram initData anyway.
 */
export function createTokenStore(storage: Storage | null = safeSessionStorage()): TokenStore {
  let tokens: AuthTokens | null = null;
  try {
    const raw = storage?.getItem(KEY);
    tokens = raw ? (JSON.parse(raw) as AuthTokens) : null;
  } catch {
    tokens = null;
  }
  return {
    get: () => tokens,
    set: (next) => {
      tokens = next;
      try {
        if (next) storage?.setItem(KEY, JSON.stringify(next));
        else storage?.removeItem(KEY);
      } catch {
        /* storage may be unavailable (private mode); memory copy is enough */
      }
    },
  };
}

function safeSessionStorage(): Storage | null {
  try {
    return typeof window !== 'undefined' ? window.sessionStorage : null;
  } catch {
    return null;
  }
}
