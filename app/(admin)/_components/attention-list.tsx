'use client';

import { CircleCheck } from 'lucide-react';
import { cn } from '@/lib/cn';
import type { Attention } from '@/lib/dashboard';
import { formatNumber } from '@/lib/format';
import { tn, useT } from '@/lib/i18n';
import { Panel } from './panel';

interface AttentionListProps {
  items: Attention[];
  selectedCode: string | null;
  onSelect: (code: string | null) => void;
}

/** Each item leads with the number it is about. Items about one style focus the page on it. */
export const AttentionList = ({ items, selectedCode, onSelect }: AttentionListProps) => {
  const t = useT();
  return (
    <Panel title={t('Needs attention')} note={tn(t, items.length, '{n} item', '{n} items')}>
      {items.length === 0 ? (
        <p className="flex items-center gap-2 px-4 py-5 text-body text-ink-muted sm:px-6">
          <CircleCheck aria-hidden size={16} strokeWidth={1.8} className="text-success" />
          {t('Nothing needs attention')}
        </p>
      ) : (
        <ul className="divide-y divide-border">
          {items.map((a) => {
            const body = (
              <span className="grid grid-cols-[3.25rem_minmax(0,1fr)] gap-3">
                <span className="tabular text-title text-warning">{formatNumber(a.count)}</span>
                <span className="min-w-0">
                  <span className="block text-label text-ink">{a.title}</span>
                  {a.detail && <span className="mt-0.5 block text-caption font-normal text-ink-muted">{a.detail}</span>}
                </span>
              </span>
            );
            const code = a.productCode;
            return (
              <li key={a.id}>
                {code ? (
                  <button
                    type="button"
                    onClick={() => onSelect(selectedCode === code ? null : code)}
                    aria-pressed={selectedCode === code}
                    className={cn('block w-full px-4 py-3.5 text-left transition-colors sm:px-6', selectedCode === code ? 'bg-fabric-50' : 'hover:bg-surface-50')}
                  >
                    {body}
                  </button>
                ) : (
                  <div className="px-4 py-3.5 sm:px-6">{body}</div>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </Panel>
  );
};
