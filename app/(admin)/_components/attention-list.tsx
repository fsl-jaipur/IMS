'use client';

// add new 

import { CircleCheck } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Card, CardHeader } from '@/components/ui/card';
import { cn } from '@/lib/cn';
import { tn, useT } from '@/lib/i18n';
import type { Alert } from '@/lib/types';

const TAG: Record<Alert['tone'], string> = { bad: 'Rejected', warn: 'Check', fabric: 'Fabric' };

interface AttentionListProps {
  alerts: Alert[];
  selectedCode: string | null;
  onSelect: (code: string | null) => void;
}

export const AttentionList = ({ alerts, selectedCode, onSelect }: AttentionListProps) => {
  const t = useT();
  return (
  <Card>
    <CardHeader title={t('Needs attention')} subtitle={tn(t, alerts.length, '{n} item', '{n} items')} />
    {alerts.length === 0 ? (
      <p className="flex items-center gap-2 px-4 pb-5 pt-3 text-body text-ink-muted sm:px-6">
        <CircleCheck aria-hidden size={16} strokeWidth={1.8} className="text-success" />
        {t('Nothing needs attention')}
      </p>
    ) : (
      <ul className="mt-2 divide-y divide-border pb-2">
        {alerts.map((a) => {
          const code = a.productCode;
          const body = (
            <>
              <Badge tone={a.tone}>{t(TAG[a.tone])}</Badge>
              <span className="mt-1.5 block text-label text-ink">{a.title}</span>
              <span className="block text-caption font-normal text-ink-muted">
                {a.detail}
              </span>
            </>
          );
          return (
            <li key={a.id}>
              {code ? (
                <button
                  type="button"
                  onClick={() => onSelect(selectedCode === code ? null : code)}
                  aria-pressed={selectedCode === code}
                  className={cn(
                    'block w-full px-4 py-3 text-left transition-colors hover:bg-surface-50 sm:px-6',
                    selectedCode === code && 'bg-fabric-50',
                  )}
                >
                  {body}
                </button>
              ) : (
                <div className="px-4 py-3 sm:px-6">{body}</div>
              )}
            </li>
          );
        })}
      </ul>
    )}
  </Card>
  );
};
