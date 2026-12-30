'use client';

import { Plus, Trash2 } from 'lucide-react';
import { useRef, useState, type FormEvent } from 'react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Drawer } from '@/components/ui/drawer';
import { Field, Input, Select, describedBy } from '@/components/ui/field';
import { IconButton } from '@/components/ui/icon-button';
import { api, errorMessage } from '@/lib/api';
import { cn } from '@/lib/cn';
import { FABRICS, LINING_OF, PARTS, itemHasSize } from '@/lib/constants';
import {
  cutKey,
  cuttingFieldOrder,
  emptyCuttingForm,
  fillCut,
  metersInputId,
  partHasSize,
  partInputId,
  partSizes,
  validateCutting,
  type CutKey,
  type CuttingFabrics,
  type CuttingFormErrors,
  type CuttingFormValues,
  type RejectPartLine,
} from '@/lib/cutting';
import { formatMeters, formatNumber, formatQuantity } from '@/lib/format';
import { cuttingPlan, estimateProblem, piecesFrom, type FabricEstimate } from '@/lib/garment';
import { useT } from '@/lib/i18n';
import type { Fabric, Item, Part, Size } from '@/lib/types';
import { newRequestKey, tm } from './msg';

interface RecordCuttingDrawerProps {
  open: boolean;
  productCode: string;
  /** Fabric Cutting has received (lining fabric included); a component without it can't be cut yet. */
  fabrics: CuttingFabrics;
  /** The product's own components. */
  items: Item[];
  /** The parts this style cuts (lining only when the style has lining). */
  parts: Part[];
  /** The sizes the product comes in, in order. */
  sizes: Size[];
  /** Average meters per piece of the Top and Bottom, for fabric in meters. */
  estimates: FabricEstimate[];
  /** Fabrics sent to Cutting but not received there yet: they can't be cut until Cutting receives them. */
  notReceived?: Fabric[];
  /** Kali pieces per Top set (0 when the product has no Kali). */
  kaliPerTop?: number;
  onClose: () => void;
  onSaved: (pieces: { cut: number; rejected: number }) => void;
}

/** Meters as somebody is typing them; null while it is not a number yet. */
const typedMeters = (raw: string | undefined): number | null => (raw && Number(raw) > 0 ? Number(raw) : null);

/** About how many pieces the fabric in Cutting makes, or why nobody can say. */
const PlanNote = ({ estimate, received }: { estimate: FabricEstimate; received: number }) => {
  const t = useT();
  const plan = cuttingPlan(estimate, received);
  if (!plan) return <p className="mb-3 rounded-md bg-warning-50 px-3 py-2 text-caption text-ink">{tm(t, estimateProblem(estimate) ?? undefined)}</p>;
  const pcs = (n: number) => formatQuantity(n, 'PIECES');
  return (
    <div className="mb-3 rounded-md bg-fabric-50 px-3 py-2">
      <p className="tabular text-label text-ink">{t('{m} makes about {n}', { m: formatMeters(received), n: pcs(plan.pieces) })}</p>
      <p className="tabular text-caption font-normal text-ink-muted">
        {t('{m} for one piece', { m: formatMeters(plan.average, 3) })}
        {plan.usedMeters > 0 && ` · ${t('{used} used, {left} left: about {n} more', { used: formatMeters(plan.usedMeters), left: formatMeters(plan.leftMeters), n: pcs(plan.piecesLeft) })}`}
      </p>
    </div>
  );
};

interface FillAllProps {
  item: Item;
  /** Sizes the number goes into. */
  sizeCount: number;
  /** About how many more the fabric makes; null when nobody can say. */
  piecesLeft: number | null;
  /** Some box of this item has a number. */
  filled: boolean;
  onFill: (value: string) => void;
}

/** One number for every part and size of an item. The boxes can still be changed one by one. */
const FillAll = ({ item, sizeCount, piecesLeft, filled, onFill }: FillAllProps) => {
  const t = useT();
  const [value, setValue] = useState('');
  const n = Number(value);
  const total = n * sizeCount;
  const tooMany = piecesLeft !== null && total > piecesLeft;
  const id = `fill-${item}`;
  return (
    <div className="mb-3">
      <label htmlFor={id} className="mb-1.5 block text-label text-ink">
        {t('Same number in every box')} <span className="font-normal text-ink-muted">({t('optional')})</span>
      </label>
      <div className="flex items-center gap-2">
        <Input
          id={id}
          inputMode="numeric"
          autoComplete="off"
          maxLength={6}
          placeholder={t('e.g. {n}', { n: 20 })}
          className="tabular !w-24 text-center"
          value={value}
          aria-describedby={n > 0 ? `${id}-help` : undefined}
          onChange={(e) => setValue(e.target.value.replace(/\D/g, ''))}
          onKeyDown={(e) => {
            // Enter would save the whole form.
            if (e.key !== 'Enter') return;
            e.preventDefault();
            if (n > 0) onFill(String(n));
          }}
        />
        <Button size="sm" disabled={n <= 0} aria-label={t('Fill all {item} boxes', { item: t(item) })} onClick={() => onFill(String(n))}>
          {t('Fill all')}
        </Button>
        {filled && (
          <Button
            size="sm"
            variant="ghost"
            aria-label={t('Empty all {item} boxes', { item: t(item) })}
            onClick={() => {
              setValue('');
              onFill('');
            }}
          >
            {t('Empty')}
          </Button>
        )}
      </div>
      {n > 0 && (
        <p id={`${id}-help`} className={cn('tabular mt-1.5 text-caption', tooMany ? 'text-warning' : 'font-normal text-ink-muted')}>
          {t('{n} × {sizes} sizes = {total} {item}', { n: formatNumber(n), sizes: sizeCount, total: formatNumber(total), item: t(item) })}
          {tooMany && ` · ${t('the fabric left makes only about {n}', { n: formatNumber(piecesLeft) })}`}
        </p>
      )}
    </div>
  );
};

