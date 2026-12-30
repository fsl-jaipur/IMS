'use client';

import { X } from 'lucide-react';
import { useEffect, useId, useRef, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { IconButton } from './icon-button';
import { useT } from '@/lib/i18n';

const FOCUSABLE =
  'a[href], button:not([disabled]), input:not([disabled]):not([type="hidden"]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';
const FIRST_FIELD =
  'input:not([disabled]):not([type="hidden"]), button[role="combobox"]:not([disabled]), textarea:not([disabled])';

interface DrawerProps {
  open: boolean;
  onClose: () => void;
  title: string;
  description?: string;
  children: ReactNode;
  footer?: ReactNode;
}

/**
 * Right-side panel for forms. Esc and a click on the scrim close it; focus
 * moves to the first field, stays inside while open and returns afterwards.
 */
/** Open drawers, newest last. Only the top one handles Esc and Tab (a drawer can open over another). */
const openStack: symbol[] = [];

export const Drawer = ({ open, onClose, title, description, children, footer }: DrawerProps) => {
  const t = useT();
  const [mounted, setMounted] = useState(false);
  const panelRef = useRef<HTMLDivElement>(null);
  const onCloseRef = useRef(onClose);
  const titleId = useId();
  const descId = useId();

  onCloseRef.current = onClose;
  useEffect(() => setMounted(true), []);

  useEffect(() => {
    if (!open || !mounted) return;
    const panel = panelRef.current;
    if (!panel) return;
    const previous = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    (panel.querySelector<HTMLElement>(FIRST_FIELD) ?? panel).focus();
    const me = Symbol('drawer');
    openStack.push(me);

    const onKeyDown = (event: KeyboardEvent) => {
      if (openStack[openStack.length - 1] !== me) return;
      if (event.key === 'Escape') {
        event.preventDefault();
        onCloseRef.current();
        return;
      }
      if (event.key !== 'Tab') return;
      const items = Array.from(panel.querySelectorAll<HTMLElement>(FOCUSABLE)).filter(
        (el) => el.offsetParent !== null,
      );
      if (items.length === 0) {
        event.preventDefault();
        return;
      }
      const first = items[0];
      const last = items[items.length - 1];
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    };

    document.addEventListener('keydown', onKeyDown);
    document.body.classList.add('overflow-hidden');
    return () => {
      document.removeEventListener('keydown', onKeyDown);
      openStack.splice(openStack.indexOf(me), 1);
      // The page stays locked while another drawer is still open.
      if (openStack.length === 0) document.body.classList.remove('overflow-hidden');
      previous?.focus();
    };
  }, [open, mounted]);

  if (!mounted || !open) return null;

  return createPortal(
    <div className="fixed inset-0 z-40 flex justify-end">
      <div aria-hidden className="absolute inset-0 animate-fade-in bg-scrim" onClick={onClose} />
      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        aria-describedby={description ? descId : undefined}
        tabIndex={-1}
        className="relative flex h-full w-drawer max-w-full animate-slide-in flex-col bg-surface-0 shadow-overlay outline-none"
      >
        <header className="flex items-start justify-between gap-4 border-b border-border px-6 py-4">
          <div className="min-w-0">
            <h2 id={titleId} className="text-title text-ink">
              {title}
            </h2>
            {description && (
              <p id={descId} className="mt-0.5 text-label font-normal text-ink-muted">
                {description}
              </p>
            )}
          </div>
          <IconButton label={t('Close')} onClick={onClose}>
            <X size={18} strokeWidth={1.8} />
          </IconButton>
        </header>
        <div className="flex-1 overflow-y-auto px-6 py-5">{children}</div>
        {footer && (
          <footer className="flex justify-end gap-2 border-t border-border px-6 py-4">{footer}</footer>
        )}
      </div>
    </div>,
    document.body,
  );
};
