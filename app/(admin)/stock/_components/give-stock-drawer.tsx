'use client';

import { useMemo, useRef, useState, type FormEvent } from 'react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Drawer } from '@/components/ui/drawer';
import { Field, Input, Select, describedBy } from '@/components/ui/field';
import { Loader } from '@/components/ui/loader';
import { useApiData } from '@/hooks/use-api-data';
import { api, errorMessage } from '@/lib/api';
import { cn } from '@/lib/cn';
import type { Msg } from '@/lib/cutting';
import { fabricKey } from '@/lib/fabric';
import { formatQuantity } from '@/lib/format';
import { WIDTH_LABEL } from '@/lib/garment';
import { useT } from '@/lib/i18n';
import { productFabrics } from '@/lib/products';
import { checkStockQuantity, stockCode, type StockEntry } from '@/lib/stock';
import type { Fabric } from '@/lib/types';
import { newRequestKey, tm } from '../../production-orders/_components/msg';
import { GiftList } from './gift-list';

interface GiveStockDrawerProps {
  open: boolean;
  /** The row the form was opened from. Leftover: any stock of its product can be given. Purchased: only this entry. */
  entry: StockEntry;
  onClose: () => void;
  /** An earlier gift was taken back; the form stays open. */
  onChanged: () => void;
  /** `amount` is a function, so the message follows the language switch. */
  onSaved: (amount: () => string, item: Fabric, target: string) => void;
}

/** What can be given, and what was given before. */
const loadStock = async ({ productCode, stockEntryId }: StockEntry) => {
  if (productCode) return api.productStock(productCode);
  const { entry, given } = await api.stockEntry(stockEntryId);
  return { materials: entry.available > 0 ? [entry] : [], given };
};

