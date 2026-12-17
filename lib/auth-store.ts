import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import { AUTH_STORAGE_KEY } from './constants';
import type { AuthUser } from './types';

/**
 * The login itself lives in the backend's httpOnly cookie, which this code can never read.
 * Only the user's name and role are kept here (not a credential), so screens can render
 * straight away after a refresh; the app shell checks them against /auth/me.
 */
interface AuthState {
  user: AuthUser | null;
  /** True once the saved login has been read on the client. */
  hydrated: boolean;
  /** True after the user pressed Log out (as opposed to the session expiring). */
  signedOut: boolean;
  setSession: (user: AuthUser) => void;
  setUser: (user: AuthUser) => void;
  /** `onPurpose`: the user pressed Log out, so the next login starts at the home screen. */
  logout: (onPurpose?: boolean) => void;
}

export const useAuthStore = create<AuthState>()(
  persist(
    (set) => ({
      user: null,
      hydrated: false,
      signedOut: false,
      setSession: (user) => set({ user, signedOut: false }),
      setUser: (user) => set({ user }),
      logout: (onPurpose = false) => set({ user: null, signedOut: onPurpose }),
    }),
    {
      name: AUTH_STORAGE_KEY,
      // v1 also stored the token; v2 drops it, so an old token never stays in localStorage.
      version: 2,
      migrate: (persisted) => ({ user: (persisted as { user?: AuthUser | null } | null)?.user ?? null }),
      storage: createJSONStorage(() => localStorage),
      skipHydration: true,
      partialize: (s) => ({ user: s.user }),
    },
  ),
);

/** Reads the saved login once on the client; safe to call more than once. */
export const hydrateAuth = async (): Promise<void> => {
  try {
    await useAuthStore.persist.rehydrate();
  } catch {
    useAuthStore.setState({ user: null });
  } finally {
    useAuthStore.setState({ hydrated: true });
  }
};
