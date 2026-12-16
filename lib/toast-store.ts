import { create } from 'zustand';
import { TOAST_MS } from './constants';

export interface Toast {
  id: number;
  message: string;
  duration: number;
  action?: { label: string; onClick: () => void };
}

interface ToastState {
  toasts: Toast[];
  show: (message: string, options?: { action?: Toast['action']; duration?: number }) => void;
  dismiss: (id: number) => void;
}

let nextId = 1;
const MAX_TOASTS = 3;

export const useToastStore = create<ToastState>()((set) => ({
  toasts: [],
  show: (message, options) =>
    set((s) => ({
      toasts: [
        ...s.toasts,
        { id: nextId++, message, duration: options?.duration ?? TOAST_MS, action: options?.action },
      ].slice(-MAX_TOASTS),
    })),
  dismiss: (id) => set((s) => ({ toasts: s.toasts.filter((t) => t.id !== id) })),
}));

export const toast = (message: string, options?: Parameters<ToastState['show']>[1]) =>
  useToastStore.getState().show(message, options);
