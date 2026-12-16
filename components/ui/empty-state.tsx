import type { ReactNode } from 'react';

interface EmptyStateProps {
  icon: ReactNode;
  title: string;
  message: string;
  action?: ReactNode;
}

export const EmptyState = ({ icon, title, message, action }: EmptyStateProps) => (
  <div className="flex flex-col items-center px-6 py-14 text-center">
    <span aria-hidden className="mb-3 flex h-10 w-10 items-center justify-center rounded-md bg-surface-100 text-ink-muted">
      {icon}
    </span>
    <p className="text-heading text-ink">{title}</p>
    <p className="mt-1 max-w-sm text-body text-ink-muted">{message}</p>
    {action && <div className="mt-4">{action}</div>}
  </div>
);
