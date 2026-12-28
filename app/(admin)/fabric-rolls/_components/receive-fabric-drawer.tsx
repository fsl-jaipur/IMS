'use client';

import { Lock } from 'lucide-react';
import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Drawer } from '@/components/ui/drawer';
import { Field, Input, Select, describedBy } from '@/components/ui/field';
import { useApiData } from '@/hooks/use-api-data';
import { api, errorMessage } from '@/lib/api';
import { cn } from '@/lib/cn';
import { FABRICS, LINING_OF } from '@/lib/constants';
import {
  bundleAvailable,
  bundleReceived,
  bundleUnit,
  emptyReceiveForm,
  fabricKey,
  receiveFieldOrder,
  validateReceive,
  type BundleInput,
  type FabricRow,
  type ReceiveFormErrors,
  type ReceiveFormValues,
} from '@/lib/fabric';
import { formatQuantity } from '@/lib/format';
import { hasCategory } from '@/lib/garment';
import { useT } from '@/lib/i18n';
import type { Bundle, Fabric, Unit } from '@/lib/types';
import { Loader } from '@/components/ui/loader';
import { SavedWidth, WidthPicker } from './fabric-width';

interface ReceiveFabricDrawerProps {
  open: boolean;
  /** Product chosen when the drawer opens (from a row's Receive button), or '' to pick one. */
  initialCode: string;
  rows: FabricRow[];
  onClose: () => void;
  onSaved: (productCode: string, itemCount: number) => void;
}

export const newRequestKey = () =>
  typeof crypto !== 'undefined' && 'randomUUID' in crypto
    ? crypto.randomUUID()
    : `rm-${Date.now()}-${Math.random().toString(36).slice(2)}`;

const UNITS: { unit: Unit; label: string }[] = [
  { unit: 'METERS', label: 'Meters' },
  { unit: 'PIECES', label: 'Pieces' },
];

/** Meters / Pieces as two radio buttons. Locked once the bundle has had a delivery. */
const UnitPicker = ({ item, value, locked, onChange }: { item: Fabric; value: Unit; locked: boolean; onChange: (u: Unit) => void }) => {
  const t = useT();
  const name = `receive-${fabricKey(item)}-unit`;
  return (
    <fieldset>
      <legend className="mb-1.5 text-label text-ink">{t('Counted in')}</legend>
      <div className="inline-flex rounded-md border border-border-strong p-0.5">
        {UNITS.map((u) => {
          const checked = value === u.unit;
          return (
            <label
              key={u.unit}
              className={cn(
                'relative inline-flex h-8 items-center gap-1.5 rounded-sm px-3 text-label',
                checked ? 'bg-brand text-white' : 'text-ink',
                locked ? (checked ? 'cursor-default' : 'cursor-not-allowed text-ink-muted') : 'cursor-pointer hover:bg-surface-100',
                checked && !locked && 'hover:bg-brand',
              )}
            >
              <input
                type="radio"
                name={name}
                id={`${name}-${u.unit}`}
                className="sr-only"
                checked={checked}
                disabled={locked && !checked}
                onChange={() => onChange(u.unit)}
              />
              {locked && checked && <Lock aria-hidden size={12} strokeWidth={2} />}
              {t(u.label)}
            </label>
          );
        })}
      </div>
      {locked && <p className="mt-1 text-caption font-normal text-ink-muted">{t('Set by the first delivery of this bundle.')}</p>}
    </fieldset>
  );
};

