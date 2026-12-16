import type { ReactNode } from 'react';
import { cn } from '@/lib/cn';
import type { Tone } from '@/lib/types';

const TONES: Record<Tone, { box: string; dot: string }> = {
  fabric: { box: 'bg-fabric-50 text-fabric-700', dot: 'bg-fabric-500' },
  production: { box: 'bg-production-50 text-production-700', dot: 'bg-production-500' },
  ok: { box: 'bg-success-50 text-success', dot: 'bg-success' },
  warn: { box: 'bg-warning-50 text-warning', dot: 'bg-warning' },
  bad: { box: 'bg-danger-50 text-danger', dot: 'bg-danger' },
  muted: { box: 'bg-surface-100 text-ink-muted', dot: 'bg-border-strong' },
};

export const TONE_DOT = Object.fromEntries(
  Object.entries(TONES).map(([k, v]) => [k, v.dot]),
) as Record<Tone, string>;

interface BadgeProps {
  tone: Tone;
  children: ReactNode;
  dot?: boolean;
  /** Draws a ring in the tone's text colour, e.g. to mark the current step. */
  outlined?: boolean;
  className?: string;
}

export const Badge = ({ tone, children, dot = true, outlined, className }: BadgeProps) => (
  <span
    className={cn(
      'inline-flex items-center gap-1.5 whitespace-nowrap rounded-pill px-2 py-0.5 text-caption',
      TONES[tone].box,
      outlined && 'ring-2 ring-current ring-offset-1',
      className,
    )}
  >
    {dot && <span aria-hidden className={cn('h-1.5 w-1.5 shrink-0 rounded-pill', TONES[tone].dot)} />}
    {children}
  </span>
);
