'use client';

import { useEffect } from 'react';
import { create } from 'zustand';
import { api } from './api';
import { DEFAULT_SIZES } from './constants';
import type { Size } from './types';

interface SizesState {
  /** Shown sizes in their order (the defaults until the list arrives). */
  sizes: Size[];
  loaded: boolean;
  loading: boolean;
  load: (force?: boolean) => Promise<void>;
}

/** The sizes used from Stitching on. Loaded once per visit; the Sizes page reloads it after a change. */
export const useSizesStore = create<SizesState>()((set, get) => ({
  sizes: DEFAULT_SIZES,
  loaded: false,
  loading: false,
  load: async (force = false) => {
    if (get().loading || (get().loaded && !force)) return;
    set({ loading: true });
    try {
      const r = await api.lookups();
      if (r.sizes.length) set({ sizes: r.sizes.map((s) => s.name) });
      set({ loaded: true });
    } catch {
      // keep the defaults; the next screen that needs sizes tries again
    } finally {
      set({ loading: false });
    }
  },
}));

/** Sizes in their order; starts loading them the first time it is used. */
export const useSizes = (): Size[] => {
  const sizes = useSizesStore((s) => s.sizes);
  const load = useSizesStore((s) => s.load);
  useEffect(() => {
    void load();
  }, [load]);
  return sizes;
};
