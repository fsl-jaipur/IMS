'use client';

import { ChevronDown } from 'lucide-react';
import {
  Children,
  Fragment,
  isValidElement,
  useId,
  useRef,
  useState,
  type AriaAttributes,
  type KeyboardEvent,
  type ReactNode,
} from 'react';
import { cn } from '@/lib/cn';
import { control } from './control';
import { OptionList, optionId, type ListOption } from './option-list';

interface SelectProps extends AriaAttributes {
  id?: string;
  value: string;
  onChange: (event: { target: { value: string } }) => void;
  disabled?: boolean;
  invalid?: boolean;
  className?: string;
  /** Plain <option> and <optgroup> elements, as in a native select. */
  children: ReactNode;
}

const textOf = (node: ReactNode): string =>
  Children.toArray(node)
    .map((n) => (isValidElement<{ children?: ReactNode }>(n) ? textOf(n.props.children) : String(n)))
    .join('');

const readOptions = (children: ReactNode, group?: string): ListOption[] =>
  Children.toArray(children).flatMap((child): ListOption[] => {
    if (!isValidElement<{ value?: string; label?: string; disabled?: boolean; children?: ReactNode }>(child)) return [];
    const p = child.props;
    if (child.type === 'optgroup') return readOptions(p.children, p.label);
    if (child.type === Fragment) return readOptions(p.children, group);
    if (child.type !== 'option') return [];
    return [{ value: String(p.value ?? textOf(p.children)), label: p.children, disabled: p.disabled, group }];
  });

/** Our own dropdown: a styled list with a tick on the chosen option. Use it instead of a native <select>. */
export const Select = ({ id, value, onChange, disabled, invalid, className, children, ...aria }: SelectProps) => {
  const listId = useId();
  const buttonRef = useRef<HTMLButtonElement>(null);
  const typed = useRef({ text: '', at: 0 });
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(-1);

  const options = readOptions(children);
  const current = options.findIndex((o) => o.value === value);
  const shown = open && !disabled && options.length > 0;

  /** The next option that can be chosen, from `from` in direction `step`; -1 if none. */
  const next = (from: number, step: 1 | -1) => {
    for (let i = from; i >= 0 && i < options.length; i += step) if (!options[i].disabled) return i;
    return -1;
  };
  const light = (i: number) => {
    if (i >= 0) setActive(i);
  };
  const show = () => {
    setActive(current >= 0 ? current : next(0, 1));
    setOpen(true);
    buttonRef.current?.focus(); // Safari does not focus a clicked button.
  };
  const pick = (o?: ListOption) => {
    setOpen(false);
    if (o && !o.disabled && o.value !== value) onChange({ target: { value: o.value } });
  };

  /** Typing letters jumps to the option that starts with them. */
  const search = (key: string) => {
    const now = Date.now();
    const text = (now - typed.current.at < 600 ? typed.current.text : '') + key.toLowerCase();
    typed.current = { text, at: now };
    const start = shown ? active : current;
    // One letter again and again steps through the matches.
    const offset = text.length === 1 ? 1 : 0;
    for (let n = 0; n < options.length; n++) {
      const i = (Math.max(start, 0) + offset + n) % options.length;
      if (!options[i].disabled && textOf(options[i].label).toLowerCase().startsWith(text)) return setActive(i);
    }
  };

  const onKeyDown = (e: KeyboardEvent) => {
    if (e.ctrlKey || e.metaKey) return;
    const letter = e.key.length === 1 && e.key !== ' ' && !e.altKey;
    if (!shown) {
      if (!letter && !['ArrowDown', 'ArrowUp', 'Enter', ' '].includes(e.key)) return;
      e.preventDefault();
      show();
      if (letter) search(e.key);
      return;
    }
    if (e.key === 'Tab') return pick(options[active]);
    if (e.key === 'Escape') {
      // Close only the list, not the drawer it is in (the drawer listens on the document).
      e.nativeEvent.stopImmediatePropagation();
      setOpen(false);
    } else if (e.key === 'Enter' || e.key === ' ') pick(options[active]);
    else if (e.key === 'ArrowDown') light(next(active + 1, 1));
    else if (e.key === 'ArrowUp') light(next(active - 1, -1));
    else if (e.key === 'Home') light(next(0, 1));
    else if (e.key === 'End') light(next(options.length - 1, -1));
    else if (letter) search(e.key);
    else return;
    e.preventDefault();
  };

  return (
    <>
      <button
        {...aria}
        ref={buttonRef}
        id={id}
        type="button"
        role="combobox"
        aria-haspopup="listbox"
        aria-expanded={shown}
        aria-controls={shown ? listId : undefined}
        aria-activedescendant={shown && active >= 0 ? optionId(listId, active) : undefined}
        aria-invalid={invalid || undefined}
        disabled={disabled}
        onClick={() => (shown ? setOpen(false) : show())}
        onKeyDown={onKeyDown}
        onBlur={() => setOpen(false)}
        className={cn(
          control(invalid),
          'flex h-9 items-center justify-between gap-2 text-left',
          'disabled:cursor-not-allowed disabled:bg-surface-50 disabled:text-ink-muted',
          className,
        )}
      >
        {/* A value that is not in the list shows the first option, as a native select does. */}
        <span className="min-w-0 truncate">{(options[current] ?? options[0])?.label}</span>
        <ChevronDown
          aria-hidden
          size={16}
          strokeWidth={1.8}
          className={cn('shrink-0 text-ink-muted transition-transform', shown && 'rotate-180')}
        />
      </button>
      {shown && (
        <OptionList
          id={listId}
          anchor={buttonRef}
          options={options}
          selected={value}
          active={active}
          onActive={setActive}
          onPick={pick}
          onDismiss={() => setOpen(false)}
        />
      )}
    </>
  );
};
