'use client';

import { Trash2 } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Drawer } from '@/components/ui/drawer';
import { Field, Input } from '@/components/ui/field';
import { ProductImage } from '@/components/ui/product-image';
import { TBody, TD, TH, THead, TR, Table } from '@/components/ui/table';
import { useApiData } from '@/hooks/use-api-data';
import { useAuthStore } from '@/lib/auth-store';
import { api, errorMessage } from '@/lib/api';
import { ITEMS, PARTS, STAGES } from '@/lib/constants';
import { bundleAvailable, bundleReceived, bundleRejected, bundleSent, bundleUnit } from '@/lib/fabric';
import { formatNumber, formatQuantity, formatShortDate } from '@/lib/format';
import { hasWidth, type GarmentCategory } from '@/lib/garment';
import { t as tNow, tn, useT } from '@/lib/i18n';
import { productItems, sortSizes } from '@/lib/products';
import { toast } from '@/lib/toast-store';
import type { Item, ProductChanges, ProductDetail, Size } from '@/lib/types';
import { ComponentsField, SizesField, type ComponentsValue } from './product-fields';
import { CuttingTransfers } from '../../fabric-rolls/_components/cutting-transfers';
import { SavedWidth } from '../../fabric-rolls/_components/fabric-width';
import { RawMaterialDeliveries } from '../../fabric-rolls/_components/raw-material-deliveries';
import { GiftList } from '../../stock/_components/gift-list';
import { MAX_NAME, checkKaliPerTop, imageSchema } from './product-form';
import { Loader } from '@/components/ui/loader';

interface ProductDetailsDrawerProps {
  open: boolean;
  productCode: string | null;
  /** Admin and Account manager: photo, components, lining and sizes. */
  canEdit: boolean;
  /** Admin only. */
  canDelete?: boolean;
  /** null when the backend does not have them. */
  categories: GarmentCategory[] | null;
  categoriesError: string | null;
  onClose: () => void;
  onImageChanged: (productCode: string, imageUrl: string) => void;
  /** Name, components or sizes were saved, so the list can show them. */
  onDetailsChanged?: (productCode: string, saved: { productName: string | null; items: Item[]; sizes: Size[] }) => void;
  onDeleted?: (productCode: string) => void;
}

interface Draft extends ComponentsValue {
  productName: string;
  sizes: Size[];
}

const draftOf = (d: ProductDetail): Draft => ({
  productName: d.product.productName ?? '',
  // An older backend sends no components: fall back to the items that have parts to cut.
  items: productItems(d.product) ?? ITEMS.filter((i) => d.cuttingParts.some((p) => p.item === i && p.required)),
  hasTopLining: Boolean(d.product.hasTopLining),
  hasBottomLining: Boolean(d.product.hasBottomLining),
  hasKali: Boolean(d.product.hasKali),
  kaliPerTop: d.product.hasKali && d.product.kaliPerTop ? String(d.product.kaliPerTop) : '',
  topCategory: d.product.topCategory?.code ?? '',
  bottomCategory: d.product.bottomCategory?.code ?? '',
  sizes: d.product.sizes ?? [],
});

const sameList = (a: string[], b: string[]) => a.length === b.length && a.every((x) => b.includes(x));

/** Only what changed, as PATCH /products/:productCode expects. */
const changesBetween = (saved: Draft, draft: Draft): ProductChanges => {
  const c: ProductChanges = {};
  if (saved.productName !== draft.productName.trim()) c.productName = draft.productName.trim() || null;
  const has = (d: Draft, i: Item) => d.items.includes(i);
  if (has(saved, 'Top') !== has(draft, 'Top')) c.hasTop = has(draft, 'Top');
  if (has(saved, 'Bottom') !== has(draft, 'Bottom')) c.hasBottom = has(draft, 'Bottom');
  if (has(saved, 'Dupatta') !== has(draft, 'Dupatta')) c.hasDupatta = has(draft, 'Dupatta');
  if (saved.hasTopLining !== draft.hasTopLining) c.hasTopLining = draft.hasTopLining;
  if (saved.hasBottomLining !== draft.hasBottomLining) c.hasBottomLining = draft.hasBottomLining;
  if (saved.hasKali !== draft.hasKali) c.hasKali = draft.hasKali;
  // kaliPerTop goes with Kali switched on (new, or a new number).
  if (draft.hasKali && (saved.hasKali !== draft.hasKali || saved.kaliPerTop !== draft.kaliPerTop) && draft.kaliPerTop)
    c.kaliPerTop = Number(draft.kaliPerTop);
  // An item that is taken away loses its category on the backend.
  if (has(draft, 'Top') && saved.topCategory !== draft.topCategory) c.topCategory = draft.topCategory || null;
  if (has(draft, 'Bottom') && saved.bottomCategory !== draft.bottomCategory) c.bottomCategory = draft.bottomCategory || null;
  if (!sameList(saved.sizes, draft.sizes)) c.sizes = draft.sizes;
  return c;
};

