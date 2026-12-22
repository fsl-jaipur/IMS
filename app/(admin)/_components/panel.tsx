import type { ReactNode } from 'react';
import { Card } from '@/components/ui/card';
import { cn } from '@/lib/cn';

/** Dashboard card: the shared Card with the title on the left, a short note on the right and a rule under them. */
export const Panel = ({
  title,
  note,
  children,
  className,
}: {
  title: string;
  note?: ReactNode;
  children: ReactNode;
  className?: string;
}) => (
  <Card className={cn('overflow-hidden', className)}>
    <header className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 border-b border-border px-4 py-4 sm:px-6">
      <h2 className="text-heading text-ink">{title}</h2>
      {note && <p className="text-caption font-normal text-ink-muted">{note}</p>}
    </header>
    {children}
  </Card>
);

/** Extra classes for the shared table kit: the tinted header band and the total row of every dashboard table. */
export const HEAD = 'bg-surface-50 font-normal';
export const TOTAL_ROW = 'border-t border-border bg-surface-50 text-label text-ink';
