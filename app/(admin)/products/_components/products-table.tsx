'use client';

import { ArchiveRestore, Eye } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { IconButton } from '@/components/ui/icon-button';
import { ProductImage } from '@/components/ui/product-image';
import { TBody, TD, TH, THead, TR, Table } from '@/components/ui/table';
import { cn } from '@/lib/cn';
import { formatNumber, formatShortDate } from '@/lib/format';
import { useT } from '@/lib/i18n';
import { productItems } from '@/lib/products';
import type { ProductSummary } from '@/lib/types';

export type ProductStatus = 'Not cut yet' | 'In production' | 'Packed';

export const productStatus = (p: ProductSummary): ProductStatus => {
  if (p.totalCut === 0) return 'Not cut yet';
  if (p.packedReady > 0 && p.packedReady + p.totalRejected >= p.totalCut) return 'Packed';
  return 'In production';
};

const STATUS_TONE = { 'Not cut yet': 'fabric', 'In production': 'production', Packed: 'ok' } as const;

interface ProductsTableProps {
  products: ProductSummary[];
  highlightCode: string | null;
  /** Opens the product. Left out for deleted products, which can only be restored. */
  onView?: (product: ProductSummary) => void;
  /** Admin, deleted products view. */
  onRestore?: (product: ProductSummary) => void;
  /** Product Code being restored right now. */
  restoring?: string | null;
}

export const ProductsTable = ({ products, highlightCode, onView, onRestore, restoring }: ProductsTableProps) => {
  const t = useT();
  return (
  <Table label={t('Products')}>
    <THead>
      <tr>
        <TH>{t('Product')}</TH>
        <TH>{t('Received')}</TH>
        <TH>{t('Status')}</TH>
        <TH className="text-right">{t('Pieces cut')}</TH>
        <TH className="text-right">{t('Packed & ready')}</TH>
        <TH className="text-right">{t('Rejected')}</TH>
        <TH>
          <span className="sr-only">{t('Actions')}</span>
        </TH>
      </tr>
    </THead>
    <TBody>
      {products.map((p) => {
        const status = productStatus(p);
        const items = productItems(p);
        return (
          <TR
            key={p.productCode}
            onClick={onView ? () => onView(p) : undefined}
            className={cn(onView && 'cursor-pointer hover:bg-surface-50', highlightCode === p.productCode && 'animate-highlight')}
          >
            <TD>
              <div className="flex min-w-[180px] items-center gap-3">
                <ProductImage src={p.imageUrl} code={p.productCode} size="sm" />
                <div>
                  <p className="text-label text-ink">{p.productCode}</p>
                  {p.productName && <p className="text-caption font-normal text-ink">{p.productName}</p>}
                  {items && (
                    <p className="text-caption font-normal text-ink-muted">
                      {items.map((i) => t(i)).join(' · ')}
                      {p.hasKali && Number(p.kaliPerTop) > 0 && ` · ${t('Kali ({n})', { n: Number(p.kaliPerTop) })}`}
                      {p.sizes && p.sizes.length > 0 && ` · ${p.sizes.join(', ')}`}
                    </p>
                  )}
                </div>
              </div>
            </TD>
            <TD className="tabular whitespace-nowrap">{formatShortDate(p.receivedAt.slice(0, 10))}</TD>
            <TD>
              <Badge tone={STATUS_TONE[status]}>{t(status)}</Badge>
            </TD>
            <TD className="tabular text-right">{formatNumber(p.totalCut)}</TD>
            <TD className="tabular text-right">{formatNumber(p.packedReady)}</TD>
            <TD className={cn('tabular text-right', p.totalRejected > 0 && 'text-danger')}>{formatNumber(p.totalRejected)}</TD>
            <TD className="text-right">
              {onRestore ? (
                <Button size="sm" loading={restoring === p.productCode} disabled={restoring != null} onClick={() => onRestore(p)}>
                  {restoring !== p.productCode && <ArchiveRestore aria-hidden size={14} strokeWidth={1.8} />}
                  {t('Restore')}
                </Button>
              ) : onView && (
              <IconButton
                label={t('View {code}', { code: p.productCode })}
                onClick={(e) => {
                  e.stopPropagation();
                  onView(p);
                }}
              >
                <Eye size={16} strokeWidth={1.8} />
              </IconButton>
              )}
            </TD>
          </TR>
        );
      })}
    </TBody>
  </Table>
  );
};
