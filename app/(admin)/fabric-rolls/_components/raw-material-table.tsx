'use client';

import { Eye, PackagePlus, Scissors } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { IconButton } from '@/components/ui/icon-button';
import { ProductImage } from '@/components/ui/product-image';
import { Table, TBody, TD, TH, THead, TR } from '@/components/ui/table';
import { cn } from '@/lib/cn';
import { ITEMS } from '@/lib/constants';
import { bundleAvailable, bundleReceived, bundleUnit, type FabricRow, type FabricStatus } from '@/lib/fabric';
import { formatQuantity, formatShortDate } from '@/lib/format';
import { useT, type T } from '@/lib/i18n';
import type { OverviewBundle, Tone } from '@/lib/types';

export const STATUS_TONE: Record<FabricStatus, Tone> = {
  'Not received': 'muted',
  'Partly received': 'warn',
  'Fully received': 'ok',
};

/** Only what was received for the bundle, in its unit, and its bundle number. */
const BundleCell = ({ bundle, t }: { bundle: OverviewBundle | undefined; t: T }) => {
  if (!bundle) return <span className="text-caption text-ink-muted">{t('Not received')}</span>;
  return (
    <div className="min-w-[120px]">
      <p className="tabular text-label text-ink">{formatQuantity(bundleReceived(bundle), bundleUnit(bundle))}</p>
      <p className="mt-0.5 text-caption text-ink-muted">
        {bundle.bundleNumber ? t('Bundle {n}', { n: bundle.bundleNumber }) : t('No bundle number')}
      </p>
    </div>
  );
};

/** True once nothing is left to send: every received bundle is fully sent to Cutting (or rejected). */
const allSent = (r: FabricRow): boolean => ITEMS.every((i) => !r.bundles[i] || bundleAvailable(r.bundles[i]!) <= 0);

interface RawMaterialTableProps {
  rows: FabricRow[];
  canReceive: boolean;
  highlightCode: string | null;
  onReceive: (productCode: string) => void;
  onSendToCutting: (productCode: string) => void;
  onView: (productCode: string) => void;
}

/** One row per product: what is left in the store of its Top, Bottom and Dupatta bundles, in each bundle's unit. */
export const RawMaterialTable = ({ rows, canReceive, highlightCode, onReceive, onSendToCutting, onView }: RawMaterialTableProps) => {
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
                {r.items.includes(item) || r.bundles[item] ? (
                  <BundleCell bundle={r.bundles[item]} t={t} />
                ) : (
                  <span className="text-caption text-ink-muted">{t('Not in this product')}</span>
                )}
              </TD>
            ))}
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
                {/* Any received bundle. Greyed out once every bundle has been sent in full. */}
                {canReceive && ITEMS.some((i) => r.bundles[i]) && (
                  <Button
                    size="sm"
                    variant="primary"
                    disabled={allSent(r)}
                    title={allSent(r) ? t('All fabric already sent to Cutting') : undefined}
                    onClick={() => onSendToCutting(r.productCode)}
                    aria-label={
                      allSent(r)
                        ? t('All fabric of {code} already sent to Cutting', { code: r.productCode })
                        : t('Send raw material of {code} to Cutting', { code: r.productCode })
                    }
                  >
                    <Scissors aria-hidden size={16} strokeWidth={1.8} />
                    {t('Send to Cutting')}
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
