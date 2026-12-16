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
import { toast } from '@/lib/toast-store';
import { imageSchema } from './product-form';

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

  const replaceImage = async (file: File | null) => {
    if (!file || !productCode) return;
    const check = imageSchema.safeParse(file);
    if (!check.success) {
      toast(check.error.issues[0].message);
      return;
    }
    setUploading(true);
    try {
      const r = await api.replaceProductImage(productCode, file);
      onImageChanged(productCode, r.imageUrl);
      await reload();
      toast('Photo updated');
    } catch (err) {
      toast(errorMessage(err));
    } finally {
      setUploading(false);
    }
  };

  const stagesWithRows = STAGES.map((s) => ({ ...s, rows: data?.stages.filter((r) => r.stage === s.code) ?? [] }));

  return (
    <Drawer
      open={open}
      onClose={onClose}
      title={productCode ?? 'Product'}
      description={data ? `Received ${formatShortDate(data.product.receivedAt.slice(0, 10))}` : undefined}
      footer={<Button onClick={onClose}>Close</Button>}
    >
      {loading && !data ? (
        <div aria-busy="true" aria-label="Loading" className="h-40 animate-pulse rounded-md bg-surface-100" />
      ) : error || !data ? (
        <p role="alert" className="rounded-md bg-danger-50 px-3 py-2 text-label text-danger">
          {error ?? 'Product not found.'}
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
                  className="inline-flex h-8 cursor-pointer items-center rounded-md border border-border bg-surface-0 px-3 text-label text-ink hover:bg-surface-100"
                >
                  {uploading ? 'Uploading…' : 'Replace photo'}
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
              Fabric bundles
            </h3>
            {data.rawMaterials.length === 0 ? (
              <p className="mt-1 text-body text-ink-muted">No fabric received yet.</p>
            ) : (
              <Table label="Fabric bundles" className="mt-2 rounded-md border border-border">
                <THead>
                  <tr>
                    <TH>Bundle</TH>
                    <TH className="text-right">Received</TH>
                    <TH className="text-right">Used</TH>
                    <TH className="text-right">Left</TH>
                  </tr>
                </THead>
                <TBody>
                  {data.rawMaterials.map((b) => (
                    <TR key={b.item}>
                      <TD>
                        <p className="text-label">{b.item}</p>
                        {b.rejectedMeters > 0 && (
                          <p className="text-caption font-normal text-danger" data-no-hindi>
                            {formatMeters(b.rejectedMeters)} rejected · {b.rejectionReason}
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
                {stage.name}
                {stage.rows.length === 0 && <Badge tone="muted">Not started</Badge>}
              </h3>
              {stage.rows.length > 0 && (
                <Table label={`${stage.name} by item and size`} className="mt-2 rounded-md border border-border">
                  <THead>
                    <tr>
                      <TH>Item</TH>
                      <TH className="text-right">{stage.code === 'CUTTING' ? 'Cut' : 'In'}</TH>
                      <TH className="text-right">{stage.code === 'FINISHING' ? 'Packed' : 'Done'}</TH>
                      <TH className="text-right">Rej.</TH>
                      <TH className="text-right">{stage.code === 'FINISHING' ? 'Left' : 'Sent'}</TH>
                    </tr>
                  </THead>
                  <TBody>
                    {stage.rows.map((r) => (
                      <TR key={`${r.item}-${r.size}`}>
                        <TD className="whitespace-nowrap text-label">
                          {r.item} {r.size}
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
