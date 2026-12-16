import { ArrowRight, Check } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Card, CardHeader } from '@/components/ui/card';
import { ProgressBar } from '@/components/ui/progress-bar';
import { cn } from '@/lib/cn';
import { STAGES } from '@/lib/constants';
import { formatMeters, formatNumber, plural } from '@/lib/format';
import { furthestStage } from '@/lib/logic';
import type { Overview, ProductProgress, StageTotals } from '@/lib/types';

type TileState = 'now' | 'done' | 'idle';

const TILE: Record<TileState, string> = {
  now: 'bg-production-700 text-white',
  done: 'bg-production-50 text-production-700',
  idle: 'bg-production-50 text-production-700',
};

interface ProductionFlowProps {
  overview: Overview;
  selected: ProductProgress | null;
  inTransitPieces: number;
}

export const ProductionFlow = ({ overview, selected, inTransitPieces }: ProductionFlowProps) => {
  const { fabric, totals } = overview;
  const byCode = new Map<string, StageTotals>(overview.byStage.map((s) => [s.stage, s]));
  const max = Math.max(1, ...overview.byStage.map((s) => s.inDepartment));
  const current = selected ? furthestStage(selected) : null;

  const tileState = (i: number): TileState => {
    if (current === null) return 'idle';
    if (i === current) return 'now';
    if (i < current) return 'done';
    return 'idle';
  };

  const fabricSteps: [string, string][] = [
    ['Fabric received', formatMeters(fabric.receivedMeters)],
    ['Used in cutting', formatMeters(fabric.usedMeters)],
    ['Fabric left', formatMeters(fabric.remainingMeters)],
  ];

  return (
    <Card>
      <CardHeader
        id="flow-title"
        title="Where production is now"
        subtitle={
          selected
            ? `${selected.productCode} · ${formatNumber(selected.cut)} pieces cut`
            : `All products · ${formatNumber(totals.inProduction)} pieces in production`
        }
      />

      <div className="px-4 pb-5 pt-4 sm:px-6">
        <div className="flex flex-col gap-2 md:flex-row md:items-center md:gap-4">
          <p className="shrink-0 text-caption text-ink-muted">Raw material</p>
          <ol className="flex flex-wrap items-center gap-x-1.5 gap-y-2" aria-label="Fabric">
            {fabricSteps.map(([step, value], i) => (
              <li key={step} className="flex items-center gap-1.5">
                <Badge tone="fabric">
                  {step}
                  <span className="tabular font-semibold">{value}</span>
                </Badge>
                {i < fabricSteps.length - 1 && (
                  <ArrowRight aria-hidden size={14} strokeWidth={1.8} className="text-ink-muted" />
                )}
              </li>
            ))}
          </ol>
        </div>

        <ol aria-label="Departments" className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-3 xl:grid-cols-5">
          {STAGES.map((stage, i) => {
            const s = byCode.get(stage.code);
            const state = tileState(i);
            const count = s?.inDepartment ?? 0;
            return (
              <li
                key={stage.code}
                aria-current={state === 'now' ? 'step' : undefined}
                className={cn('flex min-w-0 flex-col rounded-md p-3', TILE[state])}
              >
                <div className="flex items-center justify-between gap-1">
                  <span className="flex min-w-0 items-center gap-1 text-caption">
                    {state === 'done' && <Check aria-hidden size={13} strokeWidth={2} className="shrink-0" />}
                    <span className="truncate">
                      {i + 1}. {stage.name}
                    </span>
                  </span>
                  {state === 'now' && (
                    <span className="rounded-sm bg-surface-0 px-1 text-caption text-production-700">NOW</span>
                  )}
                </div>
                <span className="sr-only">
                  {state === 'done' && 'Done. '}
                  {state === 'now' && 'Furthest stage reached. '}
                </span>
                <span className="tabular mt-2 text-numeral">{formatNumber(count)}</span>
                <span className="text-caption font-normal">{plural(count, 'piece')} here now</span>
                <span className="tabular mt-1 text-caption font-normal opacity-80">
                  {stage.code === 'CUTTING'
                    ? `${formatNumber(s?.completed ?? 0)} cut · ${formatNumber(s?.sentOn ?? 0)} sent`
                    : `${formatNumber(s?.received ?? 0)} in · ${formatNumber(s?.completed ?? 0)} done`}
                  {(s?.rejected ?? 0) > 0 && ` · ${formatNumber(s!.rejected)} rej.`}
                </span>
                <ProgressBar
                  className="mt-3"
                  size="sm"
                  tone="production"
                  surface={state === 'now' ? 'dark' : 'tint'}
                  value={count}
                  max={max}
                  label={`${stage.name}: ${formatNumber(count)} pieces in the department`}
                />
              </li>
            );
          })}
          <li className="flex min-w-0 flex-col rounded-md bg-success-50 p-3 text-success">
            <span className="text-caption">Packed &amp; ready</span>
            <span className="tabular mt-2 text-numeral">{formatNumber(totals.packedReady)}</span>
            <span className="text-caption font-normal">{plural(totals.packedReady, 'piece')}</span>
            <span className="mt-3 text-caption font-normal">Finished in Finishing</span>
          </li>
        </ol>

        <div className="mt-4 flex flex-wrap items-center gap-2">
          <Badge tone={inTransitPieces > 0 ? 'warn' : 'muted'}>
            {formatNumber(inTransitPieces)} {plural(inTransitPieces, 'piece')} sent but not yet received
          </Badge>
          <Badge tone={totals.totalRejected > 0 ? 'bad' : 'muted'}>
            {formatNumber(totals.totalRejected)} {plural(totals.totalRejected, 'piece')} rejected
          </Badge>
          <span className="text-caption font-normal text-ink-muted">Pieces move Cutting → Stitching → Hand Job → Finishing</span>
        </div>
      </div>
    </Card>
  );
};
