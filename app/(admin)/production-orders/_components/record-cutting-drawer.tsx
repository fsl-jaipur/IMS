'use client';

import { Plus, Trash2 } from 'lucide-react';
import { useRef, useState, type FormEvent } from 'react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Drawer } from '@/components/ui/drawer';
import { Field, Input, Select, describedBy } from '@/components/ui/field';
import { IconButton } from '@/components/ui/icon-button';
import { api, errorMessage } from '@/lib/api';
import { ITEMS, SIZES } from '@/lib/constants';
import {
  cuttingFieldOrder,
  emptyCuttingForm,
  lineKey,
  validateCutting,
  type CuttingFormErrors,
  type CuttingFormValues,
  type RejectLine,
} from '@/lib/cutting';
import { formatMeters } from '@/lib/format';
import { useT } from '@/lib/i18n';
import type { Bundle, Item, Size } from '@/lib/types';
import { newRequestKey, tm } from './msg';

interface RecordCuttingDrawerProps {
  open: boolean;
  productCode: string;
  bundles: Partial<Record<Item, Bundle>>;
  onClose: () => void;
  onSaved: (pieces: { cut: number; rejected: number }) => void;
}

let nextRejectId = 1;
const newReject = (): RejectLine => ({
  id: nextRejectId++,
  item: '',
  size: '',
  qty: '',
  reason: '',
});

