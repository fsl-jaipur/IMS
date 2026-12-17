'use client';

import { useMemo, useRef, useState, type FormEvent } from 'react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Drawer } from '@/components/ui/drawer';
import { Field, Input, Select, describedBy } from '@/components/ui/field';
import { api, errorMessage } from '@/lib/api';
import { ITEMS } from '@/lib/constants';
import {
  emptyReceiveForm,
  receiveFieldOrder,
  usableMeters,
  validateReceive,
  type BundleInput,
  type FabricRow,
  type ReceiveFormErrors,
  type ReceiveFormValues,
} from '@/lib/fabric';
import { formatMeters } from '@/lib/format';
import { useT } from '@/lib/i18n';
import type { Item } from '@/lib/types';

interface ReceiveFabricDrawerProps {
  open: boolean;
  /** Product chosen when the drawer opens (from a row's Receive button), or '' to pick one. */
  initialCode: string;
  rows: FabricRow[];
  onClose: () => void;
  onSaved: (productCode: string, itemCount: number) => void;
}

const newRequestKey = () =>
  typeof crypto !== 'undefined' && 'randomUUID' in crypto
    ? crypto.randomUUID()
    : `rm-${Date.now()}-${Math.random().toString(36).slice(2)}`;

/** Receive a delivery of fabric for one product: up to three bundles (Top, Bottom, Dupatta). */
export const ReceiveFabricDrawer = ({ open, initialCode, rows, onClose, onSaved }: ReceiveFabricDrawerProps) => {
  const t = useT();
  const [values, setValues] = useState<ReceiveFormValues>(() => emptyReceiveForm(initialCode));
  const [errors, setErrors] = useState<ReceiveFormErrors>({});
  const [formError, setFormError] = useState<unknown>(null);
  const [submitted, setSubmitted] = useState(false);
  const [saving, setSaving] = useState(false);
  // One key per delivery: a retried save after a lost response is not counted twice.
  const requestKey = useRef(newRequestKey());

  const row = useMemo(() => rows.find((r) => r.productCode === values.productCode), [rows, values.productCode]);
  const err = (key?: string) => (key ? t(key) : undefined);

  const change = (next: ReceiveFormValues) => {
    setValues(next);
    setFormError(null);
    requestKey.current = newRequestKey();
    if (submitted) setErrors(validateReceive(next).errors ?? {});
  };

  const setBundle = (item: Item, key: keyof BundleInput, value: string) =>
    change({ ...values, bundles: { ...values.bundles, [item]: { ...values.bundles[item], [key]: value } } });

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (saving) return;
    setSubmitted(true);
    const result = validateReceive(values);
    if (result.errors) {
      setErrors(result.errors);
      const first = receiveFieldOrder(result.errors);
      if (first) document.getElementById(first)?.focus();
      return;
    }
    setErrors({});
    setSaving(true);
    try {
      const r = await api.receiveRawMaterials(result.data.productCode, result.data.bundles, requestKey.current);
      onSaved(r.productCode, result.data.bundles.length);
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
      title={t('Receive fabric')}
      description={t('Enter the meters in each bundle that arrived. Leave a bundle empty if it did not come.')}
      footer={
        <>
          <Button onClick={onClose} disabled={saving}>
            {t('Cancel')}
          </Button>
          <Button variant="primary" type="submit" form="receive-form" disabled={saving}>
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
            onChange={(e) => change({ ...values, productCode: e.target.value })}
          >
            <option value="">{t('Choose a product')}</option>
            {sortedRows.map((r) => (
              <option key={r.productCode} value={r.productCode}>
                {r.productCode}
              </option>
            ))}
          </Select>
        </Field>

        {errors.form && (
          <p role="alert" className="rounded-md bg-danger-50 px-3 py-2 text-label text-danger">
            {t(errors.form)}
          </p>
        )}

        {ITEMS.map((item) => {
          const b = values.bundles[item];
          const e = errors.bundles?.[item] ?? {};
          const existing = row?.bundles[item];
          const id = (k: keyof BundleInput) => `receive-${item}-${k}`;
          return (
            <fieldset key={item} className="rounded-lg border border-border p-4">
              <legend className="flex items-center gap-2 px-1 text-heading text-ink">
                {t(item)}
                {existing ? (
                  <Badge tone="fabric">{t('{m} received so far', { m: formatMeters(existing.receivedMeters) })}</Badge>
                ) : (
                  row && <Badge tone="muted">{t('Not received')}</Badge>
                )}
              </legend>
              {existing && (
                <p className="mb-3 text-caption text-ink-muted">
                  {t('This delivery is added to it. {left} left of {total} now.', {
                    left: formatMeters(existing.remainingMeters),
                    total: formatMeters(usableMeters(existing)),
                  })}
                </p>
              )}
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <Field id={id('meters')} label={t('Meters received')} error={err(e.meters)}>
                  <Input
                    id={id('meters')}
                    inputMode="decimal"
                    autoComplete="off"
                    placeholder="0"
                    value={b.meters}
                    invalid={Boolean(e.meters)}
                    aria-describedby={describedBy(id('meters'), undefined, e.meters)}
                    onChange={(ev) => setBundle(item, 'meters', ev.target.value.replace(',', '.'))}
                  />
                </Field>
                <div>
                  <Field id={id('bundleNumber')} label={t('Bundle number')} optional error={err(e.bundleNumber)}>
                    <Input
                      id={id('bundleNumber')}
                      autoComplete="off"
                      maxLength={50}
                      placeholder={existing?.bundleNumber ?? t('e.g. B-101')}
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

        {formError !== null && (
          <p role="alert" className="rounded-md bg-danger-50 px-3 py-2 text-label text-danger">
            {errorMessage(formError)}
          </p>
        )}
      </form>
    </Drawer>
  );
};