let nextRejectId = 1;
const newReject = (): RejectPartLine => ({ id: nextRejectId++, part: '', size: '', qty: '', reason: '' });

/** Record one cutting session: good pieces per part and size, fabric used, and rejected pieces with reasons. */
export const RecordCuttingDrawer = ({ open, productCode, fabrics, estimates, items, parts, sizes, notReceived = [], kaliPerTop = 0, onClose, onSaved }: RecordCuttingDrawerProps) => {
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
    if (submitted) setErrors(validateCutting(next, fabrics, parts, sizes).errors ?? {});
  };
  const setCut = (key: CutKey, v: string) => change({ ...values, cut: { ...values.cut, [key]: v.trim() } });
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
    const result = validateCutting(values, fabrics, parts, sizes);
    if (result.errors) {
      setErrors(result.errors);
      const first = cuttingFieldOrder(result.errors, values, parts, sizes);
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
  const cuttable = boxes.filter((p) => fabrics[PARTS.find((x) => x.part === p)!.item]);
  /** Every part and size once: more rejected lines than that cannot be needed. */
  const maxRejects = cuttable.reduce((sum, part) => sum + partSizes(part, sizes).length, 0);
  // Kali is entered in sets: one set per Top.
  const partLabel = (p: Part) => (p === 'Kali' ? t('Kali (sets)') : t(p));

  return (
    <Drawer
      open={open}
      onClose={saving ? () => undefined : onClose}
      title={t('Record cutting · {code}', { code: productCode })}
      description={t('Enter the good pieces cut for each part and size. Leave a box empty if nothing was cut.')}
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
          const fabric = fabrics[item];
          const itemError = tm(t, errors.items?.[item]);
          const own = partsOf(item);
          // Fabric used: the component's own bundle, then its lining fabric (cut with the same set).
          const lining = FABRICS.find((f) => LINING_OF[f] === item);
          const inMeters = ([item, lining].filter(Boolean) as Fabric[]).filter((f) => fabrics[f]?.unit === 'METERS');
          const estimate = fabric?.unit === 'METERS' ? estimates.find((e) => e.item === item) : undefined;
          const closed = inMeters.filter((f) => fabrics[f]?.cuttingFinishedAt);
          return (
            <fieldset key={item} className="min-w-0 rounded-lg border border-border p-4" aria-describedby={itemError ? `item-${item}-error` : undefined}>
              <legend className="flex flex-wrap items-center gap-2 px-1 text-heading text-ink">
                {t(item)}
                {fabric ? (
                  <Badge tone="fabric">{t('{q} received', { q: formatQuantity(fabric.received, fabric.unit) })}</Badge>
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
              {!fabric ? (
                <p className="text-caption text-ink-muted">
                  {notReceived.includes(item)
                    ? t('This item can be cut once Cutting receives it. Use Receive material first.')
                    : t('This item can be cut once the Raw material department sends it to Cutting.')}
                </p>
              ) : (
                <>
                  {estimate && <PlanNote estimate={estimate} received={fabric.received} />}
                  {itemHasSize(item) && sizes.length > 0 && (
                    <FillAll
                      item={item}
                      sizeCount={sizes.length}
                      piecesLeft={estimate ? (cuttingPlan(estimate, fabric.received)?.piecesLeft ?? null) : null}
                      filled={own.some((p) => partSizes(p, sizes).some((s) => values.cut[cutKey(p, s)]))}
                      onFill={(v) => change({ ...values, cut: fillCut(values.cut, own, sizes, v) })}
                    />
                  )}
                  <p className="mb-1.5 text-label text-ink">{t('Good pieces cut')}</p>
                  {/* One row per part, one column per size. A Dupatta has a single box. */}
                  <div className="overflow-x-auto">
                    <table aria-label={t('{item} parts', { item: t(item) })} className="w-full border-collapse text-left">
                      {itemHasSize(item) && (
                        <thead>
                          <tr>
                            <th scope="col" className="pb-1 pr-2 text-caption text-ink-muted">{t('Part')}</th>
                            {sizes.map((s) => (
                              <th key={s} scope="col" className="min-w-[4rem] px-1 pb-1 text-center text-caption text-ink">{s}</th>
                            ))}
                          </tr>
                        </thead>
                      )}
                      <tbody>
                        {own.map((part) => (
                          <tr key={part} className="align-top">
                            <th scope="row" className="py-1 pr-2 pt-3 text-caption font-normal text-ink-muted">{partLabel(part)}</th>
                            {partSizes(part, sizes).map((size) => {
                              const key = cutKey(part, size);
                              const id = partInputId(part, size);
                              const err = tm(t, errors.cut?.[key]);
                              return (
                                <td key={key} className="px-1 py-1">
                                  <Input
                                    id={id}
                                    inputMode="numeric"
                                    autoComplete="off"
                                    placeholder="0"
                                    value={values.cut[key] ?? ''}
                                    invalid={Boolean(err)}
                                    aria-label={t('{part}: good pieces cut', { part: `${partLabel(part)} ${size ?? ''}`.trim() })}
                                    aria-describedby={err ? `${id}-error` : undefined}
                                    className={cn('tabular px-2 text-center', !size && 'max-w-[8rem]')}
                                    onChange={(e) => setCut(key, e.target.value)}
                                  />
                                  {err && (
                                    <p id={`${id}-error`} className="mt-1 text-caption text-danger">
                                      {err}
                                    </p>
                                  )}
                                </td>
                              );
                            })}
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                  {own.length > 1 && (
                    <p className="mt-2 text-caption text-ink-muted">
                      {own.includes('Kali') && kaliPerTop > 0
                        ? t('A complete {item} needs one of each part, all in the same size. Enter Kali in sets: 1 set = {n} pieces = 1 Top.', { item: t(item), n: kaliPerTop })
                        : t('A complete {item} needs one of each part, all in the same size.', { item: t(item) })}
                    </p>
                  )}
                  {/* Meters used only make sense for material counted in meters. */}
                  {closed.map((f) => (
                    <p key={f} className="mt-3 text-caption text-ink-muted">
                      {t('Cutting of {item} is finished, so no more fabric used can be recorded.', { item: t(f) })}
                    </p>
                  ))}
                  {inMeters.length > closed.length && (
                    <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2">
                      {inMeters.filter((f) => !closed.includes(f)).map((f) => {
                        const id = metersInputId(f);
                        const metersError = tm(t, errors.meters?.[f]);
                        const typed = f === item && estimate?.average ? typedMeters(values.meters[f]) : null;
                        return (
                          <Field
                            key={f}
                            id={id}
                            label={LINING_OF[f] ? t('Lining fabric used (m)') : t('Fabric used (m)')}
                            optional
                            help={
                              <>
                                {t('Taken off the {fabric} bundle.', { fabric: t(f) })}
                                {typed !== null && (
                                  <span className="tabular block text-ink">{t('Enough for about {n}', { n: formatQuantity(piecesFrom(typed, estimate!.average!), 'PIECES') })}</span>
                                )}
                              </>
                            }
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
                  <div className={cn('grid gap-2', !r.part || partHasSize(r.part) ? 'grid-cols-[minmax(0,2fr)_minmax(0,1fr)_minmax(0,1fr)]' : 'grid-cols-2')}>
                    <Field id={id('part')} label={t('Part')} error={tm(t, e.part)}>
                      <Select
                        id={id('part')}
                        value={r.part}
                        invalid={Boolean(e.part)}
                        aria-describedby={describedBy(id('part'), undefined, tm(t, e.part))}
                        onChange={(ev) => {
                          const part = ev.target.value as Part | '';
                          // A Dupatta has no size: forget one chosen for another part.
                          setReject(r.id, { part, ...(part && !partHasSize(part) ? { size: '' } : {}) });
                        }}
                      >
                        <option value="">{t('Choose')}</option>
                        {cuttable.map((p) => (
                          <option key={p} value={p}>
                            {partLabel(p)}
                          </option>
                        ))}
                      </Select>
                    </Field>
                    {(!r.part || partHasSize(r.part)) && (
                      <Field id={id('size')} label={t('Size')} error={tm(t, e.size)}>
                        <Select
                          id={id('size')}
                          value={r.size}
                          invalid={Boolean(e.size)}
                          aria-describedby={describedBy(id('size'), undefined, tm(t, e.size))}
                          onChange={(ev) => setReject(r.id, { size: ev.target.value })}
                        >
                          <option value="">{t('Choose')}</option>
                          {sizes.map((s) => (
                            <option key={s} value={s}>
                              {s}
                            </option>
                          ))}
                        </Select>
                      </Field>
                    )}
                    <Field id={id('qty')} label={r.part === 'Kali' ? t('Sets') : t('Pieces')} error={tm(t, e.qty)}>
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
          <Button className="mt-3" size="sm" onClick={addReject} disabled={values.rejects.length >= maxRejects}>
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
