'use client';

import { useState } from 'react';
import { Card, CardHeader } from '@/components/ui/card';
import { Chip } from '@/components/ui/chip';
import { ProgressBar } from '@/components/ui/progress-bar';
import { formatNumber, initials, plural } from '@/lib/format';
import type { WorkerTotals } from '@/lib/types';

type Tab = 'tailors' | 'handJob';

/** Pieces assigned to each tailor (Stitching) or hand-job worker, with how many are done and still open. */
export const WorkersCard = ({ tailors, handJob }: { tailors: WorkerTotals[]; handJob: WorkerTotals[] }) => {
  const [tab, setTab] = useState<Tab>('tailors');
  const rows = tab === 'tailors' ? tailors : handJob;
  const open = rows.reduce((sum, w) => sum + w.open, 0);

  return (
    <Card>
      <CardHeader
        title="Assigned to workers"
        subtitle={`${formatNumber(open)} ${plural(open, 'piece')} still with ${tab === 'tailors' ? 'tailors' : 'hand-job workers'}`}
      />
      <div role="group" aria-label="Department" className="flex gap-2 px-4 pt-3 sm:px-6">
        <Chip pressed={tab === 'tailors'} onToggle={() => setTab('tailors')} tone="production" count={tailors.length}>
          Tailors
        </Chip>
        <Chip pressed={tab === 'handJob'} onToggle={() => setTab('handJob')} tone="production" count={handJob.length}>
          Hand Job
        </Chip>
      </div>
      {rows.length === 0 ? (
        <p className="px-4 pb-5 pt-4 text-body text-ink-muted sm:px-6">
          No pieces assigned in {tab === 'tailors' ? 'Stitching' : 'Hand Job'} yet.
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
                  <span className="truncate" data-no-hindi>
                    {w.employeeName}
                  </span>
                </p>
                <p className="tabular shrink-0 text-caption text-ink">
                  {formatNumber(w.completed)} / {formatNumber(w.assigned)} done
                  {w.open > 0 && <span className="text-ink-muted"> · {formatNumber(w.open)} open</span>}
                </p>
              </div>
              <ProgressBar
                className="mt-2"
                tone="production"
                value={w.completed + w.rejected}
                max={w.assigned}
                label={`${w.employeeName}: ${formatNumber(w.completed)} of ${formatNumber(w.assigned)} pieces done`}
              />
              {w.rejected > 0 && (
                <p className="mt-1 text-caption font-normal text-danger">{formatNumber(w.rejected)} rejected</p>
              )}
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
};
