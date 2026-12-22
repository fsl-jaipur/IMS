'use client';

import { ProgressBar } from '@/components/ui/progress-bar';
import { TBody, TD, TH, THead, TR, Table } from '@/components/ui/table';
import { cn } from '@/lib/cn';
import { formatNumber } from '@/lib/format';
import { useT } from '@/lib/i18n';
import type { WorkerTotals } from '@/lib/types';
import { HEAD, Panel } from './panel';

/** Pieces given to each tailor and job worker: how many are done, still open and rejected. */
export const WorkersTable = ({ tailors, jobWork }: { tailors: WorkerTotals[]; jobWork: WorkerTotals[] }) => {
  const t = useT();
  const group = (title: string, rows: WorkerTotals[], empty: string) => (
    <TBody>
      <TR>
        <TH scope="colgroup" className={HEAD}>{title}</TH>
        <TH className={HEAD}>{t('Done')}</TH>
        <TH className={cn(HEAD, 'text-right')}>{t('Open')}</TH>
        <TH className={cn(HEAD, 'text-right')}>{t('Rejected')}</TH>
      </TR>
      {rows.length === 0 ? (
        <TR>
          <TD colSpan={4} className="text-ink-muted">{empty}</TD>
        </TR>
      ) : (
        rows.map((w) => {
          const unnamed = w.employeeId === null;
          const name = unnamed ? t('Not named') : w.employeeName;
          return (
            <TR key={`${w.employeeId ?? 'none'}-${w.employeeName}`}>
              <TD className={cn('text-label', unnamed ? 'text-warning' : 'text-ink')}>{name}</TD>
              <TD>
                <p className="tabular text-caption text-ink">{t('{a} of {b}', { a: formatNumber(w.completed), b: formatNumber(w.assigned) })}</p>
                <ProgressBar className="mt-1 w-32" size="sm" tone="production" value={w.completed + w.rejected} max={w.assigned}
                  label={t('{name}: {a} of {b} pieces done', { name, a: formatNumber(w.completed), b: formatNumber(w.assigned) })} />
              </TD>
              <TD className={cn('tabular text-right', w.open > 0 && 'font-semibold')}>{formatNumber(w.open)}</TD>
              <TD className="tabular text-right">{formatNumber(w.rejected)}</TD>
            </TR>
          );
        })
      )}
    </TBody>
  );

  return (
    <Panel title={t('Tailors and job workers')} note={t('Done out of given')}>
      <Table label={t('Tailors and job workers')}>
          {group(t('Tailor'), tailors, t('No pieces assigned in Stitching yet.'))}
          {group(t('Job worker'), jobWork, t('No pieces assigned in Job Work yet.'))}
        </Table>
    </Panel>
  );
};
