'use client';

import { TriangleAlert } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Card, CardHeader } from '@/components/ui/card';
import { formatMeters, formatNumber } from '@/lib/format';
import { WIDTH_LABEL, estimateProblem, type FabricEstimate } from '@/lib/garment';
import { useT } from '@/lib/i18n';
import { tm } from './msg';

const perPiece = (m: number) => formatMeters(m, 3);

/** About how many pieces the fabric used stands for, and how many more the rest makes. Only for fabric in meters. */
export const FabricEstimateCard = ({ estimates }: { estimates: FabricEstimate[] }) => {
  const t = useT();
  if (estimates.length === 0) return null;
  return (
    <Card className="mb-6">
      <CardHeader title={t('Fabric estimate')} subtitle={t('Worked out from the average meters per piece. The parts cut are the real count.')} />
      <ul className="grid gap-4 px-4 pb-5 pt-3 sm:px-6 lg:grid-cols-2">
        {estimates.map((e) => {
          const problem = estimateProblem(e);
          const rows: [string, string | null][] = [
            [t('Meters received'), e.receivedMeters === null ? null : formatMeters(e.receivedMeters)],
            // The estimate also counts fabric that is still in the store.
            [t('Of that, with Cutting'), e.atCuttingMeters === null || e.atCuttingMeters === e.receivedMeters ? null : formatMeters(e.atCuttingMeters)],
            [t('Meters used'), e.usedMeters === null ? null : formatMeters(e.usedMeters)],
            [t('Put in stock before'), e.stockMeters ? formatMeters(e.stockMeters) : null],
            [t('Meters left'), e.leftMeters === null ? null : formatMeters(e.leftMeters)],
            [t('Average for one piece'), e.average === null ? null : perPiece(e.average)],
            [t('Left over after the last piece'), problem || e.spareMeters === null ? null : formatMeters(e.spareMeters)],
          ];
          return (
            <li key={e.item} className="min-w-0 rounded-md border border-border">
              <div className="flex flex-wrap items-center gap-2 border-b border-border px-3 py-2">
                <h3 className="mr-auto text-heading text-ink">{t(e.item)}</h3>
                {e.category && <Badge tone="fabric">{e.category.name}</Badge>}
                {e.width && <Badge tone="muted">{t(WIDTH_LABEL[e.width])}</Badge>}
              </div>
              {problem ? (
                <p role="status" className="flex items-start gap-2 bg-warning-50 px-3 py-2 text-label text-ink">
                  <TriangleAlert aria-hidden size={16} strokeWidth={1.8} className="mt-0.5 shrink-0 text-warning" />
                  {tm(t, problem)}
                </p>
              ) : (
                <dl className="grid grid-cols-3 gap-3 px-3 py-3">
                  {(
                    [
                      ['Used for about', e.piecesUsed],
                      ['Really cut', e.actualPieces],
                      ['Can still make about', e.piecesLeft],
                    ] as const
                  ).map(([label, v]) => (
                    <div key={label} className="flex min-w-0 flex-col justify-between">
                      <dt className="text-caption text-ink-muted">{t(label)}</dt>
                      <dd className="tabular mt-1 text-title text-ink">
                        {v === null ? '–' : formatNumber(v)} <span className="text-label text-ink-muted">{t('pcs')}</span>
                      </dd>
                    </div>
                  ))}
                </dl>
              )}
              <dl className="grid grid-cols-[1fr_auto] gap-x-3 gap-y-1 border-t border-border px-3 py-2 text-caption">
                {rows.map(([label, value]) =>
                  value === null ? null : (
                    <div key={label} className="contents">
                      <dt className="text-ink-muted">{label}</dt>
                      <dd className="tabular whitespace-nowrap text-right text-ink">{value}</dd>
                    </div>
                  ),
                )}
              </dl>
            </li>
          );
        })}
      </ul>
    </Card>
  );
};
