import { ArrowRight, Check } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Card, CardHeader } from '@/components/ui/card';
import { ProgressBar } from '@/components/ui/progress-bar';
import { cn } from '@/lib/cn';
import { FABRIC_PLANNING_STEPS, STAGES } from '@/lib/constants';
import { formatNumber, plural } from '@/lib/format';
import { stageIndex } from '@/lib/logic';
import type { Stage } from '@/lib/types';
import type { DashboardData } from './use-dashboard-data';

type TileState = 'now' | 'done' | 'skipped' | 'idle';

const TILE: Record<TileState, string> = {
  now: 'bg-production-700 text-white',
  done: 'bg-production-50 text-production-700',
  skipped: 'bg-surface-100 text-ink-muted',
  idle: 'bg-production-50 text-production-700',
};

export const ProductionFlow = ({ data }: { data: DashboardData }) => {
  const { selected, productById, totals, stageTotals } = data;
  const product = selected ? productById.get(selected.productId) : undefined;
  const counts: Record<Stage, number> = selected ? selected.piecesAt : stageTotals;
  const max = Math.max(1, ...STAGES.map((s) => counts[s] ?? 0));
  const current = selected ? stageIndex(selected.currentStage) : null;

  const planning: Record<(typeof FABRIC_PLANNING_STEPS)[number], string> = selected
    ? {
        'Fabric inward': selected.lot,
        'Roll registration': `${selected.rollsAllocated} ${plural(selected.rollsAllocated, 'roll')}`,
        'Production order': selected.orderId,
        'Production batch': selected.id,
      }
    : {
        'Fabric inward': `${totals.lots} ${plural(totals.lots, 'lot')}`,
        'Roll registration': `${totals.rolls} ${plural(totals.rolls, 'roll')}`,
        'Production order': `${totals.openOrders} open`,
        'Production batch': `${totals.activeBatches} ${plural(totals.activeBatches, 'batch', 'batches')}`,
      };

  const rework = selected ? selected.rework : totals.rework;
  const rejected = selected ? selected.rejected : totals.rejected;
  const sets = selected ? selected.finishedSets : totals.finishedSets;

  const tileState = (stage: Stage, i: number): TileState => {
    if (current === null) return 'idle';
    if (product && !product.stages.includes(stage)) return 'skipped';
    if (i === current) return 'now';
    if (i < current) return 'done';
    return 'idle';
  };

  return (
    <Card>
      <CardHeader
        id="flow-title"
        title="Where production is now"
        subtitle={
          selected
            ? `${selected.id} · ${product?.name ?? 'Unknown product'} · ${formatNumber(selected.plannedPieces)} pieces planned`
            : `All active batches · ${formatNumber(totals.piecesInWork)} pieces in work`
        }
      />

      <div className="px-4 pb-5 pt-4 sm:px-6">
        <div className="flex flex-col gap-2 md:flex-row md:items-center md:gap-4">
          <p className="shrink-0 text-caption text-ink-muted">Fabric &amp; planning</p>
          <ol className="flex flex-wrap items-center gap-x-1.5 gap-y-2" aria-label="Fabric and planning steps">
            {FABRIC_PLANNING_STEPS.map((step, i) => {
              const isCurrent = selected?.currentStage === 'Production batch' && step === 'Production batch';
              return (
                <li key={step} className="flex items-center gap-1.5" aria-current={isCurrent ? 'step' : undefined}>
                  <Badge tone="fabric" outlined={isCurrent}>
                    {step}
                    <span className="tabular font-semibold">{planning[step]}</span>
                    {isCurrent && <span className="sr-only">(current step)</span>}
                  </Badge>
                  {i < FABRIC_PLANNING_STEPS.length - 1 && (
                    <ArrowRight aria-hidden size={14} strokeWidth={1.8} className="text-ink-muted" />
                  )}
                </li>
              );
            })}
          </ol>
        </div>

        <ol
          aria-label="Production stages"
          className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-4 xl:grid-cols-7"
        >
          {STAGES.map((stage, i) => {
            const state = tileState(stage, i);
            const count = counts[stage] ?? 0;
            return (
              <li
                key={stage}
                aria-current={state === 'now' ? 'step' : undefined}
                className={cn('flex min-w-0 flex-col rounded-md p-3', TILE[state])}
              >
                <div className="flex items-center justify-between gap-1">
                  <span className="flex min-w-0 items-center gap-1 text-caption">
                    {state === 'done' && <Check aria-hidden size={13} strokeWidth={2} className="shrink-0" />}
                    <span className="truncate">
                      {i + 1}. {stage}
                    </span>
                  </span>
                  {state === 'now' && (
                    <span className="rounded-sm bg-surface-0 px-1 text-caption text-production-700">NOW</span>
                  )}
                </div>
                <span className="sr-only">
                  {state === 'done' && 'Done. '}
                  {state === 'now' && 'Current stage. '}
                  {state === 'skipped' && 'Not in this product’s workflow. '}
                </span>
                <span className="tabular mt-2 text-numeral">{formatNumber(count)}</span>
                <span className="text-caption font-normal">
                  {state === 'skipped' ? 'not in workflow' : plural(count, 'piece')}
                </span>
                <ProgressBar
                  className="mt-3"
                  size="sm"
                  tone="production"
                  surface={state === 'now' ? 'dark' : 'tint'}
                  value={count}
                  max={max}
                  label={`${stage}: ${formatNumber(count)} pieces`}
                />
              </li>
            );
          })}
          <li className="flex min-w-0 flex-col rounded-md bg-success-50 p-3 text-success">
            <span className="text-caption">Finished goods</span>
            <span className="tabular mt-2 text-numeral">{formatNumber(sets)}</span>
            <span className="text-caption font-normal">complete {plural(sets, 'set')}</span>
            <span className="mt-3 text-caption font-normal">QC passed</span>
          </li>
        </ol>

        <div className="mt-4 flex flex-wrap items-center gap-2">
          <Badge tone={rework > 0 ? 'warn' : 'muted'}>
            {formatNumber(rework)} {plural(rework, 'piece')} in rework, back to Stitching
          </Badge>
          <Badge tone={rejected > 0 ? 'bad' : 'muted'}>
            {formatNumber(rejected)} {plural(rejected, 'piece')} rejected at Quality check
          </Badge>
          <span className="text-caption font-normal text-ink-muted">A set needs one piece of every size</span>
        </div>
      </div>
    </Card>
  );
};
