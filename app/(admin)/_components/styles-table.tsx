'use client';

import { PackageOpen } from 'lucide-react';
import Link from 'next/link';
import { Badge } from '@/components/ui/badge';
import { EmptyState } from '@/components/ui/empty-state';
import { ProductImage } from '@/components/ui/product-image';
import { StackedBar } from '@/components/ui/stacked-bar';
import { FLOW_COLORS } from '@/lib/chart-colors';
import { TBody, TD, TH, THead, TR, Table } from '@/components/ui/table';
import { cn } from '@/lib/cn';
import { describeSplit, splitStyle, transitByProduct } from '@/lib/dashboard';
import { formatDateTime, formatNumber, formatShortDate } from '@/lib/format';
import { useT } from '@/lib/i18n';
import type { Overview } from '@/lib/types';
import { HEAD, Panel, TOTAL_ROW } from './panel';

interface StylesTableProps {
  overview: Overview;
  selectedCode: string | null;
  onSelect: (code: string | null) => void;
}

/** Every style, newest first: where its pieces are and the four counts. Click one to focus the page on it. */
export const StylesTable = ({ overview, selectedCode, onSelect }: StylesTableProps) => {
  const t = useT();
  const products = overview.products;
  const transit = transitByProduct(overview);
  const sum = (f: (p: (typeof products)[number]) => number) => products.reduce((s, p) => s + f(p), 0);
  const inProd = (p: (typeof products)[number]) => p.inStitching + p.inJobWork + p.inFinishing;

  return (
    <Panel title={t('Styles')} note={t('{n} styles, newest first', { n: products.length })}>
      {products.length === 0 ? (
        <EmptyState
          icon={<PackageOpen size={20} strokeWidth={1.8} />}
          title={t('No products yet')}
          message={t('Register a product to start tracking it through the departments.')}
          action={
            <Link href="/products?add=1" className="text-label text-fabric-700 underline underline-offset-2">
              {t('Add a product')}
            </Link>
          }
        />
      ) : (
        <Table label={t('Styles')}>
            <THead>
              <TR>
                <TH className={HEAD}>{t('Style')}</TH>
                <TH className={HEAD}>{t('Where its pieces are')}</TH>
                <TH className={cn(HEAD, 'text-right')}>{t('Cut')}</TH>
                <TH className={cn(HEAD, 'text-right')}>{t('In production')}</TH>
                <TH className={cn(HEAD, 'text-right')}>{t('Packed')}</TH>
                <TH className={cn(HEAD, 'text-right')}>{t('Rejected')}</TH>
              </TR>
            </THead>
            <TBody>
              {products.map((p) => {
                const split = splitStyle(p, transit.get(p.productCode) ?? 0);
                const selected = selectedCode === p.productCode;
                const partial = p.items && p.items.length > 0 && p.items.length < 3;
                const highReject = p.cut > 0 && p.rejected / p.cut >= 0.1;
                return (
                  <TR
                    key={p.productCode}
                    onClick={() => onSelect(selected ? null : p.productCode)}
                    className={cn('cursor-pointer transition-colors', selected ? 'bg-fabric-50' : 'hover:bg-surface-50')}
                  >
                    <TD>
                      <div className="flex min-w-[170px] items-center gap-3">
                        <ProductImage src={p.imageUrl} code={p.productCode} size="sm" />
                        <div className="min-w-0">
                          <button type="button" aria-pressed={selected} className="whitespace-nowrap rounded-sm text-label font-semibold text-ink">
                            {p.productCode}
                            <span className="sr-only">{selected ? t(', selected. Show all products') : t(', show this product')}</span>
                          </button>
                          <p className="whitespace-nowrap text-caption font-normal text-ink-muted">
                            {partial
                              ? t('{items} only', { items: p.items!.map((i) => t(i)).join(t(' and ')) })
                              : p.lastUpdate
                                ? t('Moved {when}', { when: formatDateTime(p.lastUpdate) })
                                : t('Received {date}, not moved', { date: formatShortDate(p.receivedAt.slice(0, 10)) })}
                          </p>
                        </div>
                      </div>
                    </TD>
                    <TD className="min-w-[180px]">
                      {p.cut === 0 ? (
                        <Badge tone="muted">{t('Not cut yet')}</Badge>
                      ) : (
                        <div className="max-w-[160px]">
                          <StackedBar
                            className="h-2"
                            max={p.cut}
                            segments={[
                              { key: 'w', label: t('Cut, not sent'), value: split.waiting, color: FLOW_COLORS.waiting },
                              { key: 'p', label: t('In production'), value: inProd(p), color: FLOW_COLORS.inProduction },
                              { key: 'o', label: t('On the way'), value: split.onTheWay, color: FLOW_COLORS.onTheWay },
                              { key: 'k', label: t('Packed'), value: split.packed, color: FLOW_COLORS.packed },
                              { key: 'r', label: t('Rejected'), value: split.rejected, color: FLOW_COLORS.rejected },
                            ]}
                          />
                          <p className="mt-1 text-caption font-normal text-ink-muted">{describeSplit(split, p.cut, t)}</p>
                        </div>
                      )}
                    </TD>
                    <TD className="tabular text-right">{formatNumber(p.cut)}</TD>
                    <TD className="tabular text-right">{formatNumber(inProd(p))}</TD>
                    <TD className="tabular text-right">{formatNumber(p.packedReady)}</TD>
                    <TD className={cn('tabular text-right', highReject && 'font-semibold text-danger')}>{formatNumber(p.rejected)}</TD>
                  </TR>
                );
              })}
            </TBody>
            <tfoot>
              <TR className={TOTAL_ROW}>
                <TD colSpan={2}>{t('All styles')}</TD>
                <TD className="tabular text-right">{formatNumber(sum((p) => p.cut))}</TD>
                <TD className="tabular text-right">{formatNumber(sum(inProd))}</TD>
                <TD className="tabular text-right">{formatNumber(sum((p) => p.packedReady))}</TD>
                <TD className="tabular text-right">{formatNumber(sum((p) => p.rejected))}</TD>
              </TR>
            </tfoot>
          </Table>
      )}
    </Panel>
  );
};
