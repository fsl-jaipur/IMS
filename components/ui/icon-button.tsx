import { forwardRef, type ButtonHTMLAttributes } from 'react';
import { cn } from '@/lib/cn';

export interface IconButtonProps extends Omit<ButtonHTMLAttributes<HTMLButtonElement>, 'aria-label'> {
  /** Required: read out by screen readers and shown as a tooltip. */
  label: string;
  variant?: 'default' | 'danger';
}

export const IconButton = forwardRef<HTMLButtonElement, IconButtonProps>(
  ({ label, variant = 'default', type = 'button', className, ...props }, ref) => (
    <button
      ref={ref}
      type={type}
      aria-label={label}
      title={label}
      className={cn(
        'inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-md text-ink-muted transition-colors',
        variant === 'danger'
          ? 'hover:bg-danger-50 hover:text-danger'
          : 'hover:bg-surface-100 hover:text-ink',
        className,
      )}
      {...props}
    />
  ),
);
IconButton.displayName = 'IconButton';
