'use client';

import { useState } from 'react';
import { Card, CardHeader } from '@/components/ui/card';
import { Chip } from '@/components/ui/chip';
import { ProgressBar } from '@/components/ui/progress-bar';
import { formatNumber, initials } from '@/lib/format';
import { tn, useT } from '@/lib/i18n';
import type { WorkerTotals } from '@/lib/types';

type Tab = 'tailors' | 'jobWork';

/** Pieces assigned to each tailor (Stitching) or job-work worker, with how many are done and still open. */
export const WorkersCard = ({ tailors, jobWork }: { tailors: WorkerTotals[]; jobWork: WorkerTotals[] }) => {
  const [tab, setTab] = useState<Tab>('tailors');
  const rows = tab === 'tailors' ? tailors : jobWork;
  const open = rows.reduce((sum, w) => sum + w.open, 0);
  const t = useT();

  return (
    <Card>
      <CardHeader
        title={t('Assigned to workers')}
        subtitle={
          tab === 'tailors'
            ? tn(t, open, '{n} piece still with tailors', '{n} pieces still with tailors', { n: formatNumber(open) })
            : tn(t, open, '{n} piece still with job-work workers', '{n} pieces still with job-work workers', { n: formatNumber(open) })
        }
      />
      <div role="group" aria-label={t('Department')} className="flex gap-2 px-4 pt-3 sm:px-6">
        <Chip pressed={tab === 'tailors'} onToggle={() => setTab('tailors')} tone="production" count={tailors.length}>
          {t('Tailors')}
        </Chip>
        <Chip pressed={tab === 'jobWork'} onToggle={() => setTab('jobWork')} tone="production" count={jobWork.length}>
          {t('Job Work')}
        </Chip>
      </div>
      {rows.length === 0 ? (
        <p className="px-4 pb-5 pt-4 text-body text-ink-muted sm:px-6">
          {tab === 'tailors' ? t('No pieces assigned in Stitching yet.') : t('No pieces assigned in Job Work yet.')}
        </p>
      ) : (
        <ul className="flex flex-col gap-4 px-4 pb-5 pt-4 sm:px-6">
          {rows.map((w) => (
            <li key={`${w.employeeId ?? 'none'}-${w.employeeName}`}>
              <div className="flex items-center justify-between gap-2">
                <p className="flex min-w-0 items-center gap-2 text-label text-ink">
                  <span aria-hidden className="flex h-6 w-6 shrink-0 items-center justify-center rounded-pill bg-production-50 text-caption text-production-700">
                    {initials(w.employeeName)}
                  </span>
                  <span className="truncate">
                    {w.employeeName}
                  </span>
                </p>
                <p className="tabular shrink-0 text-caption text-ink">
                  {t('{a} / {b} done', { a: formatNumber(w.completed), b: formatNumber(w.assigned) })}
                  {w.open > 0 && <span className="text-ink-muted"> · {t('{n} open', { n: formatNumber(w.open) })}</span>}
                </p>
              </div>
              <ProgressBar
                className="mt-2"
                tone="production"
                value={w.completed + w.rejected}
                max={w.assigned}
                label={t('{name}: {a} of {b} pieces done', { name: w.employeeName, a: formatNumber(w.completed), b: formatNumber(w.assigned) })}
              />
              {w.rejected > 0 && (
                <p className="mt-1 text-caption font-normal text-danger">{t('{n} rejected', { n: formatNumber(w.rejected) })}</p>
              )}
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
};
