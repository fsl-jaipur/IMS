'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { errorMessage } from '@/lib/api';
import { useLang } from '@/lib/i18n';

interface ApiData<T> {
  data: T | null;
  error: string | null;
  /** True only for the first load; later reloads keep showing the old data. */
  loading: boolean;
  reload: () => Promise<void>;
}

/**
 * Loads data from the backend and reloads when `deps` change.
 * Late answers from an earlier request are ignored, so fast filter changes never show stale data.
 */
export const useApiData = <T,>(load: () => Promise<T>, deps: unknown[]): ApiData<T> => {
  const [data, setData] = useState<T | null>(null);
  // Keep the error itself, so its message follows a language switch made after it happened.
  const [error, setError] = useState<unknown>(null);
  const [loading, setLoading] = useState(true);
  const requestId = useRef(0);
  const loadRef = useRef(load);
  loadRef.current = load;

  const reload = useCallback(async () => {
    const id = ++requestId.current;
    try {
      const next = await loadRef.current();
      if (id !== requestId.current) return;
      setData(next);
      setError(null);
    } catch (err) {
      if (id !== requestId.current) return;
      setError(err);
    } finally {
      if (id === requestId.current) setLoading(false);
    }
  }, []);

  useEffect(() => {
    void reload();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);

  // Subscribing to the language re-renders the caller, so the error text follows the toggle.
  const lang = useLang();
  return { data, error: error === null ? null : errorMessage(error, lang), loading, reload };
};
