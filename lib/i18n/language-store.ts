import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

export type Lang = 'en' | 'hi';

export const LANG_STORAGE_KEY = 'ems-language-v1';

interface LanguageState {
  lang: Lang;
  /** True once the saved choice has been read on the client. */
  hydrated: boolean;
  setLang: (lang: Lang) => void;
}

/**
 * The language the user picked with the toggle. Saved in this browser and kept until the user
 * switches it again: navigation, refreshes, logging out and in, or a different role never change it.
 */
export const useLanguageStore = create<LanguageState>()(
  persist(
    (set) => ({
      lang: 'en',
      hydrated: false,
      setLang: (lang) => set({ lang }),
    }),
    {
      name: LANG_STORAGE_KEY,
      version: 1,
      storage: createJSONStorage(() => localStorage),
      skipHydration: true,
      partialize: (s) => ({ lang: s.lang }),
    },
  ),
);

/** Reads the saved language once on the client; safe to call more than once. */
export const hydrateLanguage = async (): Promise<void> => {
  if (useLanguageStore.getState().hydrated) return;
  try {
    await useLanguageStore.persist.rehydrate();
  } catch {
    useLanguageStore.setState({ lang: 'en' });
  } finally {
    useLanguageStore.setState({ hydrated: true });
  }
};