/** One product: photo, components and sizes (editable), raw material with its log, and (Admin) every department's numbers. */
export const ProductDetailsDrawer = ({
  open,
  productCode,
  canEdit,
  canDelete = false,
  categories,
  categoriesError,
  onClose,
  onImageChanged,
  onDetailsChanged,
  onDeleted,
}: ProductDetailsDrawerProps) => {
  const { data, error, loading, reload } = useApiData(
    () => (productCode ? api.getProduct(productCode) : Promise.resolve(null)),
    [productCode],
  );
  // Kept apart: the product still opens without it.
  const stock = useApiData(() => (open && productCode && canEdit ? api.productStock(productCode) : Promise.resolve(null)), [open, productCode, canEdit]);
  const [uploading, setUploading] = useState(false);
  const t = useT();

  /* components, lining and sizes */
  const saved = useMemo(() => (data ? draftOf(data) : null), [data]);
  const [draft, setDraft] = useState<Draft | null>(null);
  useEffect(() => setDraft(saved), [saved]);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<unknown>(null);
  const [kaliError, setKaliError] = useState<string | null>(null);
  const changes = saved && draft ? changesBetween(saved, draft) : {};
  const dirty = Object.keys(changes).length > 0;
  // Save sits in the footer, so bring a save error into view.
  useEffect(() => {
    if (saveError !== null) document.getElementById('save-error')?.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
  }, [saveError]);

  // Every active size can be added; sizes the product already has stay listed even if hidden since.
  const sizesData = useApiData(() => (open && canEdit ? api.listSizes() : Promise.resolve(null)), [open, canEdit]);
  const sizeOptions = useMemo(() => {
    if (!sizesData.data) return null;
    const active = sortSizes(sizesData.data.filter((s) => s.isActive)).map((s) => s.name);
    const extra = (saved?.sizes ?? []).filter((s) => !active.includes(s));
    return [...active, ...extra];
  }, [sizesData.data, saved]);

  // Only an Admin can add to the Sizes list (as on the Sizes page).
  const isAdmin = useAuthStore((st) => st.user?.role) === 'ADMIN';
  const addSize = async (name: string) => {
    await api.createSize(name);
    await sizesData.reload();
  };

  /** Anything recorded for an item (fabric, cutting or pieces in a department) means it can't be removed. */
  const locks = useMemo(() => {
    const items: Partial<Record<Item, string>> = {};
    const lining: Partial<Record<'Top' | 'Bottom', string>> = {};
    const sizes: Partial<Record<Size, string>> = {};
    if (!data) return { items, lining, sizes };
    const cut = (i: Item) => data.cuttingParts.some((p) => p.item === i && p.cut + p.rejected > 0);
    for (const i of ITEMS) {
      const used =
        cut(i) ||
        data.rawMaterials.some((b) => b.item === i) ||
        data.stages.some((r) => r.item === i && r.received + r.assigned + r.processed + r.rejected > 0);
      if (used) items[i] = tNow('{item} already has fabric or pieces recorded, so it can’t be removed.', { item: tNow(i) });
    }
    for (const i of ['Top', 'Bottom'] as const) {
      if (cut(i)) lining[i] = tNow('{item} has already been cut, so this cannot change.', { item: tNow(i) });
    }
    for (const r of data.stages) {
      if (r.size && r.received + r.assigned + r.processed + r.rejected > 0) sizes[r.size] = 'in use';
    }
    return { items, lining, sizes };
    // tNow reads the current language; `t` changes with it, so the hints follow the toggle.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [data, t]);

  const saveDetails = async () => {
    if (!productCode || !draft || !dirty) return;
    // A plain string is an English key, translated when shown.
    if (draft.items.length === 0) return setSaveError('Choose at least one component');
    if (draft.sizes.length === 0) return setSaveError('Choose at least one size');
    if (draft.hasKali) {
      const e = checkKaliPerTop(draft.kaliPerTop);
      if (e) {
        setKaliError(e);
        document.getElementById('edit-kali-per-top')?.focus();
        return;
      }
    }
    setSaving(true);
    setSaveError(null);
    try {
      const r = await api.updateProduct(productCode, changes);
      await reload();
      onDetailsChanged?.(productCode, {
        productName: draft.productName.trim() || null,
        items: productItems(r.product) ?? draft.items,
        sizes: r.product.sizes ?? draft.sizes,
      });
      toast(() => tNow('Changes saved'));
    } catch (err) {
      setSaveError(err);
    } finally {
      setSaving(false);
    }
  };

  /* delete (Admin) */
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [deleting, setDeleting] = useState(false);
  useEffect(() => {
    setConfirmDelete(false);
    setSaveError(null);
  }, [productCode, open]);
  const deleteProduct = async () => {
    if (!productCode) return;
    setDeleting(true);
    try {
      await api.deleteProduct(productCode);
      setConfirmDelete(false);
      onDeleted?.(productCode);
    } catch (err) {
      toast(() => errorMessage(err));
    } finally {
      setDeleting(false);
    }
  };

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

  const stagesWithRows = STAGES.filter((s) => s.code !== 'CUTTING').map((s) => ({ ...s, rows: data?.stages.filter((r) => r.stage === s.code) ?? [] }));
  const cutParts = (data?.cuttingParts ?? []).filter((p) => p.required || p.cut + p.rejected > 0);
  const cutSets = data?.stages.filter((r) => r.stage === 'CUTTING' && r.processed + r.transferred > 0) ?? [];

  return (
    <Drawer
      open={open}
      onClose={onClose}
      title={productCode ?? t('Product')}
      description={
        data && !loading
          ? [data.product.productName, t('Received {date}', { date: formatShortDate(data.product.receivedAt.slice(0, 10)) })].filter(Boolean).join(' · ')
          : undefined
      }
      footer={
        confirmDelete && productCode ? (
          <div role="alertdialog" aria-labelledby="delete-confirm-text" className="flex w-full flex-wrap items-center gap-3">
            <p id="delete-confirm-text" className="mr-auto text-label text-ink">
              {t('Delete {code}? It leaves every department. You can undo this.', { code: productCode })}
            </p>
            <Button onClick={() => setConfirmDelete(false)} disabled={deleting} autoFocus>
              {t('Cancel')}
            </Button>
            <Button variant="danger" loading={deleting} onClick={() => void deleteProduct()}>
              {t('Delete')}
            </Button>
          </div>
        ) : (
          <>
            {canDelete && data && !loading && (
              <Button variant="ghost" className="mr-auto !text-danger" disabled={saving} onClick={() => setConfirmDelete(true)}>
                <Trash2 aria-hidden size={16} strokeWidth={1.8} />
                {t('Delete product')}
              </Button>
            )}
            {canEdit && draft ? (
              <>
                {dirty && (
                  <Button
                    disabled={saving}
                    onClick={() => {
                      setDraft(saved);
                      setSaveError(null);
                    }}
                  >
                    {t('Undo changes')}
                  </Button>
                )}
                {/* Disabled until something changes; the × in the header closes the drawer. */}
                <Button variant="primary" loading={saving} disabled={!dirty} onClick={() => void saveDetails()}>
                  {t('Save changes')}
                </Button>
              </>
            ) : (
              <Button onClick={onClose}>{t('Close')}</Button>
            )}
          </>
        )
      }
    >
      {!productCode || loading ? (
        <Loader className="h-40 rounded-md bg-surface-100" />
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
                  {uploading && <Loader variant="inline" />}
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

          {canEdit && draft && (
            <Field id="edit-name" label={t('Product name')} optional>
              <Input
                id="edit-name"
                value={draft.productName}
                autoComplete="off"
                placeholder={t('e.g. Floral Anarkali Set')}
                maxLength={MAX_NAME}
                disabled={saving}
                onChange={(e) => {
                  setDraft({ ...draft, productName: e.target.value });
                  setSaveError(null);
                }}
              />
            </Field>
          )}

          <section aria-labelledby="made-of-title">
            <h3 id="made-of-title" className="text-heading text-ink">
              {t('Components and sizes')}
            </h3>
            {canEdit && draft ? (
              <div className="mt-3 flex flex-col gap-5">
                <ComponentsField
                  idPrefix="edit"
                  value={draft}
                  categories={categories}
                  categoriesError={categoriesError}
                  disabled={saving}
                  lockedItems={locks.items}
                  lockedLining={locks.lining}
                  lockedKali={locks.lining.Top}
                  kaliError={kaliError ? t(kaliError) : undefined}
                  onChange={(next) => {
                    setDraft({ ...draft, ...next });
                    setSaveError(null);
                    setKaliError(null);
                  }}
                />
                <SizesField
                  idPrefix="edit"
                  options={sizeOptions}
                  loadError={sizesData.error}
                  onRetry={() => void sizesData.reload()}
                  onAddSize={isAdmin ? addSize : undefined}
                  value={draft.sizes}
                  disabled={saving}
                  lockedSizes={locks.sizes}
                  onChange={(sizes) => {
                    setDraft({ ...draft, sizes });
                    setSaveError(null);
                  }}
                />
                {saveError !== null && (
                  <p id="save-error" role="alert" className="rounded-md bg-danger-50 px-3 py-2 text-label text-danger">
                    {typeof saveError === 'string' ? t(saveError) : errorMessage(saveError)}
                  </p>
                )}
              </div>
            ) : (
              <dl className="mt-2 grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 text-body">
                <dt className="text-ink-muted">{t('Components')}</dt>
                <dd className="text-ink">
                  {(draft?.items ?? [])
                    .map((i) =>
                      (i === 'Top' && draft?.hasTopLining) || (i === 'Bottom' && draft?.hasBottomLining)
                        ? t('{item} (with lining)', { item: t(i) })
                        : t(i),
                    )
                    .join(' · ') || '–'}
                </dd>
                <dt className="text-ink-muted">{t('Sizes')}</dt>
                <dd className="text-ink">{draft?.sizes.join(', ') || '–'}</dd>
              </dl>
            )}
          </section>

          <section aria-labelledby="bundles-title">
            <h3 id="bundles-title" className="text-heading text-ink">
              {t('Raw material')}
            </h3>
            {categories &&
              data.rawMaterials.map((b) =>
                bundleUnit(b) !== 'METERS' || !hasWidth(b.item) ? null : canEdit && productCode ? (
                  <div key={`width-${b.item}`} className="mt-3 rounded-md border border-border p-3">
                    <p className="mb-2 text-heading text-ink">{t(b.item)}</p>
                    <SavedWidth productCode={productCode} item={b.item} value={b.fabricWidth ?? null} idPrefix="details" onSaved={() => void reload()} />
                  </div>
                ) : null,
              )}
            {data.rawMaterials.length === 0 ? (
              <p className="mt-1 text-body text-ink-muted">{t('No raw material received yet.')}</p>
            ) : (
              <Table label={t('Raw material')} className="mt-2 rounded-md border border-border">
                <THead>
                  <tr>
                    <TH>{t('Bundle')}</TH>
                    <TH className="text-right">{t('Received')}</TH>
                    <TH className="text-right">{t('Sent to Cutting')}</TH>
                    <TH className="text-right">{t('In store')}</TH>
                  </tr>
                </THead>
                <TBody>
                  {data.rawMaterials.map((b) => {
                    const unit = bundleUnit(b);
                    const rejected = bundleRejected(b);
                    return (
                      <TR key={b.item}>
                        <TD>
                          <p className="flex flex-wrap items-center gap-2 text-label">
                            {t(b.item)}
                            {b.cuttingFinishedAt && <Badge tone="ok">{t('Cutting finished')}</Badge>}
                          </p>
                          {Number(b.movedToStock ?? 0) + Number(b.stockFromCutting ?? 0) > 0 && (
                            <p className="text-caption font-normal text-ink-muted">
                              {t('{q} put in stock', { q: formatQuantity(Number(b.movedToStock ?? 0) + Number(b.stockFromCutting ?? 0), unit) })}
                            </p>
                          )}
                          {rejected > 0 && (
                            <p className="text-caption font-normal text-danger">
                              {t('{q} rejected', { q: formatQuantity(rejected, unit) })} · {b.rejectionReason}
                            </p>
                          )}
                        </TD>
                        <TD className="tabular whitespace-nowrap text-right">{formatQuantity(bundleReceived(b), unit)}</TD>
                        <TD className="tabular whitespace-nowrap text-right">{formatQuantity(bundleSent(b), unit)}</TD>
                        <TD className="tabular whitespace-nowrap text-right text-label">{formatQuantity(bundleAvailable(b), unit)}</TD>
                      </TR>
                    );
                  })}
                </TBody>
              </Table>
            )}
          </section>

          {stock.data && (
            <GiftList
              title={t('Received from stock')}
              id="received-stock"
              gifts={stock.data.received}
              direction="from"
              limit={5}
              onCancelled={() => {
                void stock.reload();
                void reload();
              }}
            />
          )}

          {/* Who recorded what and when, with corrections: Admin only. */}
          {isAdmin && productCode && (
            <RawMaterialDeliveries
              productCode={productCode}
              bundles={data.rawMaterials}
              headingId="details-deliveries-title"
              canEdit={canEdit}
              onChanged={() => void reload()}
            />
          )}

          {isAdmin && productCode && <CuttingTransfers productCode={productCode} headingId="details-transfers-title" canEdit={canEdit} onChanged={() => void reload()} />}

          {/* The other departments' numbers: Admin only. */}
          {isAdmin && (
          <section aria-labelledby="stage-CUTTING">
            <h3 id="stage-CUTTING" className="flex items-center gap-2 text-heading text-ink">
              {t('Cutting')}
              {cutParts.every((p) => p.cut + p.rejected === 0) && <Badge tone="muted">{t('Not started')}</Badge>}
            </h3>
            {cutParts.some((p) => p.cut + p.rejected > 0) && (
              <Table label={t('Parts cut')} className="mt-2 rounded-md border border-border">
                <THead>
                  <tr>
                    <TH>{t('Part')}</TH>
                    <TH className="text-right">{t('Cut')}</TH>
                    <TH className="text-right">{t('Rej.')}</TH>
                  </tr>
                </THead>
                <TBody>
                  {cutParts
                    .sort((a, b) => PARTS.findIndex((x) => x.part === a.part) - PARTS.findIndex((x) => x.part === b.part))
                    .map((p) => (
                      <TR key={p.part}>
                        <TD className="whitespace-nowrap text-label">
                          {p.isKali ? t('Kali (sets)') : t(p.part)}
                          {p.isKali && Number(data.product.kaliPerTop) > 0 && (
                            <span className="block text-caption text-ink-muted">{t('{n} pieces', { n: formatNumber(p.cut * Number(data.product.kaliPerTop)) })}</span>
                          )}
                        </TD>
                        <TD className="tabular text-right">{formatNumber(p.cut)}</TD>
                        <TD className={`tabular text-right ${p.rejected > 0 ? 'text-danger' : ''}`}>{formatNumber(p.rejected)}</TD>
                      </TR>
                    ))}
                </TBody>
              </Table>
            )}
            {cutSets.length > 0 && (
              <p className="mt-2 text-caption text-ink-muted">
                {cutSets
                  .map((r) => t('{item}: {n} complete, {sent} sent', { item: `${t(r.item)} ${r.size ?? ''}`.trim(), n: formatNumber(r.processed), sent: formatNumber(r.transferred) }))
                  .join(' · ')}
              </p>
            )}
          </section>
          )}

          {isAdmin && stagesWithRows.map((stage) => (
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
                      <TH className="text-right">{t('In')}</TH>
                      <TH className="text-right">{stage.code === 'FINISHING' ? t('Packed') : t('Done')}</TH>
                      <TH className="text-right">{t('Rej.')}</TH>
                      <TH className="text-right">{stage.code === 'FINISHING' ? t('Left') : t('Sent')}</TH>
                    </tr>
                  </THead>
                  <TBody>
                    {stage.rows.map((r) => (
                      <TR key={`${r.item}-${r.size ?? 'none'}`}>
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