/** Record one cutting session: good pieces per item + size, fabric used, and rejected pieces with reasons. */
export const RecordCuttingDrawer = ({ open, productCode, bundles, onClose, onSaved }: RecordCuttingDrawerProps) => {
  const t = useT();
  const [values, setValues] = useState<CuttingFormValues>(emptyCuttingForm);
  const [errors, setErrors] = useState<CuttingFormErrors>({});
  const [formError, setFormError] = useState<unknown>(null);
  const [submitted, setSubmitted] = useState(false);
  const [saving, setSaving] = useState(false);
  const requestKey = useRef(newRequestKey());

  const change = (next: CuttingFormValues) => {
    setValues(next);
    setFormError(null);
    requestKey.current = newRequestKey();
    if (submitted) setErrors(validateCutting(next, bundles).errors ?? {});
  };
  const setCut = (item: Item, size: Size, v: string) =>
    change({
      ...values,
      cut: { ...values.cut, [lineKey(item, size)]: v.trim() },
    });
  const setMeters = (item: Item, v: string) =>
    change({
      ...values,
      meters: { ...values.meters, [item]: v.replace(',', '.').trim() },
    });
  const setReject = (id: number, patch: Partial<RejectLine>) =>
    change({
      ...values,
      rejects: values.rejects.map((r) => (r.id === id ? { ...r, ...patch } : r)),
    });

  const addReject = () => {
    const line = newReject();
    change({ ...values, rejects: [...values.rejects, line] });
    setTimeout(() => document.getElementById(`reject-${line.id}-item`)?.focus(), 0);
  };
  const removeReject = (id: number) => change({ ...values, rejects: values.rejects.filter((r) => r.id !== id) });

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (saving) return;
    setSubmitted(true);
    const result = validateCutting(values, bundles);
    if (result.errors) {
      setErrors(result.errors);
      const first = cuttingFieldOrder(result.errors, values);
      if (first) document.getElementById(first)?.focus();
      return;
    }
    setErrors({});
    setSaving(true);
    try {
      await api.recordCutting(productCode, result.entries, requestKey.current);
      onSaved({
        cut: result.entries.reduce((s, e) => s + e.cutQty, 0),
        rejected: result.entries.reduce((s, e) => s + e.rejectedQty, 0),
      });
    } catch (e) {
      setFormError(e);
      setSaving(false);
    }
  };

  return (
    <Drawer
      open={open}
      onClose={saving ? () => undefined : onClose}
      title={t('Record cutting · {code}', { code: productCode })}
      description={t('Enter the good pieces cut for each item and size. Leave a box empty if nothing was cut.')}
      footer={
        <>
          <Button onClick={onClose} disabled={saving}>
            {t('Cancel')}
          </Button>
          <Button variant="primary" type="submit" form="cutting-form" disabled={saving}>
            {saving ? t('Saving…') : t('Save cutting')}
          </Button>
        </>
      }
    >
      <form id="cutting-form" noValidate onSubmit={handleSubmit} className="flex flex-col gap-5">
        {errors.form && (
          <p role="alert" className="rounded-md bg-danger-50 px-3 py-2 text-label text-danger">
            {tm(t, errors.form)}
          </p>
        )}

        {ITEMS.map((item) => {
          const bundle = bundles[item];
          const itemError = tm(t, errors.items?.[item]);
          const metersError = tm(t, errors.meters?.[item]);
          return (
            <fieldset
              key={item}
              className="rounded-lg border border-border p-4"
              aria-describedby={itemError ? `item-${item}-error` : undefined}
            >
              <legend className="flex flex-wrap items-center gap-2 px-1 text-heading text-ink">
                {t(item)}
                {bundle ? (
                  <Badge tone="fabric">
                    {t('{m} fabric left', {
                      m: formatMeters(bundle.remainingMeters),
                    })}
                  </Badge>
                ) : (
                  <Badge tone="muted">{t('Fabric not received')}</Badge>
                )}
              </legend>
              {itemError && (
                <p id={`item-${item}-error`} role="alert" className="mb-2 text-caption text-danger">
                  {itemError}
                </p>
              )}
              {!bundle ? (
                <p className="text-caption text-ink-muted">
                  {t('This item cannot be cut until its fabric is received on the Raw material page.')}
                </p>
              ) : (
                <>
                  <p className="mb-1.5 text-label text-ink">{t('Good pieces cut')}</p>
                  <div className="grid grid-cols-4 gap-2">
                    {SIZES.map((size) => {
                      const key = lineKey(item, size);
                      const id = `cut-${item}-${size}`;
                      const err = tm(t, errors.cut?.[key]);
                      return (
                        <div key={size}>
                          <label htmlFor={id} className="mb-1 block text-caption text-ink-muted">
                            {size}
                          </label>
                          <Input
                            id={id}
                            inputMode="numeric"
                            autoComplete="off"
                            placeholder="0"
                            value={values.cut[key]}
                            invalid={Boolean(err)}
                            aria-label={t('{item} {size}: good pieces cut', {
                              item: t(item),
                              size,
                            })}
                            aria-describedby={err ? `${id}-error` : undefined}
                            className="tabular text-right"
                            onChange={(e) => setCut(item, size, e.target.value)}
                          />
                          {err && (
                            <p id={`${id}-error`} className="mt-1 text-caption text-danger">
                              {err}
                            </p>
                          )}
                        </div>
                      );
                    })}
                  </div>
                  <div className="mt-3">
                    <Field
                      id={`meters-${item}`}
                      label={t('Fabric used (m)')}
                      optional
                      help={t('Taken off this bundle on the Raw material page.')}
                      error={metersError}
                    >
                      <Input
                        id={`meters-${item}`}
                        inputMode="decimal"
                        autoComplete="off"
                        placeholder="0"
                        value={values.meters[item]}
                        invalid={Boolean(metersError)}
                        aria-describedby={describedBy(`meters-${item}`, true, metersError)}
                        className="tabular w-40"
                        onChange={(e) => setMeters(item, e.target.value)}
                      />
                    </Field>
                  </div>
                </>
              )}
            </fieldset>
          );
        })}

        <section aria-labelledby="rejects-title" className="rounded-lg border border-border p-4">
          <h3 id="rejects-title" className="text-heading text-ink">
            {t('Rejected pieces')}
          </h3>
          <p className="mt-0.5 text-caption text-ink-muted">
            {t('Pieces spoiled while cutting. Each needs a reason.')}
          </p>

          <ul className="mt-3 flex flex-col gap-4">
            {values.rejects.map((r, index) => {
              const e = errors.rejects?.[r.id] ?? {};
              const id = (k: string) => `reject-${r.id}-${k}`;
              return (
                <li key={r.id} className="rounded-md bg-surface-50 p-3">
                  <div className="mb-2 flex items-center justify-between">
                    <p className="text-label text-ink">{t('Rejected line {n}', { n: index + 1 })}</p>
                    <IconButton
                      label={t('Remove line {n}', { n: index + 1 })}
                      variant="danger"
                      onClick={() => removeReject(r.id)}
                    >
                      <Trash2 size={16} strokeWidth={1.8} />
                    </IconButton>
                  </div>
                  <div className="grid grid-cols-3 gap-2">
                    <Field id={id('item')} label={t('Item')} error={tm(t, e.item)}>
                      <Select
                        id={id('item')}
                        value={r.item}
                        invalid={Boolean(e.item)}
                        aria-describedby={describedBy(id('item'), undefined, tm(t, e.item))}
                        onChange={(ev) =>
                          setReject(r.id, {
                            item: ev.target.value as Item | '',
                          })
                        }
                      >
                        <option value="">{t('Choose')}</option>
                        {ITEMS.map((i) => (
                          <option key={i} value={i} disabled={!bundles[i]}>
                            {t(i)}
                          </option>
                        ))}
                      </Select>
                    </Field>
                    <Field id={id('size')} label={t('Size')} error={tm(t, e.size)}>
                      <Select
                        id={id('size')}
                        value={r.size}
                        invalid={Boolean(e.size)}
                        aria-describedby={describedBy(id('size'), undefined, tm(t, e.size))}
                        onChange={(ev) =>
                          setReject(r.id, {
                            size: ev.target.value as Size | '',
                          })
                        }
                      >
                        <option value="">{t('Choose')}</option>
                        {SIZES.map((s) => (
                          <option key={s} value={s}>
                            {s}
                          </option>
                        ))}
                      </Select>
                    </Field>
                    <Field id={id('qty')} label={t('Pieces')} error={tm(t, e.qty)}>
                      <Input
                        id={id('qty')}
                        inputMode="numeric"
                        autoComplete="off"
                        placeholder="0"
                        value={r.qty}
                        invalid={Boolean(e.qty)}
                        aria-describedby={describedBy(id('qty'), undefined, tm(t, e.qty))}
                        className="tabular text-right"
                        onChange={(ev) => setReject(r.id, { qty: ev.target.value.trim() })}
                      />
                    </Field>
                  </div>
                  <div className="mt-2">
                    <Field id={id('reason')} label={t('Reason')} required error={tm(t, e.reason)}>
                      <Input
                        id={id('reason')}
                        autoComplete="off"
                        maxLength={500}
                        placeholder={t('e.g. Wrong measurement, fabric hole')}
                        value={r.reason}
                        invalid={Boolean(e.reason)}
                        aria-required="true"
                        aria-describedby={describedBy(id('reason'), undefined, tm(t, e.reason))}
                        onChange={(ev) => setReject(r.id, { reason: ev.target.value })}
                      />
                    </Field>
                  </div>
                </li>
              );
            })}
          </ul>
          <Button className="mt-3" size="sm" onClick={addReject} disabled={values.rejects.length >= 12}>
            <Plus aria-hidden size={16} strokeWidth={1.8} />
            {t('Add rejected pieces')}
          </Button>
        </section>

        {formError !== null && (
          <p role="alert" className="rounded-md bg-danger-50 px-3 py-2 text-label text-danger">
            {errorMessage(formError)}
          </p>
        )}
      </form>
    </Drawer>
  );
};
