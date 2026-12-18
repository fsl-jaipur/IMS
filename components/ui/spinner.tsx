import { Loader2 } from 'lucide-react';
import { cn } from '@/lib/cn';

interface SpinnerProps {
  size?: number;
  className?: string;
  /** Read out by screen readers. Leave out when the text next to it already says what is happening. */
  label?: string;
}

/** Spinning loader. Respects "reduce motion" (it stops spinning but stays visible). */
export const Spinner = ({ size = 16, className, label }: SpinnerProps) => (
  <Loader2
    size={size}
    strokeWidth={2}
    role={label ? 'status' : undefined}
    aria-label={label}
    aria-hidden={label ? undefined : true}
    className={cn('shrink-0 animate-spin motion-reduce:animate-none', className)}
  />
);

/** A spinner centred in its box, for an area whose data is loading. */
export const LoadingBlock = ({ label, className }: { label: string; className?: string }) => (
  <div aria-busy="true" className={cn('flex items-center justify-center gap-2 text-caption text-ink-muted', className)}>
    <Spinner size={20} className="text-brand" />
    <span>{label}…</span>
  </div>
);
