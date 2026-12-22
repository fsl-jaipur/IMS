'use client';

import { Plus, Trash2 } from 'lucide-react';
import { useRef, useState, type FormEvent } from 'react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Drawer } from '@/components/ui/drawer';
import { Field, Input, Select, describedBy } from '@/components/ui/field';
import { IconButton } from '@/components/ui/icon-button';
import { api, errorMessage } from '@/lib/api';
import { FABRICS, LINING_OF, PARTS } from '@/lib/constants';
import {
  cuttingFieldOrder,
  emptyCuttingForm,
  metersInputId,
  partInputId,
  validateCutting,
  type CuttingFormErrors,
  type CuttingFormValues,
  type RejectPartLine,
} from '@/lib/cutting';
import { bundleSent, bundleUnit } from '@/lib/fabric';
import { formatMeters, formatQuantity } from '@/lib/format';
import { useT } from '@/lib/i18n';
import type { Bundle, Fabric, Item, Part } from '@/lib/types';
import { newRequestKey, tm } from './msg';

interface RecordCuttingDrawerProps {
  open: boolean;
  productCode: string;
  /** Bundles the store has sent to Cutting (lining fabric included); a component without one can't be cut yet. */
  bundles: Partial<Record<Fabric, Bundle>>;
  /** The product's own components. */
  items: Item[];
  /** The parts this style cuts (lining only when the style has lining). */
  parts: Part[];
  /** Fabrics sent to Cutting but not received there yet: they can't be cut until Cutting receives them. */
  notReceived?: Fabric[];
  /** Kali pieces per Top set (0 when the product has no Kali). */
  kaliPerTop?: number;
  onClose: () => void;
  onSaved: (pieces: { cut: number; rejected: number }) => void;
}

let nextRejectId = 1;
const newReject = (): RejectPartLine => ({ id: nextRejectId++, part: '', qty: '', reason: '' });

