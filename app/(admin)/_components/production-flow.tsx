'use client';

import { ArrowRight, Check } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Card, CardHeader } from '@/components/ui/card';
import { ProgressBar } from '@/components/ui/progress-bar';
import { cn } from '@/lib/cn';
import { STAGES } from '@/lib/constants';
import { formatMeters, formatNumber } from '@/lib/format';
import { tn, useT } from '@/lib/i18n';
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
  const t = useT();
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
    [t('Fabric received'), formatMeters(fabric.receivedMeters)],
    [t('Used in cutting'), formatMeters(fabric.usedMeters)],
    [t('Fabric left'), formatMeters(fabric.remainingMeters)],
  ];

  return (
    <Card>
      <CardHeader
        id="flow-title"
        title={t('Where production is now')}
        subtitle={
          selected
            ? `${selected.productCode} · ${tn(t, selected.cut, '{n} piece cut', '{n} pieces cut', { n: formatNumber(selected.cut) })}`
            : `${t('All products')} · ${tn(t, totals.inProduction, '{n} piece in production', '{n} pieces in production', { n: formatNumber(totals.inProduction) })}`
        }
      />

      <div className="px-4 pb-5 pt-4 sm:px-6">
        <div className="flex flex-col gap-2 md:flex-row md:items-center md:gap-4">
          <p className="shrink-0 text-caption text-ink-muted">{t('Raw material')}</p>
          <ol className="flex flex-wrap items-center gap-x-1.5 gap-y-2" aria-label={t('Fabric')}>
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

        <ol aria-label={t('Departments')} className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-3 xl:grid-cols-5">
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
                      {i + 1}. {t(stage.name)}
                    </span>
                  </span>
                  {state === 'now' && (
                    <span className="rounded-sm bg-surface-0 px-1 text-caption text-production-700">{t('NOW')}</span>
                  )}
                </div>
                <span className="sr-only">
                  {state === 'done' && `${t('Done.')} `}
                  {state === 'now' && `${t('Furthest stage reached.')} `}
                </span>
                <span className="tabular mt-2 text-numeral">{formatNumber(count)}</span>
                <span className="text-caption font-normal">
                  {stage.code === 'CUTTING' ? tn(t, count, 'set here now', 'sets here now') : tn(t, count, 'piece here now', 'pieces here now')}
                </span>
                <span className="tabular mt-1 text-caption font-normal opacity-80">
                  {stage.code === 'CUTTING'
                    ? t('{a} sets · {b} sent', { a: formatNumber(s?.completed ?? 0), b: formatNumber(s?.sentOn ?? 0) })
                    : t('{a} in · {b} done', { a: formatNumber(s?.received ?? 0), b: formatNumber(s?.completed ?? 0) })}
                  {(s?.rejected ?? 0) > 0 && ` · ${t('{n} rej.', { n: formatNumber(s!.rejected) })}`}
                </span>
                <ProgressBar
                  className="mt-3"
                  size="sm"
                  tone="production"
                  surface={state === 'now' ? 'dark' : 'tint'}
                  value={count}
                  max={max}
                  label={t('{stage}: {n} pieces in the department', { stage: t(stage.name), n: formatNumber(count) })}
                />
              </li>
            );
          })}
          <li className="flex min-w-0 flex-col rounded-md bg-success-50 p-3 text-success">
            <span className="text-caption">{t('Packed & ready')}</span>
            <span className="tabular mt-2 text-numeral">{formatNumber(totals.packedReady)}</span>
            <span className="text-caption font-normal">{tn(t, totals.packedReady, 'piece', 'pieces')}</span>
            <span className="mt-3 text-caption font-normal">{t('Finished in Finishing')}</span>
          </li>
        </ol>

        <div className="mt-4 flex flex-wrap items-center gap-2">
          <Badge tone={inTransitPieces > 0 ? 'warn' : 'muted'}>
            {tn(t, inTransitPieces, '{n} piece sent but not yet received', '{n} pieces sent but not yet received', { n: formatNumber(inTransitPieces) })}
          </Badge>
          <Badge tone={totals.totalRejected > 0 ? 'bad' : 'muted'}>
            {tn(t, totals.totalRejected, '{n} piece rejected', '{n} pieces rejected', { n: formatNumber(totals.totalRejected) })}
          </Badge>
          <span className="text-caption font-normal text-ink-muted">{t('Pieces move Cutting → Stitching → Job Work → Finishing')}</span>
        </div>
      </div>
    </Card>
  );
};