/** Receive a delivery of raw material for one product: one bundle per component, in pieces or meters. */
export const ReceiveFabricDrawer = ({ open, initialCode, rows, onClose, onSaved }: ReceiveFabricDrawerProps) => {
  const t = useT();
  const [values, setValues] = useState<ReceiveFormValues>(() => emptyReceiveForm(initialCode));
  const [errors, setErrors] = useState<ReceiveFormErrors>({});
  const [formError, setFormError] = useState<unknown>(null);
  const [submitted, setSubmitted] = useState(false);
  const [saving, setSaving] = useState(false);
  // One key per delivery: a retried save after a lost response is not counted twice.
  const requestKey = useRef(newRequestKey());

  // The chosen product's components and existing bundles (their unit is fixed by the first delivery).
  const code = values.productCode;
  const product = useApiData(() => (code ? api.rawMaterial(code) : Promise.resolve(null)), [code]);
  // The width only matters for the estimate, so it is asked once the backend has garment categories.
  const widths = useApiData(() => (open ? api.garmentCategories() : Promise.resolve(null)), [open]).data !== null;
  const existing = useMemo(() => {
    const map: Partial<Record<Fabric, Bundle>> = {};
    for (const b of product.data?.rawMaterials ?? []) map[b.item] = b;
    return map;
  }, [product.data]);
  // Its components, plus Top Lining / Bottom Lining when that component has lining.
  const items = useMemo(() => product.data?.fabrics ?? [], [product.data]);

  // Put each bundle's saved unit into the form once the product has loaded.
  useEffect(() => {
    if (!product.data) return;
    setValues((v) => {
      const bundles = { ...v.bundles };
      for (const i of FABRICS) if (existing[i]) bundles[i] = { ...bundles[i], unit: bundleUnit(existing[i]!) };
      return { ...v, bundles };
    });
  }, [product.data, existing]);

  const err = (key?: string) => (key ? t(key) : undefined);

  const change = (next: ReceiveFormValues) => {
    setValues(next);
    setFormError(null);
    requestKey.current = newRequestKey();
    if (submitted) setErrors(validateReceive(next, items).errors ?? {});
  };

  const setBundle = <K extends keyof BundleInput>(item: Fabric, key: K, value: BundleInput[K]) =>
    change({ ...values, bundles: { ...values.bundles, [item]: { ...values.bundles[item], [key]: value } } });

  // A number typed in meters means nothing in pieces (and back): switching the unit empties the quantity.
  const setUnit = (item: Fabric, unit: Unit) => {
    if (values.bundles[item].unit === unit) return;
    change({ ...values, bundles: { ...values.bundles, [item]: { ...values.bundles[item], unit, quantity: '', width: '' } } });
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (saving || (code && !product.data)) return;
    setSubmitted(true);
    const result = validateReceive(values, items);
    if (result.errors) {
      setErrors(result.errors);
      const first = receiveFieldOrder(result.errors, items);
      if (first) document.getElementById(first)?.focus();
      return;
    }
    setErrors({});
    setSaving(true);
    try {
      await api.receiveRawMaterials(result.data.productCode, result.data.bundles, requestKey.current);
      onSaved(result.data.productCode, result.data.bundles.length);
    } catch (e) {
      setFormError(e);
      setSaving(false);
    }
  };

  const sortedRows = useMemo(() => [...rows].sort((a, b) => a.productCode.localeCompare(b.productCode)), [rows]);

  return (
    <Drawer
      open={open}
      onClose={saving ? () => undefined : onClose}
      title={t('Receive raw material')}
      description={t('Enter what arrived for each fabric, in pieces or meters. Leave a fabric empty if it did not come.')}
      footer={
        <>
          <Button onClick={onClose} disabled={saving}>
            {t('Cancel')}
          </Button>
          <Button variant="primary" type="submit" form="receive-form" loading={saving} disabled={Boolean(code) && !product.data}>
            {saving ? t('Saving…') : t('Save delivery')}
          </Button>
        </>
      }
    >
      <form id="receive-form" noValidate onSubmit={handleSubmit} className="flex flex-col gap-5">
        <Field id="receive-product" label={t('Product')} required error={err(errors.productCode)}>
          <Select
            id="receive-product"
            value={values.productCode}
            invalid={Boolean(errors.productCode)}
            aria-required="true"
            aria-describedby={describedBy('receive-product', undefined, errors.productCode)}
            onChange={(e) => {
              setSubmitted(false);
              setErrors({});
              change({ ...emptyReceiveForm(e.target.value) });
            }}
          >
            <option value="">{t('Choose a product')}</option>
            {sortedRows.map((r) => (
              <option key={r.productCode} value={r.productCode}>
                {r.productCode}
              </option>
            ))}
          </Select>
        </Field>

        {code && product.loading ? (
          <Loader className="h-40 rounded-md bg-surface-100" />
        ) : code && product.error ? (
          <p role="alert" className="rounded-md bg-danger-50 px-3 py-2 text-label text-danger">
            {product.error}
          </p>
        ) : (
          code && (
            <>
              {errors.form && (
                <p role="alert" className="rounded-md bg-danger-50 px-3 py-2 text-label text-danger">
                  {t(errors.form)}
                </p>
              )}

              {items.map((item) => {
                const b = values.bundles[item];
                const e = errors.bundles?.[item] ?? {};
                const had = existing[item];
                const unit = b.unit;
                const id = (k: 'quantity' | 'bundleNumber') => `receive-${fabricKey(item)}-${k}`;
                return (
                  <fieldset key={item} className="rounded-lg border border-border p-4">
                    <legend className="flex items-center gap-2 px-1 text-heading text-ink">
                      {t(item)}
                      {had ? (
                        <Badge tone="fabric">{t('{q} received so far', { q: formatQuantity(bundleReceived(had), bundleUnit(had)) })}</Badge>
                      ) : (
                        <Badge tone="muted">{t('Not received')}</Badge>
                      )}
                    </legend>
                    {LINING_OF[item] && (
                      <p className="mb-3 text-caption text-ink-muted">
                        {t('Lining fabric for the {item}. It is cut with the {item} set.', { item: t(LINING_OF[item]!) })}
                      </p>
                    )}
                    {had && (
                      <p className="mb-3 text-caption text-ink-muted">
                        {t('This delivery is added to it. {q} available for Cutting now.', {
                          q: formatQuantity(bundleAvailable(had), bundleUnit(had)),
                        })}
                      </p>
                    )}
                    <div className="flex flex-col gap-4">
                      <UnitPicker item={item} value={unit} locked={Boolean(had)} onChange={(u) => setUnit(item, u)} />
                      {widths && unit === 'METERS' && hasCategory(item) &&
                        (had ? (
                          <SavedWidth productCode={code} item={item} value={had.fabricWidth ?? null} idPrefix="receive" onSaved={() => void product.reload()} />
                        ) : (
                          <WidthPicker name={`receive-${fabricKey(item)}-width`} value={b.width ?? ''} onChange={(w) => setBundle(item, 'width', w)} />
                        ))}
                      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                        <Field
                          id={id('quantity')}
                          label={unit === 'PIECES' ? t('Pieces received') : t('Meters received')}
                          error={err(e.quantity)}
                        >
                          <Input
                            id={id('quantity')}
                            inputMode={unit === 'PIECES' ? 'numeric' : 'decimal'}
                            autoComplete="off"
                            placeholder="0"
                            value={b.quantity}
                            invalid={Boolean(e.quantity)}
                            aria-describedby={describedBy(id('quantity'), undefined, e.quantity)}
                            onChange={(ev) => setBundle(item, 'quantity', ev.target.value.replace(',', '.'))}
                          />
                        </Field>
                        <Field id={id('bundleNumber')} label={t('Bundle number')} optional error={err(e.bundleNumber)}>
                          <Input
                            id={id('bundleNumber')}
                            autoComplete="off"
                            maxLength={50}
                            placeholder={had?.bundleNumber ?? t('e.g. B-101')}
                            value={b.bundleNumber}
                            invalid={Boolean(e.bundleNumber)}
                            aria-describedby={describedBy(id('bundleNumber'), undefined, e.bundleNumber)}
                            onChange={(ev) => setBundle(item, 'bundleNumber', ev.target.value)}
                          />
                        </Field>
                      </div>
                    </div>
                  </fieldset>
                );
              })}
            </>
          )
        )}

        {formError !== null && (
          <p role="alert" className="rounded-md bg-danger-50 px-3 py-2 text-label text-danger">
            {errorMessage(formError)}
          </p>
        )}
      </form>
    </Drawer>
  );
};
