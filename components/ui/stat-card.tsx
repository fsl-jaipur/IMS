import type { ReactNode } from 'react';
import { cn } from '@/lib/cn';
import type { Tone } from '@/lib/types';
import { TONE_DOT } from './badge';

interface StatCardProps {
  tone: Tone;
  label: string;
  value: string;
  unit?: string;
  note?: ReactNode;
  noteTone?: 'default' | 'warn';
  /** Smaller on phones, for three cards side by side on a narrow screen. */
  compact?: boolean;
}

export const StatCard = ({ tone, label, value, unit, note, noteTone = 'default', compact = false }: StatCardProps) => (
  <div className={cn('min-w-0 rounded-lg border border-border bg-surface-0 shadow-card', compact ? 'p-3 sm:p-4' : 'p-4')}>
    <p className={cn('flex items-start gap-2 text-ink-muted', compact ? 'text-caption sm:items-center sm:text-label' : 'items-center text-label')}>
      <span aria-hidden className={cn('h-2 w-2 shrink-0 rounded-pill', compact && 'mt-1 sm:mt-0', TONE_DOT[tone])} />
      {label}
    </p>
    <p className={cn('flex items-baseline gap-1.5', compact ? 'mt-1 sm:mt-2' : 'mt-2')}>
      <span className={cn('tabular text-ink', compact ? 'text-title sm:text-numeral' : 'text-numeral')}>{value}</span>
      {unit && <span className="text-label text-ink-muted">{unit}</span>}
    </p>
    {note && (
      <p className={cn('mt-1 text-caption', noteTone === 'warn' ? 'text-warning' : 'text-ink-muted')}>
        {note}
      </p>
    )}
  </div>
);
