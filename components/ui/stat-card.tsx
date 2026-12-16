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
}

export const StatCard = ({ tone, label, value, unit, note, noteTone = 'default' }: StatCardProps) => (
  <div className="min-w-0 rounded-lg border border-border bg-surface-0 p-4 shadow-card">
    <p className="flex items-center gap-2 text-label text-ink-muted">
      <span aria-hidden className={cn('h-2 w-2 shrink-0 rounded-pill', TONE_DOT[tone])} />
      {label}
    </p>
    <p className="mt-2 flex items-baseline gap-1.5">
      <span className="tabular text-numeral text-ink">{value}</span>
      {unit && <span className="text-label text-ink-muted">{unit}</span>}
    </p>
    {note && (
      <p className={cn('mt-1 text-caption', noteTone === 'warn' ? 'text-warning' : 'text-ink-muted')}>
        {note}
      </p>
    )}
  </div>
);
