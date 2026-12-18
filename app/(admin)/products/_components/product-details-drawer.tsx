'use client';

import { useState } from 'react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Drawer } from '@/components/ui/drawer';
import { ProductImage } from '@/components/ui/product-image';
import { TBody, TD, TH, THead, TR, Table } from '@/components/ui/table';
import { useApiData } from '@/hooks/use-api-data';
import { api, errorMessage } from '@/lib/api';
import { STAGES } from '@/lib/constants';
import { formatMeters, formatNumber, formatShortDate } from '@/lib/format';
import { t as tNow, useT } from '@/lib/i18n';
import { toast } from '@/lib/toast-store';
import { imageSchema } from './product-form';
import { LoadingBlock, Spinner } from '@/components/ui/spinner';

interface ProductDetailsDrawerProps {
  open: boolean;
  productCode: string | null;
  canEdit: boolean;
  onClose: () => void;
  onImageChanged: (productCode: string, imageUrl: string) => void;
}

/** Read-only view of one product: photo, fabric bundles and every department's numbers. */
export const ProductDetailsDrawer = ({ open, productCode, canEdit, onClose, onImageChanged }: ProductDetailsDrawerProps) => {
  const { data, error, loading, reload } = useApiData(
    () => (productCode ? api.getProduct(productCode) : Promise.resolve(null)),
    [productCode],
  );
  const [uploading, setUploading] = useState(false);
  const t = useT();

  const replaceImage = async (file: File | null) => {
    if (!file || !productCode) return;
    const check = imageSchema.safeParse(file);
    if (!check.success) {
      toast(() => tNow(check.error.issues[0].message));
      return;
    }
    setUploading(true);
    try {
      const r = await api.replaceProductImage(productCode, file);
      onImageChanged(productCode, r.imageUrl);
      await reload();
      toast(() => tNow('Photo updated'));
    } catch (err) {
      toast(() => errorMessage(err));
    } finally {
      setUploading(false);
    }
  };

  const stagesWithRows = STAGES.map((s) => ({ ...s, rows: data?.stages.filter((r) => r.stage === s.code) ?? [] }));

  return (
    <Drawer
      open={open}
      onClose={onClose}
      title={productCode ?? t('Product')}
      description={data && !loading ? t('Received {date}', { date: formatShortDate(data.product.receivedAt.slice(0, 10)) }) : undefined}
      footer={<Button onClick={onClose}>{t('Close')}</Button>}
    >
      {!productCode || loading ? (
        <LoadingBlock label={t('Loading')} className="h-40 rounded-md bg-surface-100" />
      ) : error || !data ? (
        <p role="alert" className="rounded-md bg-danger-50 px-3 py-2 text-label text-danger">
          {error ?? t('Product not found.')}
        </p>
      ) : (
        <div className="flex flex-col gap-6">
          <section className="flex items-end gap-4">
            <ProductImage src={data.product.imageUrl} code={data.product.productCode} size="lg" />
            {canEdit && (
              <div>
                <label
                  htmlFor="replace-image"
                  aria-disabled={uploading || undefined}
                  className="inline-flex h-8 cursor-pointer items-center gap-2 rounded-md border border-border bg-surface-0 px-3 text-label text-ink hover:bg-surface-100"
                >
                  {uploading && <Spinner />}
                  {uploading ? t('Uploading…') : t('Replace photo')}
                </label>
                <input
                  id="replace-image"
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  className="sr-only"
                  disabled={uploading}
                  onChange={(e) => {
                    void replaceImage(e.target.files?.[0] ?? null);
                    e.target.value = '';
                  }}
                />
              </div>
            )}
          </section>

          <section aria-labelledby="bundles-title">
            <h3 id="bundles-title" className="text-heading text-ink">
              {t('Fabric bundles')}
            </h3>
            {data.rawMaterials.length === 0 ? (
              <p className="mt-1 text-body text-ink-muted">{t('No fabric received yet.')}</p>
            ) : (
              <Table label={t('Fabric bundles')} className="mt-2 rounded-md border border-border">
                <THead>
                  <tr>
                    <TH>{t('Bundle')}</TH>
                    <TH className="text-right">{t('Received')}</TH>
                    <TH className="text-right">{t('Used')}</TH>
                    <TH className="text-right">{t('Left')}</TH>
                  </tr>
                </THead>
                <TBody>
                  {data.rawMaterials.map((b) => (
                    <TR key={b.item}>
                      <TD>
                        <p className="text-label">{t(b.item)}</p>
                        {b.rejectedMeters > 0 && (
                          <p className="text-caption font-normal text-danger">
                            {t('{m} rejected', { m: formatMeters(b.rejectedMeters) })} · {b.rejectionReason}
                          </p>
                        )}
                      </TD>
                      <TD className="tabular whitespace-nowrap text-right">{formatMeters(b.receivedMeters)}</TD>
                      <TD className="tabular whitespace-nowrap text-right">{formatMeters(b.usedMeters)}</TD>
                      <TD className="tabular whitespace-nowrap text-right text-label">{formatMeters(b.remainingMeters)}</TD>
                    </TR>
                  ))}
                </TBody>
              </Table>
            )}
          </section>

          {stagesWithRows.map((stage) => (
            <section key={stage.code} aria-labelledby={`stage-${stage.code}`}>
              <h3 id={`stage-${stage.code}`} className="flex items-center gap-2 text-heading text-ink">
                {t(stage.name)}
                {stage.rows.length === 0 && <Badge tone="muted">{t('Not started')}</Badge>}
              </h3>
              {stage.rows.length > 0 && (
                <Table label={t('{stage} by item and size', { stage: t(stage.name) })} className="mt-2 rounded-md border border-border">
                  <THead>
                    <tr>
                      <TH>{t('Item')}</TH>
                      <TH className="text-right">{stage.code === 'CUTTING' ? t('Cut') : t('In')}</TH>
                      <TH className="text-right">{stage.code === 'FINISHING' ? t('Packed') : t('Done')}</TH>
                      <TH className="text-right">{t('Rej.')}</TH>
                      <TH className="text-right">{stage.code === 'FINISHING' ? t('Left') : t('Sent')}</TH>
                    </tr>
                  </THead>
                  <TBody>
                    {stage.rows.map((r) => (
                      <TR key={`${r.item}-${r.size}`}>
                        <TD className="whitespace-nowrap text-label">
                          {t(r.item)} {r.size}
                        </TD>
                        <TD className="tabular text-right">{formatNumber(r.received)}</TD>
                        <TD className="tabular text-right">{formatNumber(r.processed)}</TD>
                        <TD className={`tabular text-right ${r.rejected > 0 ? 'text-danger' : ''}`}>{formatNumber(r.rejected)}</TD>
                        <TD className="tabular text-right">
                          {formatNumber(stage.code === 'FINISHING' ? r.inDepartment : r.transferred)}
                        </TD>
                      </TR>
                    ))}
                  </TBody>
                </Table>
              )}
            </section>
          ))}
        </div>
      )}
    </Drawer>
  );
};
