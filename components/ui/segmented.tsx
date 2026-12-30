'use client';

import { Lock } from 'lucide-react';
import { cn } from '@/lib/cn';

interface SegmentedProps<V extends string> {
  /** Makes the radio buttons a group of their own. */
  name: string;
  legend: string;
  hideLegend?: boolean;
  options: { value: V; label: string }[];
  /** '' when nothing is chosen yet. */
  value: V | '';
  disabled?: boolean;
  /** The choice is made for good: it keeps its colour with a lock, and the others cannot be picked. */
  locked?: boolean;
  /** Small text under the choices. */
  hint?: string;
  onChange: (value: V) => void;
}

/** Two or three choices side by side. Labels are already translated. Use this for every such choice, so they all look and hover the same. */
export const Segmented = <V extends string>({ name, legend, hideLegend, options, value, disabled, locked, hint, onChange }: SegmentedProps<V>) => (
  <fieldset>
    <legend className={hideLegend ? 'sr-only' : 'mb-1.5 text-label text-ink'}>{legend}</legend>
    <div className={cn('inline-flex max-w-full flex-wrap gap-1 rounded-md border border-border-strong p-0.5', disabled && 'opacity-60')}>
      {options.map((o) => {
        const checked = value === o.value;
        const off = disabled || (locked && !checked);
        return (
          <label
            key={o.value}
            className={cn(
              'relative inline-flex min-h-8 items-center gap-1.5 rounded-sm px-3 text-label transition-colors',
              'has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-brand has-[:focus-visible]:ring-offset-1',
              // One background and one text colour each: the chosen one has no hover, so its white text always sits on green.
              checked ? 'bg-brand text-white' : off ? 'text-ink-muted' : 'text-ink hover:bg-surface-100',
              off ? 'cursor-not-allowed' : checked ? 'cursor-default' : 'cursor-pointer',
            )}
          >
            <input
              type="radio"
              name={name}
              id={`${name}-${o.value}`}
              className="sr-only"
              checked={checked}
              disabled={off}
              onChange={() => onChange(o.value)}
            />
            {locked && checked && <Lock aria-hidden size={12} strokeWidth={2} />}
            {o.label}
          </label>
        );
      })}
    </div>
    {hint && <p className="mt-1 text-caption font-normal text-ink-muted">{hint}</p>}
  </fieldset>
);