/** Give stock to a product, which gets it as a normal raw material delivery. */
export const GiveStockDrawer = ({ open, entry, onClose, onChanged, onSaved }: GiveStockDrawerProps) => {
  const t = useT();
  const { data, error, loading, reload } = useApiData(() => loadStock(entry), [entry.stockEntryId]);
  const products = useApiData(() => api.listProducts(), []);
  const [item, setItem] = useState<Fabric>(entry.item);
  const [target, setTarget] = useState('');
  const [quantity, setQuantity] = useState('');
  const [note, setNote] = useState('');
  const [errors, setErrors] = useState<{ target?: string; quantity?: Msg }>({});
  const [formError, setFormError] = useState<unknown>(null);
  const [saving, setSaving] = useState(false);
  const requestKey = useRef(newRequestKey());

  const materials = data?.materials ?? [];
  const chosen = materials.find((m) => m.item === item);
  /** Only products that take this fabric: the backend refuses the others. */
  const targets = useMemo(
    () => (products.data?.products ?? []).filter((p) => p.productCode !== entry.productCode && productFabrics(p).includes(item)),
    [products.data, entry.productCode, item],
  );
  // A product chosen for another fabric may not take this one.
  const targetCode = targets.some((p) => p.productCode === target) ? target : '';

  const changed = () => {
    setErrors({});
    setFormError(null);
    requestKey.current = newRequestKey();
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (saving || !chosen) return;
    const q = checkStockQuantity(quantity, chosen.unit, chosen.available);
    if (!targetCode || q.error) {
      setErrors({ ...(targetCode ? {} : { target: 'Choose a product' }), ...(q.error ? { quantity: q.error } : {}) });
      document.getElementById(targetCode ? 'give-quantity' : 'give-target')?.focus();
      return;
    }
    setSaving(true);
    try {
      const body = { targetProductCode: targetCode, quantity: q.value, ...(note.trim() ? { note: note.trim() } : {}) };
      if (entry.productCode) await api.giveStock(entry.productCode, { ...body, materialType: item }, requestKey.current);
      else await api.giveStockEntry(entry.stockEntryId, body, requestKey.current);
      onSaved(() => formatQuantity(q.value, chosen.unit), item, targetCode);
    } catch (e) {
      setFormError(e);
      setSaving(false);
      // Someone else may have given it away in the meantime.
      void reload();
    }
  };

  const quantityError = tm(t, errors.quantity);
  const loadError = error ?? products.error;
  return (
    <Drawer
      open={open}
      onClose={saving ? () => undefined : onClose}
      title={t('Give stock of {code}', { code: stockCode(entry) })}
      description={t('The product gets it as a raw material delivery and sends it to Cutting as usual.')}
      footer={
        <>
          <Button onClick={onClose} disabled={saving}>
            {t('Cancel')}
          </Button>
          <Button variant="primary" type="submit" form="give-form" loading={saving} disabled={!chosen || !products.data}>
            {saving ? t('Saving…') : t('Give')}
          </Button>
        </>
      }
    >
      {loading || (products.loading && !products.data) ? (
        <Loader className="h-40 rounded-md bg-surface-100" />
      ) : loadError || !data ? (
        <p role="alert" className="rounded-md bg-danger-50 px-3 py-2 text-label text-danger">
          {loadError ?? t('Product not found.')}
        </p>
      ) : (
        <div className="flex flex-col gap-6">
          <form id="give-form" noValidate onSubmit={handleSubmit} className="flex flex-col gap-5">
            {materials.length === 0 ? (
              <p className="rounded-md bg-surface-100 px-3 py-2 text-label text-ink-muted">{t('Nothing of it is in stock any more.')}</p>
            ) : (
              <fieldset>
                <legend className="mb-1.5 text-label text-ink">{t('Fabric')}</legend>
                <div className="flex flex-wrap gap-2">
                  {materials.map((m) => (
                    <label
                      key={m.item}
                      className={cn(
                        'relative inline-flex min-h-9 items-center gap-2 rounded-md border px-3 py-1.5 text-label focus-within:ring-2 focus-within:ring-brand',
                        materials.length > 1 && 'cursor-pointer',
                        item === m.item ? 'border-brand bg-surface-50 text-ink' : 'border-border-strong text-ink hover:bg-surface-100',
                      )}
                    >
                      <input
                        type="radio"
                        name="give-item"
                        id={`give-item-${fabricKey(m.item)}`}
                        className={materials.length > 1 ? 'accent-brand' : 'sr-only'}
                        checked={item === m.item}
                        onChange={() => {
                          setItem(m.item);
                          setQuantity('');
                          changed();
                        }}
                      />
                      {t(m.item)}
                      <span className="tabular font-normal text-ink-muted">{formatQuantity(m.available, m.unit)}</span>
                      {m.width && <Badge tone="muted">{t(WIDTH_LABEL[m.width])}</Badge>}
                    </label>
                  ))}
                </div>
              </fieldset>
            )}

            {chosen && (
              <>
                <Field
                  id="give-target"
                  label={t('Give to')}
                  required
                  help={targets.length === 0 ? t('No product takes {item} fabric.', { item: t(item) }) : t('Only products that take {item} fabric are listed.', { item: t(item) })}
                  error={errors.target && t(errors.target)}
                >
                  <Select
                    id="give-target"
                    value={targetCode}
                    disabled={targets.length === 0}
                    invalid={Boolean(errors.target)}
                    aria-required="true"
                    aria-describedby={describedBy('give-target', true, errors.target)}
                    onChange={(e) => {
                      setTarget(e.target.value);
                      changed();
                    }}
                  >
                    <option value="">{t('Choose a product')}</option>
                    {targets.map((p) => (
                      <option key={p.productCode} value={p.productCode}>
                        {p.productName ? `${p.productCode} · ${p.productName}` : p.productCode}
                      </option>
                    ))}
                  </Select>
                </Field>
                <Field
                  id="give-quantity"
                  label={chosen.unit === 'PIECES' ? t('Pieces to give') : t('Meters to give')}
                  required
                  help={t('{q} available', { q: formatQuantity(chosen.available, chosen.unit) })}
                  error={quantityError}
                >
                  <div className="flex items-center gap-2">
                    <Input
                      id="give-quantity"
                      inputMode={chosen.unit === 'PIECES' ? 'numeric' : 'decimal'}
                      autoComplete="off"
                      placeholder="0"
                      className="tabular w-40"
                      value={quantity}
                      invalid={Boolean(quantityError)}
                      aria-required="true"
                      aria-describedby={describedBy('give-quantity', true, quantityError)}
                      onChange={(e) => {
                        setQuantity(e.target.value.replace(',', '.'));
                        changed();
                      }}
                    />
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={() => {
                        setQuantity(String(chosen.available));
                        changed();
                      }}
                    >
                      {t('All of it')}
                    </Button>
                  </div>
                </Field>
                <Field id="give-note" label={t('Note')} optional>
                  <Input
                    id="give-note"
                    autoComplete="off"
                    maxLength={500}
                    value={note}
                    onChange={(e) => {
                      setNote(e.target.value);
                      changed();
                    }}
                  />
                </Field>
                <p className="text-caption font-normal text-ink-muted">
                  {t('You can take it back only until the product sends it to Cutting.')}
                </p>
              </>
            )}
            {formError !== null && (
              <p role="alert" className="rounded-md bg-danger-50 px-3 py-2 text-label text-danger">
                {errorMessage(formError)}
              </p>
            )}
          </form>

          <GiftList
            title={t('Given before')}
            id="given"
            gifts={data.given}
            direction="to"
            onCancelled={() => {
              void reload();
              onChanged();
            }}
          />
        </div>
      )}
    </Drawer>
  );
};
