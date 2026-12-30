'use client';

import { cn } from '@/lib/cn';

interface SegmentedProps<V extends string> {
  /** Makes the radio buttons a group of their own. */
  name: string;
  legend: string;
  hideLegend?: boolean;
  options: { value: V; label: string }[];
  value: V;
  disabled?: boolean;
  onChange: (value: V) => void;
}

/** Two or three choices side by side, one always chosen. Labels are already translated. */
export const Segmented = <V extends string>({ name, legend, hideLegend, options, value, disabled, onChange }: SegmentedProps<V>) => (
  <fieldset>
    <legend className={hideLegend ? 'sr-only' : 'mb-1.5 text-label text-ink'}>{legend}</legend>
    <div className="inline-flex rounded-md border border-border-strong p-0.5">
      {options.map((o) => (
        <label
          key={o.value}
          className={cn(
            'relative inline-flex h-8 cursor-pointer items-center rounded-sm px-3 text-label focus-within:ring-2 focus-within:ring-brand',
            value === o.value ? 'bg-brand text-white' : 'text-ink hover:bg-surface-100',
            disabled && 'cursor-not-allowed opacity-60',
          )}
        >
          <input
            type="radio"
            name={name}
            id={`${name}-${o.value}`}
            className="sr-only"
            checked={value === o.value}
            disabled={disabled}
            onChange={() => onChange(o.value)}
          />
          {o.label}
        </label>
      ))}
    </div>
  </fieldset>
);
