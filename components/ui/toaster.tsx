'use client';

import { useEffect } from 'react';
import { useLang } from '@/lib/i18n';
import { toastText, useToastStore, type Toast } from '@/lib/toast-store';

const ToastItem = ({ toast }: { toast: Toast }) => {
  const dismiss = useToastStore((s) => s.dismiss);
  // Re-render on the language switch so the message follows it.
  useLang();

  useEffect(() => {
    const timer = setTimeout(() => dismiss(toast.id), toast.duration);
    return () => clearTimeout(timer);
  }, [toast.id, toast.duration, dismiss]);

  return (
    <div className="on-dark flex animate-toast-in items-center gap-4 rounded-md bg-toast px-4 py-3 text-body text-white shadow-overlay">
      <span>{toastText(toast.message)}</span>
      {toast.action && (
        <button
          type="button"
          className="text-label font-semibold text-sidebar-ink underline underline-offset-2 hover:text-white"
          onClick={() => {
            toast.action?.onClick();
            dismiss(toast.id);
          }}
        >
          {toastText(toast.action.label)}
        </button>
      )}
    </div>
  );
};

/** Bottom-centre stack of short-lived messages. Mount once in the shell. */
export const Toaster = () => {
  const toasts = useToastStore((s) => s.toasts);

  return (
    <div
      role="status"
      aria-live="polite"
      className="pointer-events-none fixed inset-x-0 bottom-6 z-50 flex flex-col items-center gap-2 px-4"
    >
      {toasts.map((t) => (
        <div key={t.id} className="pointer-events-auto">
          <ToastItem toast={t} />
        </div>
      ))}
    </div>
  );
};
