'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { HIGHLIGHT_MS } from '@/lib/constants';

/** Briefly marks one row id as highlighted, e.g. after it was added. */
export const useHighlight = (): [string | null, (id: string) => void] => {
  const [id, setId] = useState<string | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout>>();

  const flash = useCallback((next: string) => {
    clearTimeout(timer.current);
    setId(next);
    timer.current = setTimeout(() => setId(null), HIGHLIGHT_MS);
  }, []);

  useEffect(() => () => clearTimeout(timer.current), []);
  return [id, flash];
};
