'use client';

import { Loader2 } from 'lucide-react';
import { cn } from '@/lib/cn';
import { useT } from '@/lib/i18n';

interface LoaderProps {
  /**
   * inline: only the spinning icon, for buttons and table rows.
   * block (default): spinner and label centred in their box, for a section or drawer that is loading.
   * page: the same, over the whole screen except the sidebar (top bar hidden), while a screen loads.
   */
  variant?: 'inline' | 'block' | 'page';
  /** Text shown next to a block or page loader (default "Loading"). For inline, read out by screen readers only. */
  label?: string;
  className?: string;
}

/** The one loader of the app. Respects "reduce motion" (it stops spinning but stays visible). */
export const Loader = ({ variant = 'block', label, className }: LoaderProps) => {
  const t = useT();

  if (variant === 'inline') {
    return (
      <Loader2
        size={16}
        strokeWidth={2}
        role={label ? 'status' : undefined}
        aria-label={label}
        aria-hidden={label ? undefined : true}
        className={cn('shrink-0 animate-spin motion-reduce:animate-none', className)}
      />
    );
  }

  return (
    <div
      role="status"
      aria-busy="true"
      className={cn(
        'flex items-center justify-center gap-2 text-label text-ink-muted',
        // Page: covers the whole content area, top bar (language toggle) included; the sidebar stays.
        variant === 'page' ? 'fixed inset-0 z-[25] bg-surface-50 lg:left-[232px]' : 'py-10',
        className,
      )}
    >
      <Loader2 aria-hidden size={variant === 'page' ? 22 : 20} strokeWidth={2} className="shrink-0 animate-spin text-brand motion-reduce:animate-none" />
      <span>{label ?? t('Loading')}…</span>
    </div>
  );
};
