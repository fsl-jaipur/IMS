'use client';

import { Eye } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { IconButton } from '@/components/ui/icon-button';
import { ProductImage } from '@/components/ui/product-image';
import { TBody, TD, TH, THead, TR, Table } from '@/components/ui/table';
import { cn } from '@/lib/cn';
import { formatNumber, formatShortDate } from '@/lib/format';
import { useT } from '@/lib/i18n';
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
  onView: (product: ProductSummary) => void;
}

export const ProductsTable = ({ products, highlightCode, onView }: ProductsTableProps) => {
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
        return (
          <TR
            key={p.productCode}
            onClick={() => onView(p)}
            className={cn('cursor-pointer hover:bg-surface-50', highlightCode === p.productCode && 'animate-highlight')}
          >
            <TD>
              <div className="flex min-w-[180px] items-center gap-3">
                <ProductImage src={p.imageUrl} code={p.productCode} size="sm" />
                <p className="text-label text-ink">
                  {p.productCode}
                </p>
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
              <IconButton
                label={t('View {code}', { code: p.productCode })}
                onClick={(e) => {
                  e.stopPropagation();
                  onView(p);
                }}
              >
                <Eye size={16} strokeWidth={1.8} />
              </IconButton>
            </TD>
          </TR>
        );
      })}
    </TBody>
  </Table>
  );
};
