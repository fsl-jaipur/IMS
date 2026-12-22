'use client';

import { useId } from 'react';
import { cn } from '@/lib/cn';

export interface BarSegment {
  key: string;
  label: string;
  value: number;
  /** A CSS colour, or 'hatch' for red stripes (rejected). */
  color: string;
}

interface StackedBarProps {
  segments: BarSegment[];
  /** Value that fills the whole width. Defaults to the sum of the segments. */
  max?: number;
  className?: string;
}

/** A horizontal bar split into segments. SVG attributes set the widths, so no inline styles. */
export const StackedBar = ({ segments, max, className = 'h-2' }: StackedBarProps) => {
  const id = useId().replace(/:/g, '');
  const sum = segments.reduce((s, x) => s + Math.max(0, x.value), 0);
  const full = Math.max(max ?? sum, sum);
  const scale = full > 0 ? 100 / full : 0;
  let x = 0;
  return (
    <svg className={cn('block w-full overflow-hidden rounded-pill', className)} role="presentation">
      <defs>
        <pattern id={`hatch-${id}`} width="5" height="5" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
          <rect width="5" height="5" fill="var(--danger-50)" />
          <rect width="2.5" height="5" fill="var(--danger)" />
        </pattern>
      </defs>
      <rect x="0" y="0" width="100%" height="100%" fill="var(--surface-100)" />
      {segments.map((s) => {
        if (s.value <= 0) return null;
        const width = s.value * scale;
        const start = x;
        x += width;
        return (
          <rect
            key={s.key}
            x={`${start}%`}
            y="0"
            width={`${width}%`}
            height="100%"
            fill={s.color === 'hatch' ? `url(#hatch-${id})` : s.color}
            stroke="var(--surface-0)"
            strokeWidth="2"
          >
            <title>{`${s.label}: ${s.value}`}</title>
          </rect>
        );
      })}
    </svg>
  );
};

/** A small swatch matching a bar segment. */
export const Swatch = ({ color, className }: { color: string; className?: string }) => {
  const id = useId().replace(/:/g, '');
  return (
    <svg aria-hidden width="10" height="10" className={cn('shrink-0 rounded-[2px]', className)}>
      <defs>
        <pattern id={`sw-${id}`} width="4" height="4" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
          <rect width="4" height="4" fill="var(--danger-50)" />
          <rect width="2" height="4" fill="var(--danger)" />
        </pattern>
      </defs>
      <rect width="10" height="10" fill={color === 'hatch' ? `url(#sw-${id})` : color} />
    </svg>
  );
};
