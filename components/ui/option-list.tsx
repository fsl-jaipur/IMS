'use client';

import { Check } from 'lucide-react';
import { useLayoutEffect, useRef, useState, type CSSProperties, type ReactNode, type RefObject } from 'react';
import { createPortal } from 'react-dom';
import { cn } from '@/lib/cn';

export interface ListOption {
  value: string;
  label: ReactNode;
  disabled?: boolean;
  /** Heading shown above the first option of each group. */
  group?: string;
}

const GAP = 4;
const EDGE = 8;
const MAX_HEIGHT = 288;
const MIN_WIDTH = 176;

export const optionId = (listId: string, index: number) => `${listId}-${index}`;

interface OptionListProps {
  id: string;
  anchor: RefObject<HTMLElement>;
  options: ListOption[];
  /** The ticked value. */
  selected: string;
  /** Index lit up by the keyboard or mouse; -1 for none. */
  active: number;
  onActive: (index: number) => void;
  onPick: (option: ListOption) => void;
  /** Given: a click anywhere else only closes the list (it does not also close the drawer behind it). */
  onDismiss?: () => void;
}

/** The open part of a dropdown. Focus stays on the anchor, which handles the keys. */
export const OptionList = ({ id, anchor, options, selected, active, onActive, onPick, onDismiss }: OptionListProps) => {
  const listRef = useRef<HTMLDivElement>(null);
  const [style, setStyle] = useState<CSSProperties>({ visibility: 'hidden' });

  useLayoutEffect(() => {
    const place = () => {
      const el = anchor.current;
      if (!el) return;
      const box = el.getBoundingClientRect();
      const below = window.innerHeight - box.bottom - GAP - EDGE;
      const above = box.top - GAP - EDGE;
      const needed = Math.min(listRef.current?.scrollHeight ?? 0, MAX_HEIGHT);
      const up = below < needed && above > below;
      const width = Math.max(box.width, MIN_WIDTH);
      setStyle({
        width,
        left: Math.max(EDGE, Math.min(box.left, window.innerWidth - width - EDGE)),
        maxHeight: Math.max(0, Math.min(MAX_HEIGHT, up ? above : below)),
        ...(up ? { bottom: window.innerHeight - box.top + GAP } : { top: box.bottom + GAP }),
      });
    };
    const onScroll = (e: Event) => {
      if (e.target !== listRef.current) place();
    };
    place();
    window.addEventListener('resize', place);
    document.addEventListener('scroll', onScroll, true);
    return () => {
      window.removeEventListener('resize', place);
      document.removeEventListener('scroll', onScroll, true);
    };
  }, [anchor, options.length]);

  // Keep the lit option in view, scrolling only the list and never the page.
  useLayoutEffect(() => {
    const list = listRef.current;
    const row = active >= 0 ? document.getElementById(optionId(id, active)) : null;
    if (!list || !row) return;
    if (row.offsetTop < list.scrollTop) list.scrollTop = row.offsetTop - GAP;
    else if (row.offsetTop + row.offsetHeight > list.scrollTop + list.clientHeight) {
      list.scrollTop = row.offsetTop + row.offsetHeight - list.clientHeight + GAP;
    }
  }, [active, id, style]);

  return createPortal(
    // preventDefault keeps the focus on the anchor.
    <div onMouseDown={(e) => e.preventDefault()}>
      {onDismiss && <div aria-hidden className="fixed inset-0 z-50" onClick={onDismiss} />}
      <div
        ref={listRef}
        id={id}
        role="listbox"
        style={style}
        className="fixed z-50 overflow-y-auto overscroll-contain rounded-md border border-border bg-surface-0 p-1 shadow-overlay"
      >
        {options.map((o, i) => {
          const ticked = o.value === selected;
          return (
            <div key={o.value} role="presentation">
              {o.group && o.group !== options[i - 1]?.group && (
                <div className="px-2.5 pb-1 pt-2 text-caption text-ink-muted">{o.group}</div>
              )}
              <div
                id={optionId(id, i)}
                role="option"
                aria-selected={ticked}
                aria-disabled={o.disabled || undefined}
                onMouseMove={() => !o.disabled && i !== active && onActive(i)}
                onClick={() => !o.disabled && onPick(o)}
                className={cn(
                  'flex min-h-9 cursor-pointer items-center justify-between gap-2 rounded-sm px-2.5 py-1.5 text-body',
                  ticked ? 'font-medium text-fabric-700' : 'text-ink',
                  i === active && (ticked ? 'bg-fabric-50' : 'bg-surface-100'),
                  o.disabled && 'cursor-not-allowed opacity-50',
                )}
              >
                <span className="min-w-0 break-words">{o.label}</span>
                {ticked && <Check aria-hidden size={16} strokeWidth={2.2} className="shrink-0 text-brand" />}
              </div>
            </div>
          );
        })}
      </div>
    </div>,
    // Inside the drawer when there is one, so screen readers do not treat the list as outside the dialog.
    anchor.current?.closest('[role="dialog"]') ?? document.body,
  );
};
