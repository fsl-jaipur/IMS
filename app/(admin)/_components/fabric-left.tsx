'use client';

import { Layers } from 'lucide-react';
import { EmptyState } from '@/components/ui/empty-state';
import { ProgressBar } from '@/components/ui/progress-bar';
import { ITEMS, LINING_OF } from '@/lib/constants';
import { TBody, TD, TH, THead, TR, Table } from '@/components/ui/table';
import { cn } from '@/lib/cn';
import { formatNumber } from '@/lib/format';
import { tn, useT } from '@/lib/i18n';
import type { Item, Overview, ProductProgress } from '@/lib/types';
import { HEAD, Panel, TOTAL_ROW } from './panel';

interface Cellv {
  left: number;
  usable: number;
  pieces: number;
  meters: boolean;
}

/** Fabric left per style and item, in meters (or pieces for ready-cut material). */
export const FabricLeft = ({ fabric, bundles, products }: Pick<Overview, 'fabric' | 'bundles'> & { products: ProductProgress[] }) => {
  const t = useT();
  const order = products.map((p) => p.productCode);
  const codes = Array.from(new Set(bundles.map((b) => b.productCode))).sort((a, b) => {
    const ia = order.indexOf(a);
    const ib = order.indexOf(b);
    return (ia < 0 ? 1e9 : ia) - (ib < 0 ? 1e9 : ib);
  });
  const cutOf = new Map(products.map((p) => [p.productCode, p.cut]));

  const grid = new Map<string, Map<Item, Cellv>>();
  const used = new Map<string, { m: number; meters: boolean }>();
  for (const b of bundles) {
    const meters = (b.unit ?? 'METERS') === 'METERS';
    const u = used.get(b.productCode) ?? { m: 0, meters: false };
    used.set(b.productCode, { m: u.m + (meters ? b.usedMeters : 0), meters: u.meters || meters });
    // Lining fabric counts towards fabric used, but has no column of its own here (Top / Bottom / Dupatta).
    if (LINING_OF[b.item]) continue;
    const item = b.item as Item;
    const row = grid.get(b.productCode) ?? new Map<Item, Cellv>();
    const c = row.get(item) ?? { left: 0, usable: 0, pieces: 0, meters: false };
    if (meters) {
      c.left += b.remainingMeters;
      c.usable += Math.max(0, b.receivedMeters - b.rejectedMeters);
      c.meters = true;
    } else {
      c.pieces += (b.receivedPieces ?? b.receivedQuantity ?? 0) - (b.rejectedPieces ?? b.rejectedQuantity ?? 0);
    }
    row.set(item, c);
    grid.set(b.productCode, row);
  }

  const totals = ITEMS.map((item) => {
    let left = 0;
    let usable = 0;
    for (const row of grid.values()) {
      const c = row.get(item);
      if (c?.meters) {
        left += c.left;
        usable += c.usable;
      }
    }
    return { left, usable };
  });
  const usedTotal = Array.from(used.values()).reduce((s, u) => s + u.m, 0);

  const show = (c: Cellv | undefined) => {
    if (!c) return '–';
    if (c.meters) return `${formatNumber(c.left)} / ${formatNumber(c.usable)}`;
    return t('{n} pcs', { n: formatNumber(c.pieces) });
  };

  return (
    <Panel title={t('Fabric left')} note={tn(t, fabric.bundles, '{n} bundle', '{n} bundles')}>
      <div className="border-b border-border px-4 py-4 sm:px-6">
        <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
          <p className="text-ink">
            <span className="tabular text-numeral">{formatNumber(Math.round(fabric.remainingMeters))} {t('m')}</span>{' '}
            <span className="text-label font-normal text-ink-muted">{t('of {m} m received', { m: formatNumber(Math.round(fabric.receivedMeters)) })}</span>
          </p>
          <p className="text-caption font-normal text-ink-muted">
            {t('{u} m used · {r} m rejected', { u: formatNumber(Math.round(fabric.usedMeters)), r: formatNumber(Math.round(fabric.rejectedMeters)) })}
          </p>
        </div>
        <ProgressBar className="mt-3" size="sm" tone="fabric" value={fabric.remainingMeters} max={fabric.receivedMeters}
          label={t('{a} of {b} meters left', { a: formatNumber(fabric.remainingMeters), b: formatNumber(fabric.receivedMeters) })} />
      </div>
      {codes.length === 0 ? (
        <EmptyState icon={<Layers size={20} strokeWidth={1.8} />} title={t('No fabric received yet.')} message={t('Fabric appears here once the store receives it for a style.')} />
      ) : (
        <Table label={t('Fabric left')}>
            <THead>
              <TR>
                <TH className={HEAD}>{t('Left / received, m')}</TH>
                {ITEMS.map((i) => (
                  <TH key={i} className={cn(HEAD, 'text-right')}>{t(i)}</TH>
                ))}
                <TH className={cn(HEAD, 'text-right')}>{t('Used')}</TH>
              </TR>
            </THead>
            <TBody>
              {codes.map((code) => {
                const row = grid.get(code)!;
                const u = used.get(code);
                const suspicious = !!u?.meters && u.m === 0 && (cutOf.get(code) ?? 0) > 0;
                return (
                  <TR key={code}>
                    <TD className="text-label text-ink">{code}</TD>
                    {ITEMS.map((i) => (
                      <TD key={i} className="tabular whitespace-nowrap text-right">{show(row.get(i))}</TD>
                    ))}
                    <TD className={cn('tabular text-right', suspicious && 'font-semibold text-warning')}>
                      {u?.meters ? formatNumber(u.m) : '–'}
                    </TD>
                  </TR>
                );
              })}
            </TBody>
            <tfoot>
              <TR className={TOTAL_ROW}>
                <TD>{t('Total')}</TD>
                {totals.map((x, i) => (
                  <TD key={ITEMS[i]} className="tabular whitespace-nowrap text-right">
                    {formatNumber(x.left)} / {formatNumber(x.usable)}
                  </TD>
                ))}
                <TD className="tabular text-right">{formatNumber(usedTotal)}</TD>
              </TR>
            </tfoot>
          </Table>
      )}
    </Panel>
  );
};
