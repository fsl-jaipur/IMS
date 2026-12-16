import type { HTMLAttributes, ReactNode, TdHTMLAttributes, ThHTMLAttributes } from 'react';
import { cn } from '@/lib/cn';

/** Scrolls inside its card on narrow screens so the page never scrolls sideways. */
export const Table = ({ children, label, className }: { children: ReactNode; label: string; className?: string }) => (
  <div className={cn('relative w-full overflow-x-auto', className)}>
    <table aria-label={label} className="w-full border-collapse text-left">
      {children}
    </table>
  </div>
);

export const THead = ({ children }: { children: ReactNode }) => (
  <thead className="border-b border-border">{children}</thead>
);

export const TH = ({ className, ...props }: ThHTMLAttributes<HTMLTableCellElement>) => (
  <th
    scope="col"
    className={cn('whitespace-nowrap px-3 py-2.5 text-caption text-ink-muted first:pl-4 sm:first:pl-6 last:pr-4 sm:last:pr-6', className)}
    {...props}
  />
);

export const TBody = ({ children }: { children: ReactNode }) => (
  <tbody className="divide-y divide-border">{children}</tbody>
);

export const TR = ({ className, ...props }: HTMLAttributes<HTMLTableRowElement>) => (
  <tr className={cn('align-middle', className)} {...props} />
);

export const TD = ({ className, ...props }: TdHTMLAttributes<HTMLTableCellElement>) => (
  <td
    className={cn('px-3 py-3 text-body first:pl-4 sm:first:pl-6 last:pr-4 sm:last:pr-6', className)}
    {...props}
  />
);
