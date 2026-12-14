import type { DeepLink } from '@topdim/constants';
import { create } from 'zustand';

export type AuthStatus = 'loading' | 'authenticated' | 'no-telegram' | 'suspended' | 'error';

interface AuthState {
  status: AuthStatus;
  deepLink: DeepLink | null;
  error: unknown;
  set: (patch: Partial<Omit<AuthState, 'set'>>) => void;
}

export const useAuthStore = create<AuthState>((set) => ({
  status: 'loading',
  deepLink: null,
  error: null,
  set: (patch) => set(patch),
}));
