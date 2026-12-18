'use client';

import { PackageOpen } from 'lucide-react';
import Link from 'next/link';
import { Badge } from '@/components/ui/badge';
import { Card, CardHeader } from '@/components/ui/card';
import { EmptyState } from '@/components/ui/empty-state';
import { ProductImage } from '@/components/ui/product-image';
import { StageTracker } from '@/components/ui/stage-tracker';
import { TBody, TD, TH, THead, TR, Table } from '@/components/ui/table';
import { cn } from '@/lib/cn';
import { formatNumber, formatShortDate } from '@/lib/format';
import { useT } from '@/lib/i18n';
import { furthestStage, stageLabel } from '@/lib/logic';
import type { ProductProgress } from '@/lib/types';

interface ProductsInProductionProps {
  products: ProductProgress[];
  selectedCode: string | null;
  onSelect: (code: string | null) => void;
}

const Num = ({ value, tone }: { value: number; tone?: 'bad' | 'ok' }) => (
  <span
    className={cn(
      'tabular text-label',
      value === 0 && 'text-ink-muted',
      value > 0 && tone === 'bad' && 'text-danger',
      value > 0 && tone === 'ok' && 'text-success',
    )}
  >
    {formatNumber(value)}
  </span>
);

export const ProductsInProduction = ({ products, selectedCode, onSelect }: ProductsInProductionProps) => {
  const toggle = (code: string) => onSelect(selectedCode === code ? null : code);
  const t = useT();

  return (
    <Card>
      <CardHeader
        title={t('Products')}
        subtitle={selectedCode ? t('Showing one product. Select it again to see all.') : t('Select a product to follow it above')}
      />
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
        <Table label={t('Products in production')} className="mt-3">
          <THead>
            <tr>
              <TH>{t('Product')}</TH>
              <TH>{t('Stage')}</TH>
              <TH className="text-right">{t('Sets cut')}</TH>
              <TH className="text-right">{t('Stitching')}</TH>
              <TH className="text-right">{t('Job Work')}</TH>
              <TH className="text-right">{t('Finishing')}</TH>
              <TH className="text-right">{t('Packed')}</TH>
              <TH className="text-right">{t('Rejected')}</TH>
            </tr>
          </THead>
          <TBody>
            {products.map((p) => {
              const isSelected = selectedCode === p.productCode;
              const stage = furthestStage(p);
              return (
                <TR
                  key={p.productCode}
                  onClick={() => toggle(p.productCode)}
                  className={cn('cursor-pointer transition-colors', isSelected ? 'bg-fabric-50' : 'hover:bg-surface-50')}
                >
                  <TD>
                    <div className="flex min-w-[180px] items-center gap-3">
                      <ProductImage src={p.imageUrl} code={p.productCode} size="sm" />
                      <div className="min-w-0">
                        <button
                          type="button"
                          aria-pressed={isSelected}
                          className="whitespace-nowrap rounded-sm text-label font-semibold text-ink"

                        >
                          {p.productCode}
                          <span className="sr-only">{isSelected ? t(', selected. Show all products') : t(', show this product')}</span>
                        </button>
                        <p className="whitespace-nowrap text-caption font-normal text-ink-muted">
                          {t('Received {date}', { date: formatShortDate(p.receivedAt.slice(0, 10)) })}
                        </p>
                      </div>
                    </div>
                  </TD>
                  <TD>
                    <div className="flex flex-col items-start gap-1.5">
                      <Badge tone={stage < 0 ? 'fabric' : p.packedReady > 0 && p.packedReady >= p.cut ? 'ok' : 'production'}>
                        {stageLabel(stage, t)}
                      </Badge>
                      <StageTracker stage={stage} />
                    </div>
                  </TD>
                  <TD className="text-right">
                    <Num value={p.cut} />
                  </TD>
                  <TD className="text-right">
                    <Num value={p.inStitching} />
                  </TD>
                  <TD className="text-right">
                    <Num value={p.inJobWork} />
                  </TD>
                  <TD className="text-right">
                    <Num value={p.inFinishing} />
                  </TD>
                  <TD className="text-right">
                    <Num value={p.packedReady} tone="ok" />
                  </TD>
                  <TD className="text-right">
                    <Num value={p.rejected} tone="bad" />
                  </TD>
                </TR>
              );
            })}
          </TBody>
        </Table>
      )}
    </Card>
  );
};
