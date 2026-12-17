import { useLanguageStore, type Lang } from './language-store';

/** The chosen language, read outside React (formatters, validation). */
export const currentLang = (): Lang => useLanguageStore.getState().lang;
