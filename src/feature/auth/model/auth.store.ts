import { create } from 'zustand';

import type { AuthState, AuthUser } from './auth.types';

interface AuthStore {
  auth: AuthState;
  setAuth: (auth: AuthState) => void;
}

export const useAuthStore = create<AuthStore>((set) => ({
  auth: { status: 'loading' },
  setAuth: (auth) => set({ auth }),
}));

export const useAuthState = (): AuthState =>
  useAuthStore((state) => state.auth);

/** The signed-in player, null otherwise. */
export const useAuthUser = (): AuthUser | null =>
  useAuthStore(({ auth }) => (auth.status === 'signedIn' ? auth.user : null));
