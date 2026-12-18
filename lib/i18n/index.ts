import { useCallback } from 'react';
import { HI } from './hi';
import { translateServerMessage } from './server-messages';
import { useLanguageStore, type Lang } from './language-store';

export type Vars = Record<string, string | number>;
/** Translates an English UI string (the key) into the current language, filling {placeholders}. */
export type T = (key: string, vars?: Vars) => string;

const fill = (text: string, vars?: Vars): string =>
  vars ? text.replace(/\{(\w+)\}/g, (m, name: string) => (name in vars ? String(vars[name]) : m)) : text;

const warned = new Set<string>();

/** Translation for any language, usable outside React (validation, alert builders, toasts). */
export const translate = (lang: Lang, key: string, vars?: Vars): string => {
  // A missing label (e.g. a role this app does not know) shows as nothing instead of breaking the page.
  if (typeof key !== 'string') return '';
  if (lang === 'en') return fill(key, vars);
  const hi = HI[key];
  if (hi === undefined) {
    // Text that came from the backend (e.g. a 409 message kept in form state).
    const server = translateServerMessage(key);
    if (server !== key) return fill(server, vars);
    if (process.env.NODE_ENV !== 'production' && !warned.has(key)) {
      warned.add(key);
      console.warn(`[i18n] No Hindi for: "${key}"`);
    }
    return fill(key, vars);
  }
  return fill(hi, vars);
};

/** English translator: the keys are the English text. */
export const tEn: T = (key, vars) => fill(key, vars);

import { currentLang } from './current-lang';
export { currentLang };

/** Translate with the current language, outside React (e.g. inside an async handler). */
export const t: T = (key, vars) => translate(currentLang(), key, vars);

/** Hook: re-renders the component when the language changes. */
export const useT = (): T => {
  const lang = useLanguageStore((s) => s.lang);
  return useCallback<T>((key, vars) => translate(lang, key, vars), [lang]);
};

export const useLang = (): Lang => useLanguageStore((s) => s.lang);

/**
 * Count-aware text: pick the singular or plural English key, then translate.
 * tn(t, 1, '{n} piece', '{n} pieces') → "1 piece" / "1 पीस".
 */
export const tn = (tr: T, n: number, one: string, many: string, vars?: Vars): string =>
  tr(n === 1 ? one : many, { n, ...vars });

/** Messages from the backend, in the current language when a translation is known. */
export const serverMessage = (message: string, lang: Lang = currentLang()): string =>
  lang === 'en' ? message : translateServerMessage(message);

export { useLanguageStore, hydrateLanguage, type Lang } from './language-store';
