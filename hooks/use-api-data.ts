'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { errorMessage } from '@/lib/api';
import { useLang } from '@/lib/i18n';

interface ApiData<T> {
  data: T | null;
  error: string | null;
  /**
   * True until the data for the current `deps` has arrived (first load, and again whenever `deps` change).
   * A plain `reload()` keeps it false, so later refreshes keep showing the old data.
   */
  loading: boolean;
  reload: () => Promise<void>;
}

const sameDeps = (a: unknown[] | null, b: unknown[]) =>
  !!a && a.length === b.length && a.every((v, i) => Object.is(v, b[i]));

/**
 * Loads data from the backend and reloads when `deps` change.
 * Late answers from an earlier request are ignored, so fast filter changes never show stale data.
 * `data` may still hold the previous deps' answer while `loading` is true; an `error` is only ever the current one's.
 */
export const useApiData = <T,>(load: () => Promise<T>, deps: unknown[]): ApiData<T> => {
  const [data, setData] = useState<T | null>(null);
  // Keep the error itself, so its message follows a language switch made after it happened.
  const [error, setError] = useState<unknown>(null);
  // Which `deps` generation the current data / error belong to (-1: nothing has arrived yet).
  const [settledGen, setSettledGen] = useState(-1);
  const requestId = useRef(0);
  const loadRef = useRef(load);
  loadRef.current = load;

  // Count deps changes during render, so the very first render with new deps already reports loading
  // (an effect would run one frame too late and flash the old answer, e.g. "not found").
  const gen = useRef(-1);
  const prevDeps = useRef<unknown[] | null>(null);
  if (!sameDeps(prevDeps.current, deps)) {
    gen.current += 1;
    prevDeps.current = deps;
  }

  const reload = useCallback(async () => {
    const id = ++requestId.current;
    const forGen = gen.current;
    try {
      const next = await loadRef.current();
      if (id !== requestId.current) return;
      setData(next);
      setError(null);
    } catch (err) {
      if (id !== requestId.current) return;
      setError(err);
    } finally {
      if (id === requestId.current) setSettledGen(forGen);
    }
  }, []);

  useEffect(() => {
    void reload();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);

  const loading = settledGen !== gen.current;
  // Subscribing to the language re-renders the caller, so the error text follows the toggle.
  const lang = useLang();
  return { data, error: loading || error === null ? null : errorMessage(error, lang), loading, reload };
};
