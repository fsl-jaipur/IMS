import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import { STORAGE_KEY } from './constants';
import { createSeed, type SeedData } from './seed';
import type { Manager, Product } from './types';

interface DataState extends SeedData {
  /** True once localStorage has been read on the client. */
  hydrated: boolean;
  selectedBatchId: string | null;

  addProduct: (product: Product) => void;
  updateProduct: (product: Product) => void;
  addManager: (manager: Manager) => void;
  updateManager: (manager: Manager) => void;
  /** Removes and returns the manager with its old position, for undo. */
  removeManager: (id: string) => { manager: Manager; index: number } | null;
  restoreManager: (manager: Manager, index: number) => void;
  selectBatch: (id: string | null) => void;
  reset: () => void;
}

export const useDataStore = create<DataState>()(
  persist(
    (set, get) => ({
      ...createSeed(),
      hydrated: false,
      selectedBatchId: null,

      addProduct: (product) => set((s) => ({ products: [product, ...s.products] })),
      updateProduct: (product) =>
        set((s) => ({ products: s.products.map((p) => (p.id === product.id ? product : p)) })),

      addManager: (manager) => set((s) => ({ managers: [...s.managers, manager] })),
      updateManager: (manager) =>
        set((s) => ({ managers: s.managers.map((m) => (m.id === manager.id ? manager : m)) })),
      removeManager: (id) => {
        const index = get().managers.findIndex((m) => m.id === id);
        if (index === -1) return null;
        const manager = get().managers[index];
        set((s) => ({ managers: s.managers.filter((m) => m.id !== id) }));
        return { manager, index };
      },
      restoreManager: (manager, index) =>
        set((s) => {
          if (s.managers.some((m) => m.id === manager.id)) return s;
          const managers = [...s.managers];
          managers.splice(Math.min(index, managers.length), 0, manager);
          return { managers };
        }),

      selectBatch: (id) => set({ selectedBatchId: id }),
      reset: () => set({ ...createSeed(), selectedBatchId: null }),
    }),
    {
      name: STORAGE_KEY,
      version: 1,
      storage: createJSONStorage(() => localStorage),
      skipHydration: true,
      partialize: (s) => ({
        products: s.products,
        managers: s.managers,
        batches: s.batches,
        lots: s.lots,
      }),
    },
  ),
);

/** Reads saved demo data once on the client; safe to call more than once. */
export const hydrateDataStore = async (): Promise<void> => {
  try {
    await useDataStore.persist.rehydrate();
  } catch {
    // Unreadable saved data: fall back to the seed already in memory.
    useDataStore.setState({ ...createSeed() });
  } finally {
    useDataStore.setState({ hydrated: true });
  }
};
