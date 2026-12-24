'use client';

import { History, PackagePlus, Scissors } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { ProductImage } from '@/components/ui/product-image';
import { Table, TBody, TD, TH, THead, TR } from '@/components/ui/table';
import { cn } from '@/lib/cn';
import { ITEMS } from '@/lib/constants';
import { type FabricRow, type FabricStatus } from '@/lib/fabric';
import { formatQuantity } from '@/lib/format';
import { useT, type T } from '@/lib/i18n';
import type { RawMaterialFabric, Tone } from '@/lib/types';

export const STATUS_TONE: Record<FabricStatus, Tone> = {
  'Not received': 'muted',
  'Partly received': 'warn',
  'Fully received': 'ok',
};

/** What was received of one component, in its bundle's unit. */
const FabricCell = ({ cell, t }: { cell: RawMaterialFabric; t: T }) => {
  if (cell.state === 'NOT_IN_PRODUCT') return <span className="text-caption text-ink-muted">{t('Not in this product')}</span>;
  if (cell.state === 'NOT_RECEIVED') return <span className="text-caption text-ink-muted">{t('Not received')}</span>;
  return <p className="tabular min-w-[100px] text-label text-ink">{formatQuantity(cell.quantity, cell.unit)}</p>;
};

/** Something was received, so there may be fabric to send (the drawer shows exactly how much is left). */
const hasReceived = (r: FabricRow): boolean => ITEMS.some((i) => r.cells[i].state === 'RECEIVED');

interface RawMaterialTableProps {
  rows: FabricRow[];
  canReceive: boolean;
  highlightCode: string | null;
  onReceive: (productCode: string) => void;
  onSendToCutting: (productCode: string) => void;
  /** Admin only; left out for managers. */
  onShowLog?: (productCode: string) => void;
}

/** One row per product: what was received of its Top, Bottom and Dupatta, in each bundle's unit. Lining fabric is in the drawers. */
export const RawMaterialTable = ({ rows, canReceive, highlightCode, onReceive, onSendToCutting, onShowLog }: RawMaterialTableProps) => {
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
                <p className="text-label text-ink">{r.productCode}</p>
              </div>
            </TD>
            <TD>
              <Badge tone={STATUS_TONE[r.status]}>{t(r.status)}</Badge>
            </TD>
            {ITEMS.map((item) => (
              <TD key={item}>
                <FabricCell cell={r.cells[item]} t={t} />
              </TD>
            ))}
            <TD>
              <div className="flex items-center justify-end gap-1">
                {onShowLog && hasReceived(r) && (
                  <Button size="sm" onClick={() => onShowLog(r.productCode)} aria-label={t('Raw material log of {code}', { code: r.productCode })}>
                    <History aria-hidden size={16} strokeWidth={1.8} />
                    {t('Log')}
                  </Button>
                )}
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
                {/* Once something was received; the drawer shows what is still left to send. */}
                {canReceive && hasReceived(r) && (
                  <Button
                    size="sm"
                    variant="primary"
                    onClick={() => onSendToCutting(r.productCode)}
                    aria-label={t('Send raw material of {code} to Cutting', { code: r.productCode })}
                  >
                    <Scissors aria-hidden size={16} strokeWidth={1.8} />
                    {t('Send to Cutting')}
                  </Button>
                )}
              </div>
            </TD>
          </TR>
        ))}
      </TBody>
    </Table>
  );
};