/** Record one cutting session: good pieces per part (no size), fabric used, and rejected pieces with reasons. */
export const RecordCuttingDrawer = ({ open, productCode, bundles, items, parts, notReceived = [], kaliPerTop = 0, onClose, onSaved }: RecordCuttingDrawerProps) => {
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
    if (submitted) setErrors(validateCutting(next, bundles, parts).errors ?? {});
  };
  const setCut = (part: Part, v: string) => change({ ...values, cut: { ...values.cut, [part]: v.trim() } });
  const setMeters = (item: Fabric, v: string) => change({ ...values, meters: { ...values.meters, [item]: v.replace(',', '.').trim() } });
  const setReject = (id: number, patch: Partial<RejectPartLine>) =>
    change({ ...values, rejects: values.rejects.map((r) => (r.id === id ? { ...r, ...patch } : r)) });

  const addReject = () => {
    const line = newReject();
    change({ ...values, rejects: [...values.rejects, line] });
    setTimeout(() => document.getElementById(`reject-${line.id}-part`)?.focus(), 0);
  };
  const removeReject = (id: number) => change({ ...values, rejects: values.rejects.filter((r) => r.id !== id) });

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (saving) return;
    setSubmitted(true);
    const result = validateCutting(values, bundles, parts);
    if (result.errors) {
      setErrors(result.errors);
      const first = cuttingFieldOrder(result.errors, values, parts);
      if (first) document.getElementById(first)?.focus();
      return;
    }
    setErrors({});
    setSaving(true);
    try {
      await api.recordCutting(productCode, result.body, requestKey.current);
      onSaved({
        cut: result.body.parts.reduce((s, e) => s + e.cutQty, 0),
        rejected: result.body.parts.reduce((s, e) => s + e.rejectedQty, 0),
      });
    } catch (e) {
      setFormError(e);
      setSaving(false);
    }
  };

  // One box per part: a lining is its own entry.
  const boxes = parts;
  const partsOf = (item: Item) => PARTS.filter((p) => p.item === item && boxes.includes(p.part)).map((p) => p.part);
  const cuttable = boxes.filter((p) => bundles[PARTS.find((x) => x.part === p)!.item]);
  // Kali is entered as single pieces (the backend works out the sets).
  const partLabel = (p: Part) => (p === 'Kali' ? t('Kali (pieces)') : t(p));

  return (
    <Drawer
      open={open}
      onClose={saving ? () => undefined : onClose}
      title={t('Record cutting · {code}', { code: productCode })}
      description={t('Enter the good pieces cut for each part. Cutting has no sizes; sizes are chosen in Stitching. Leave a box empty if nothing was cut.')}
      footer={
        <>
          <Button onClick={onClose} disabled={saving}>
            {t('Cancel')}
          </Button>
          <Button variant="primary" type="submit" form="cutting-form" loading={saving}>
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

        {items.map((item) => {
          const bundle = bundles[item];
          const unit = bundle ? bundleUnit(bundle) : 'METERS';
          const itemError = tm(t, errors.items?.[item]);
          const own = partsOf(item);
          // Fabric used: the component's own bundle, then its lining fabric (cut with the same set).
          const lining = FABRICS.find((f) => LINING_OF[f] === item);
          const meterBundles = ([item, lining].filter(Boolean) as Fabric[]).filter(
            (f) => bundles[f] && bundleUnit(bundles[f]!) === 'METERS',
          );
          return (
            <fieldset key={item} className="rounded-lg border border-border p-4" aria-describedby={itemError ? `item-${item}-error` : undefined}>
              <legend className="flex flex-wrap items-center gap-2 px-1 text-heading text-ink">
                {t(item)}
                {bundle ? (
                  <Badge tone="fabric">
                    {bundle.sentToCutting === undefined
                      ? t('{m} fabric left', { m: formatMeters(bundle.remainingMeters) })
                      : t('{q} sent to Cutting', { q: formatQuantity(bundleSent(bundle), unit) })}
                  </Badge>
                ) : (
                  <Badge tone={notReceived.includes(item) ? 'warn' : 'muted'}>
                    {notReceived.includes(item) ? t('Not received yet') : t('Not sent to Cutting')}
                  </Badge>
                )}
              </legend>
              {itemError && (
                <p id={`item-${item}-error`} role="alert" className="mb-2 text-caption text-danger">
                  {itemError}
                </p>
              )}
              {!bundle ? (
                <p className="text-caption text-ink-muted">
                  {notReceived.includes(item)
                    ? t('This item can be cut once Cutting receives it. Use Receive material first.')
                    : t('This item can be cut once the Raw material department sends it to Cutting.')}
                </p>
              ) : (
                <>
                  <p className="mb-1.5 text-label text-ink">{t('Good pieces cut')}</p>
                  <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                    {own.map((part) => {
                      const id = partInputId(part);
                      const err = tm(t, errors.cut?.[part]);
                      return (
                        <div key={part}>
                          <label htmlFor={id} className="mb-1 block text-caption text-ink-muted">
                            {partLabel(part)}
                          </label>
                          <Input
                            id={id}
                            inputMode="numeric"
                            autoComplete="off"
                            placeholder="0"
                            value={values.cut[part] ?? ''}
                            invalid={Boolean(err)}
                            aria-label={t('{part}: good pieces cut', { part: partLabel(part) })}
                            aria-describedby={err ? `${id}-error` : undefined}
                            className="tabular"
                            onChange={(e) => setCut(part, e.target.value)}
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
                  {own.length > 1 && (
                    <p className="mt-2 text-caption text-ink-muted">
                      {own.includes('Kali') && kaliPerTop > 0
                        ? t('A complete {item} needs one of each part and {n} Kali pieces.', { item: t(item), n: kaliPerTop })
                        : t('A complete {item} needs one of each part.', { item: t(item) })}
                    </p>
                  )}
                  {/* Meters used only make sense for material counted in meters. */}
                  {meterBundles.length > 0 && (
                    <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2">
                      {meterBundles.map((f) => {
                        const id = metersInputId(f);
                        const metersError = tm(t, errors.meters?.[f]);
                        return (
                          <Field
                            key={f}
                            id={id}
                            label={LINING_OF[f] ? t('Lining fabric used (m)') : t('Fabric used (m)')}
                            optional
                            help={t('Taken off the {fabric} bundle.', { fabric: t(f) })}
                            error={metersError}
                          >
                            <Input
                              id={id}
                              inputMode="decimal"
                              autoComplete="off"
                              placeholder="0"
                              value={values.meters[f] ?? ''}
                              invalid={Boolean(metersError)}
                              aria-describedby={describedBy(id, true, metersError)}
                              className="tabular w-40"
                              onChange={(e) => setMeters(f, e.target.value)}
                            />
                          </Field>
                        );
                      })}
                    </div>
                  )}
                </>
              )}
            </fieldset>
          );
        })}

        <section aria-labelledby="rejects-title" className="rounded-lg border border-border p-4">
          <h3 id="rejects-title" className="text-heading text-ink">
            {t('Rejected pieces')}
          </h3>
          <p className="mt-0.5 text-caption text-ink-muted">{t('Pieces spoiled while cutting. Each needs a reason.')}</p>

          <ul className="mt-3 flex flex-col gap-4">
            {values.rejects.map((r, index) => {
              const e = errors.rejects?.[r.id] ?? {};
              const id = (k: string) => `reject-${r.id}-${k}`;
              return (
                <li key={r.id} className="rounded-md bg-surface-50 p-3">
                  <div className="mb-2 flex items-center justify-between">
                    <p className="text-label text-ink">{t('Rejected line {n}', { n: index + 1 })}</p>
                    <IconButton label={t('Remove line {n}', { n: index + 1 })} variant="danger" onClick={() => removeReject(r.id)}>
                      <Trash2 size={16} strokeWidth={1.8} />
                    </IconButton>
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <Field id={id('part')} label={t('Part')} error={tm(t, e.part)}>
                      <Select
                        id={id('part')}
                        value={r.part}
                        invalid={Boolean(e.part)}
                        aria-describedby={describedBy(id('part'), undefined, tm(t, e.part))}
                        onChange={(ev) => setReject(r.id, { part: ev.target.value as Part | '' })}
                      >
                        <option value="">{t('Choose')}</option>
                        {cuttable.map((p) => (
                          <option key={p} value={p}>
                            {partLabel(p)}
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
                        className="tabular"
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
          <Button className="mt-3" size="sm" onClick={addReject} disabled={values.rejects.length >= boxes.length || cuttable.length === 0}>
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
