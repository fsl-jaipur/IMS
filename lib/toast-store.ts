import { create } from 'zustand';
import { TOAST_MS } from './constants';

/**
 * Pass a function (e.g. `() => t('Photo updated')`) so a message that is still showing
 * follows the language switch; a plain string is shown as it is.
 */
export type ToastText = string | (() => string);

export interface Toast {
  id: number;
  message: ToastText;
  duration: number;
  action?: { label: ToastText; onClick: () => void };
}

export const toastText = (text: ToastText): string => (typeof text === 'function' ? text() : text);

interface ToastState {
  toasts: Toast[];
  show: (message: ToastText, options?: { action?: Toast['action']; duration?: number }) => void;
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

export const toast = (message: ToastText, options?: Parameters<ToastState['show']>[1]) =>
  useToastStore.getState().show(message, options);
