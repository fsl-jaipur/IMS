import { cn } from '@/lib/cn';

type BarTone = 'fabric' | 'production' | 'success' | 'warning' | 'danger';

const TONES: Record<BarTone, string> = {
  fabric: 'bar-fabric',
  production: 'bar-production',
  success: 'bar-success',
  warning: 'bar-warning',
  danger: 'bar-danger',
};

interface ProgressBarProps {
  value: number;
  max?: number;
  tone?: BarTone;
  label: string;
  size?: 'md' | 'sm';
  /** 'tint': lighter track on a tinted tile; 'dark': white bar on a solid tile. */
  surface?: 'default' | 'tint' | 'dark';
  className?: string;
}

/** Native <progress>, styled in globals.css, so no inline widths are needed. */
export const ProgressBar = ({
  value,
  max = 100,
  tone = 'fabric',
  label,
  size = 'md',
  surface = 'default',
  className,
}: ProgressBarProps) => (
  <progress
    className={cn('bar', TONES[tone], size === 'sm' && 'bar-sm', surface === 'tint' && 'bar-on-tint', surface === 'dark' && 'bar-on-dark', className)}
    value={Math.max(0, Math.min(value, max))}
    max={max > 0 ? max : 1}
    aria-label={label}
  />
);
