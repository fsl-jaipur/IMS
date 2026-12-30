'use client';

import { useId, useRef, useState, type InputHTMLAttributes, type KeyboardEvent } from 'react';
import { cn } from '@/lib/cn';
import { control } from './control';
import { OptionList, optionId } from './option-list';

interface SuggestInputProps extends Omit<InputHTMLAttributes<HTMLInputElement>, 'value' | 'onChange' | 'list'> {
  value: string;
  onChange: (event: { target: { value: string } }) => void;
  suggestions: string[];
  invalid?: boolean;
}

/** A text box that offers earlier entries in our own dropdown. Use it instead of a native <datalist>. */
export const SuggestInput = ({ value, onChange, suggestions, invalid, className, ...props }: SuggestInputProps) => {
  const listId = useId();
  const inputRef = useRef<HTMLInputElement>(null);
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(-1);

  const text = value.trim().toLowerCase();
  const all = Array.from(new Set(suggestions));
  // Once one is chosen, show them all again so it can be swapped for another.
  const matches = all.some((s) => s.toLowerCase() === text) ? all : all.filter((s) => s.toLowerCase().includes(text));
  const shown = open && !props.disabled && matches.length > 0;

  const show = () => {
    setActive(-1);
    setOpen(true);
  };
  const pick = (next: string) => {
    setOpen(false);
    if (next !== value) onChange({ target: { value: next } });
  };

  const onKeyDown = (e: KeyboardEvent) => {
    if (e.nativeEvent.isComposing) return;
    if (!shown) {
      if (e.key !== 'ArrowDown' || matches.length === 0) return;
      show();
      setActive(0);
    } else if (e.key === 'Escape') {
      // Close only the list, not the drawer it is in.
      e.nativeEvent.stopImmediatePropagation();
      setOpen(false);
    } else if (e.key === 'ArrowDown') setActive(Math.min(active + 1, matches.length - 1));
    else if (e.key === 'ArrowUp') setActive(Math.max(active - 1, 0));
    else if (e.key === 'Enter' && active >= 0) pick(matches[active]);
    else return;
    e.preventDefault();
  };

  return (
    <>
      <input
        {...props}
        ref={inputRef}
        value={value}
        autoComplete="off"
        role="combobox"
        aria-autocomplete="list"
        aria-expanded={shown}
        aria-controls={shown ? listId : undefined}
        aria-activedescendant={shown && active >= 0 ? optionId(listId, active) : undefined}
        aria-invalid={invalid || undefined}
        className={cn(control(invalid), 'h-9', className)}
        onChange={(e) => {
          show();
          onChange(e);
        }}
        onClick={show}
        onKeyDown={onKeyDown}
        onBlur={() => setOpen(false)}
      />
      {shown && (
        <OptionList
          id={listId}
          anchor={inputRef}
          options={matches.map((s) => ({ value: s, label: s }))}
          selected={value}
          active={active}
          onActive={setActive}
          onPick={(o) => pick(o.value)}
        />
      )}
    </>
  );
};
