import type { ReactNode } from 'react';
import { cn } from '@/lib/cn';

export const Card = ({ children, className }: { children: ReactNode; className?: string }) => (
  <section className={cn('min-w-0 rounded-lg border border-border bg-surface-0 shadow-card', className)}>
    {children}
  </section>
);

interface CardHeaderProps {
  title: string;
  subtitle?: ReactNode;
  actions?: ReactNode;
  id?: string;
}

export const CardHeader = ({ title, subtitle, actions, id }: CardHeaderProps) => (
  <header className="flex flex-wrap items-start justify-between gap-3 px-4 pt-4 sm:px-6">
    <div className="min-w-0">
      <h2 id={id} className="text-heading text-ink">
        {title}
      </h2>
      {subtitle && <p className="mt-0.5 text-label font-normal text-ink-muted">{subtitle}</p>}
    </div>
    {actions}
  </header>
);
