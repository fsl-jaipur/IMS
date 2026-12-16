import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import { AUTH_STORAGE_KEY } from './constants';
import type { AuthUser } from './types';

interface AuthState {
  token: string | null;
  user: AuthUser | null;
  /** True once the saved login has been read on the client. */
  hydrated: boolean;
  /** True after the user pressed Log out (as opposed to the session expiring). */
  signedOut: boolean;
  setSession: (token: string, user: AuthUser) => void;
  setUser: (user: AuthUser) => void;
  /** `onPurpose`: the user pressed Log out, so the next login starts at the home screen. */
  logout: (onPurpose?: boolean) => void;
}

export const useAuthStore = create<AuthState>()(
  persist(
    (set) => ({
      token: null,
      user: null,
      hydrated: false,
      signedOut: false,
      setSession: (token, user) => set({ token, user, signedOut: false }),
      setUser: (user) => set({ user }),
      logout: (onPurpose = false) => set({ token: null, user: null, signedOut: onPurpose }),
    }),
    {
      name: AUTH_STORAGE_KEY,
      version: 1,
      storage: createJSONStorage(() => localStorage),
      skipHydration: true,
      partialize: (s) => ({ token: s.token, user: s.user }),
    },
  ),
);

/** Reads the saved login once on the client; safe to call more than once. */
export const hydrateAuth = async (): Promise<void> => {
  try {
    await useAuthStore.persist.rehydrate();
  } catch {
    useAuthStore.setState({ token: null, user: null });
  } finally {
    useAuthStore.setState({ hydrated: true });
  }
};
