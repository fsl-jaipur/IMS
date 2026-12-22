import { Check, Lock } from 'lucide-react';
import type { ReactNode } from 'react';
import { cn } from '@/lib/cn';

interface ChipProps {
  pressed: boolean;
  onToggle?: () => void;
  /** Locked chips are always on and cannot be toggled. */
  locked?: boolean;
  tone?: 'fabric' | 'production';
  count?: number;
  children: ReactNode;
}

const PRESSED = {
  fabric: 'border-fabric-700 bg-fabric-50 text-fabric-700',
  production: 'border-production-700 bg-production-50 text-production-700',
};

export const Chip = ({ pressed, onToggle, locked, tone = 'fabric', count, children }: ChipProps) => (
  <button
    type="button"
    aria-pressed={pressed}
    aria-disabled={locked || undefined}
    title={locked ? 'Required stage, always included' : undefined}
    onClick={locked ? undefined : onToggle}
    className={cn(
      // Smaller on phones, so a row of filters fits.
      'inline-flex h-7 shrink-0 items-center gap-1 whitespace-nowrap rounded-pill border px-2.5 text-caption transition-colors sm:h-8 sm:gap-1.5 sm:px-3 sm:text-label',
      locked
        ? 'cursor-default border-border bg-surface-100 text-ink-muted'
        : pressed
          ? PRESSED[tone]
          : 'border-border-strong bg-surface-0 text-ink hover:bg-surface-100',
    )}
  >
    {locked ? (
      <Lock aria-hidden size={12} strokeWidth={1.8} />
    ) : (
      pressed && <Check aria-hidden size={13} strokeWidth={1.8} />
    )}
    {children}
    {count !== undefined && <span className="tabular text-ink-muted">{count}</span>}
    {locked && <span className="sr-only">(required)</span>}
  </button>
);
