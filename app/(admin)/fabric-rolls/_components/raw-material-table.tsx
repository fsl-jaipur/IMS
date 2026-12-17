'use client';

import { Eye, PackagePlus } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { IconButton } from '@/components/ui/icon-button';
import { ProductImage } from '@/components/ui/product-image';
import { ProgressBar } from '@/components/ui/progress-bar';
import { Table, TBody, TD, TH, THead, TR } from '@/components/ui/table';
import { cn } from '@/lib/cn';
import { ITEMS } from '@/lib/constants';
import { isLow, usableMeters, type FabricRow, type FabricStatus } from '@/lib/fabric';
import { formatMeters, formatNumber, formatShortDate } from '@/lib/format';
import { useT, type T } from '@/lib/i18n';
import type { OverviewBundle, Tone } from '@/lib/types';

export const STATUS_TONE: Record<FabricStatus, Tone> = {
  'Not received': 'muted',
  'Partly received': 'warn',
  'Fully received': 'ok',
};

const BundleCell = ({ bundle, t }: { bundle: OverviewBundle | undefined; t: T }) => {
  if (!bundle) return <span className="text-caption text-ink-muted">{t('Not received')}</span>;
  const usable = usableMeters(bundle);
  const low = isLow(bundle);
  return (
    <div className="min-w-[132px]">
      <p className="tabular flex items-center gap-1.5 text-label text-ink">
        {formatNumber(bundle.remainingMeters)}
        <span className="font-normal text-ink-muted">
          / {formatNumber(usable)} {t('m')}
        </span>
        {low && (
          <Badge tone="warn" dot={false}>
            {t('Low')}
          </Badge>
        )}
      </p>
      <ProgressBar
        className="mt-1.5"
        size="sm"
        tone={low ? 'warning' : 'fabric'}
        value={bundle.remainingMeters}
        max={usable}
        label={t('{item}: {a} of {b} meters left', { item: t(bundle.item), a: formatNumber(bundle.remainingMeters), b: formatNumber(usable) })}
      />
      <p className="mt-1 text-caption text-ink-muted">
        {bundle.bundleNumber ? t('Bundle {n}', { n: bundle.bundleNumber }) : t('No bundle number')}
        {bundle.rejectedMeters > 0 && (
          <span className="text-danger"> · {t('{m} rejected', { m: formatMeters(bundle.rejectedMeters) })}</span>
        )}
      </p>
    </div>
  );
};

interface RawMaterialTableProps {
  rows: FabricRow[];
  canReceive: boolean;
  highlightCode: string | null;
  onReceive: (productCode: string) => void;
  onView: (productCode: string) => void;
}

/** One row per product: meters left in its Top, Bottom and Dupatta bundles. */
export const RawMaterialTable = ({ rows, canReceive, highlightCode, onReceive, onView }: RawMaterialTableProps) => {
  const t = useT();
  return (
    <Table label={t('Fabric per product')}>
      <THead>
        <tr>
          <TH>{t('Product')}</TH>
          <TH>{t('Status')}</TH>
          {ITEMS.map((item) => (
            <TH key={item}>{t(item)}</TH>
          ))}
          <TH className="text-right">{t('Fabric left')}</TH>
          <TH>
            <span className="sr-only">{t('Actions')}</span>
          </TH>
        </tr>
      </THead>
      <TBody>
        {rows.map((r) => (
          <TR key={r.productCode} className={cn('align-top', highlightCode === r.productCode && 'animate-highlight')}>
            <TD>
              <div className="flex min-w-[150px] items-center gap-3">
                <ProductImage src={r.imageUrl} code={r.productCode} size="sm" />
                <div>
                  <p className="text-label text-ink">{r.productCode}</p>
                  <p className="text-caption text-ink-muted">
                    {r.lastDelivery
                      ? t('Fabric received {date}', { date: formatShortDate(r.lastDelivery.slice(0, 10)) })
                      : t('Product added {date}', { date: formatShortDate(r.receivedAt.slice(0, 10)) })}
                  </p>
                </div>
              </div>
            </TD>
            <TD>
              <Badge tone={STATUS_TONE[r.status]}>{t(r.status)}</Badge>
            </TD>
            {ITEMS.map((item) => (
              <TD key={item}>
                <BundleCell bundle={r.bundles[item]} t={t} />
              </TD>
            ))}
            <TD className="tabular whitespace-nowrap text-right">
              {r.status === 'Not received' ? (
                <span className="text-ink-muted">—</span>
              ) : (
                <>
                  <p className="text-label text-ink">{formatMeters(r.remainingMeters)}</p>
                  <p className="text-caption text-ink-muted">
                    {t('{m} used', { m: formatMeters(r.usedMeters) })}
                  </p>
                </>
              )}
            </TD>
            <TD>
              <div className="flex items-center justify-end gap-1">
                {canReceive && (
                  <Button
                    size="sm"
                    onClick={() => onReceive(r.productCode)}
                    aria-label={t('Receive fabric for {code}', { code: r.productCode })}
                  >
                    <PackagePlus aria-hidden size={16} strokeWidth={1.8} />
                    {t('Receive')}
                  </Button>
                )}
                <IconButton label={t('View {code}', { code: r.productCode })} onClick={() => onView(r.productCode)}>
                  <Eye size={16} strokeWidth={1.8} />
                </IconButton>
              </div>
            </TD>
          </TR>
        ))}
      </TBody>
    </Table>
  );
};
