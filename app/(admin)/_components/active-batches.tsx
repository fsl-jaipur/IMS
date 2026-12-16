'use client';

import { Badge } from '@/components/ui/badge';
import { Card, CardHeader } from '@/components/ui/card';
import { ProgressBar } from '@/components/ui/progress-bar';
import { StageTracker } from '@/components/ui/stage-tracker';
import { TBody, TD, TH, THead, TR, Table } from '@/components/ui/table';
import { cn } from '@/lib/cn';
import { daysUntil, formatNumber, formatShortDate, plural } from '@/lib/format';
import { batchProgress } from '@/lib/logic';
import { useDataStore } from '@/lib/store';
import type { Batch } from '@/lib/types';
import type { DashboardData } from './use-dashboard-data';

const DueCell = ({ due }: { due: string }) => {
  const days = daysUntil(due, new Date());
  return (
    <div className="flex flex-col items-start gap-1">
      <span className="tabular whitespace-nowrap">{formatShortDate(due)}</span>
      {days < 0 && <Badge tone="bad">Overdue</Badge>}
      {days === 0 && <Badge tone="warn">Due today</Badge>}
      {days > 0 && (
        <span className="whitespace-nowrap text-caption font-normal text-ink-muted">
          in {days} {plural(days, 'day')}
        </span>
      )}
    </div>
  );
};

export const ActiveBatches = ({ data }: { data: DashboardData }) => {
  const { batches, productById, selected } = data;
  const selectBatch = useDataStore((s) => s.selectBatch);
  const toggle = (b: Batch) => selectBatch(selected?.id === b.id ? null : b.id);

  return (
    <Card>
      <CardHeader
        title="Active batches"
        subtitle={selected ? 'Showing one batch. Select it again to see all.' : 'Select a batch to follow it above'}
      />
      <Table label="Active batches" className="mt-3">
        <THead>
          <tr>
            <TH>Batch</TH>
            <TH>Product</TH>
            <TH>Stage</TH>
            <TH>Progress</TH>
            <TH className="text-right">Sets ready</TH>
            <TH>Due</TH>
          </tr>
        </THead>
        <TBody>
          {batches.map((b) => {
            const product = productById.get(b.productId);
            const isSelected = selected?.id === b.id;
            const pct = batchProgress(b, product?.sizes.length ?? 0);
            return (
              <TR
                key={b.id}
                onClick={() => toggle(b)}
                className={cn('cursor-pointer transition-colors', isSelected ? 'bg-fabric-50' : 'hover:bg-surface-50')}
              >
                <TD>
                  <button
                    type="button"
                    aria-pressed={isSelected}
                    className="whitespace-nowrap rounded-sm text-label font-semibold text-ink"
                  >
                    {b.id}
                    <span className="sr-only">{isSelected ? ', selected. Show all batches' : ', show this batch'}</span>
                  </button>
                  <p className="whitespace-nowrap text-caption font-normal text-ink-muted">
                    {b.orderId} · {b.lot}
                  </p>
                </TD>
                <TD>
                  <p className="text-body text-ink">{product?.name ?? 'Unknown product'}</p>
                  <p className="tabular text-caption font-normal text-ink-muted">
                    {formatNumber(b.plannedPieces)} pcs planned
                  </p>
                </TD>
                <TD>
                  <div className="flex flex-col items-start gap-1.5">
                    <Badge tone={b.currentStage === 'Production batch' ? 'fabric' : 'production'}>
                      {b.currentStage === 'Production batch' ? 'Not cut yet' : b.currentStage}
                    </Badge>
                    <StageTracker stage={b.currentStage} />
                  </div>
                </TD>
                <TD>
                  <div className="flex w-16 flex-col gap-1.5">
                    <span className="tabular text-label">{pct}%</span>
                    <ProgressBar value={pct} tone="production" label={`${b.id} progress`} />
                  </div>
                </TD>
                <TD className="text-right">
                  <span className="tabular text-label">{formatNumber(b.finishedSets)}</span>
                  {b.blockedBy && (
                    <div className="mt-1">
                      <Badge tone="bad">Blocked</Badge>
                    </div>
                  )}
                </TD>
                <TD>
                  <DueCell due={b.due} />
                </TD>
              </TR>
            );
          })}
        </TBody>
      </Table>
    </Card>
  );
};
