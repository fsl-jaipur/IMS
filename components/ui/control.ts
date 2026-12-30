import { cn } from '@/lib/cn';

/** The look every text box and dropdown shares. */
export const control = (invalid?: boolean) =>
  cn(
    'w-full rounded-md border bg-surface-0 px-3 text-body text-ink placeholder:text-ink-muted',
    // One solid focus ring on the border itself, instead of the global outline floating 2px outside it.
    'focus:outline-none focus-visible:outline-none focus:ring-1',
    invalid ? 'border-danger focus:ring-danger' : 'border-border-strong focus:border-brand focus:ring-brand',
  );
