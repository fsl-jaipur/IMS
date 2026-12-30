'use client';

import { useRef, useState, type FormEvent } from 'react';
import { Field, Input, Select, describedBy } from '@/components/ui/field';
import { Segmented } from '@/components/ui/segmented';
import { api, errorMessage } from '@/lib/api';
import { FABRICS } from '@/lib/constants';
import { formatQuantity, toIsoDate } from '@/lib/format';
import { t as tNow, useT } from '@/lib/i18n';
import { takesWidth, validatePurchase, type PurchaseErrors, type PurchaseForm as Values } from '@/lib/stock';
import { toast } from '@/lib/toast-store';
import type { Fabric } from '@/lib/types';
import { WidthPicker } from '../../fabric-rolls/_components/fabric-width';
import { newRequestKey, tm } from '../../production-orders/_components/msg';

interface PurchaseFormProps {
  /** For the submit button in the drawer's footer. */
  formId: string;
  saving: boolean;
  onSaving: (saving: boolean) => void;
  onSaved: () => void;
}

const FIELDS = ['item', 'quantity', 'date'] as const;

/** Fabric bought for the stock, without a product yet. */
export const PurchaseForm = ({ formId, saving, onSaving, onSaved }: PurchaseFormProps) => {
  const t = useT();
  const today = toIsoDate(new Date());
  const [values, setValues] = useState<Values>({ item: '', unit: 'METERS', quantity: '', date: today, width: '', note: '' });
  const [errors, setErrors] = useState<PurchaseErrors>({});
  const [formError, setFormError] = useState<unknown>(null);
  const [submitted, setSubmitted] = useState(false);
  const requestKey = useRef(newRequestKey());

  const update = (change: Partial<Values>) => {
    const next = { ...values, ...change };
    setValues(next);
    setFormError(null);
    requestKey.current = newRequestKey();
    if (submitted) setErrors(validatePurchase(next, today).errors ?? {});
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (saving) return;
    setSubmitted(true);
    const r = validatePurchase(values, today);
    if (r.errors) {
      setErrors(r.errors);
      const first = FIELDS.find((k) => r.errors[k]);
      if (first) document.getElementById(`purchase-${first}`)?.focus();
      return;
    }
    onSaving(true);
    try {
      await api.addPurchase(r.body, requestKey.current);
      const { quantity, unit, materialType } = r.body;
      toast(() => tNow('{amount} {item} put in stock', { amount: formatQuantity(quantity, unit), item: tNow(materialType) }));
      onSaved();
    } catch (e) {
      setFormError(e);
    } finally {
      onSaving(false);
    }
  };

  const e = { item: tm(t, errors.item), quantity: tm(t, errors.quantity), date: tm(t, errors.date) };
  const pieces = values.unit === 'PIECES';
  return (
    <form id={formId} noValidate onSubmit={handleSubmit} className="flex flex-col gap-5">
      <Field id="purchase-item" label={t('Fabric')} required error={e.item}>
        <Select
          id="purchase-item"
          value={values.item}
          invalid={Boolean(e.item)}
          aria-required="true"
          aria-describedby={describedBy('purchase-item', undefined, e.item)}
          onChange={(ev) => update({ item: ev.target.value as Fabric | '' })}
        >
          <option value="">{t('Choose the fabric')}</option>
          {FABRICS.map((f) => (
            <option key={f} value={f}>
              {t(f)}
            </option>
          ))}
        </Select>
      </Field>
      <Segmented
        name="purchase-unit"
        legend={t('Counted in')}
        options={[
          { value: 'METERS', label: t('Meters') },
          { value: 'PIECES', label: t('Pieces') },
        ]}
        value={values.unit}
        onChange={(unit) => update({ unit })}
      />
      <Field id="purchase-quantity" label={pieces ? t('Pieces purchased') : t('Meters purchased')} required error={e.quantity}>
        <Input
          id="purchase-quantity"
          inputMode={pieces ? 'numeric' : 'decimal'}
          autoComplete="off"
          placeholder="0"
          className="tabular !w-40"
          value={values.quantity}
          invalid={Boolean(e.quantity)}
          aria-required="true"
          aria-describedby={describedBy('purchase-quantity', undefined, e.quantity)}
          onChange={(ev) => update({ quantity: ev.target.value.replace(',', '.') })}
        />
      </Field>
      {takesWidth(values) && <WidthPicker name="purchase-width" value={values.width} onChange={(width) => update({ width })} />}
      <Field id="purchase-date" label={t('Date')} required error={e.date}>
        <Input
          id="purchase-date"
          type="date"
          className="!w-40"
          max={today}
          value={values.date}
          invalid={Boolean(e.date)}
          aria-required="true"
          aria-describedby={describedBy('purchase-date', undefined, e.date)}
          onChange={(ev) => update({ date: ev.target.value })}
        />
      </Field>
      <Field id="purchase-note" label={t('Note')} optional>
        <Input id="purchase-note" autoComplete="off" maxLength={500} placeholder={t('e.g. the shop or bill number')} value={values.note} onChange={(ev) => update({ note: ev.target.value })} />
      </Field>
      {formError !== null && (
        <p role="alert" className="rounded-md bg-danger-50 px-3 py-2 text-label text-danger">
          {errorMessage(formError)}
        </p>
      )}
    </form>
  );
};
