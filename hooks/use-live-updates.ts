'use client';

import { useEffect, useRef, useState } from 'react';
import { liveStreamUrl } from '@/lib/api';
import { useAuthStore } from '@/lib/auth-store';
import { LIVE_RELOAD_DEBOUNCE_MS } from '@/lib/constants';

/**
 * Listens to the backend's live stream (/api/dashboard/stream) and calls `onChange`
 * after any department saves an entry. A burst of saves causes one call.
 * Returns whether the stream is connected (the browser reconnects by itself if it drops).
 */
export const useLiveUpdates = (onChange: () => void, enabled = true): boolean => {
  const token = useAuthStore((s) => s.token);
  const [connected, setConnected] = useState(false);
  const onChangeRef = useRef(onChange);
  onChangeRef.current = onChange;

  useEffect(() => {
    const url = enabled && token ? liveStreamUrl() : null;
    if (!url || typeof EventSource === 'undefined') return;

    let timer: ReturnType<typeof setTimeout> | undefined;
    const source = new EventSource(url);
    source.addEventListener('ready', () => setConnected(true));
    source.addEventListener('production', () => {
      clearTimeout(timer);
      timer = setTimeout(() => onChangeRef.current(), LIVE_RELOAD_DEBOUNCE_MS);
    });
    source.onerror = () => setConnected(false);

    return () => {
      clearTimeout(timer);
      source.close();
      setConnected(false);
    };
  }, [token, enabled]);

  return connected;
};
