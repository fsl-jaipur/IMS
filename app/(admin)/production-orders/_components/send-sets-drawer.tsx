'use client';

import { useRef, useState, type FormEvent } from 'react';
import { Button } from '@/components/ui/button';
import { Drawer } from '@/components/ui/drawer';
import { Input } from '@/components/ui/field';
import { Table, TBody, TD, TH, THead, TR } from '@/components/ui/table';
import { api, errorMessage } from '@/lib/api';
import type { ItemCut } from '@/lib/cutting';
import { formatNumber } from '@/lib/format';
import { tn, useT } from '@/lib/i18n';
import { planSets, setRowKey, validateSetSend, type SetSendErrors, type SetSendValues } from '@/lib/send-sets';
import { ITEMS, STAGE_NAME } from '@/lib/constants';
import { Field, Select } from '@/components/ui/field';
import type { StageCode } from '@/lib/types';
import { newRequestKey, tm } from './msg';

interface SendSetsDrawerProps {
  open: boolean;
  productCode: string;
  /** The product's items, with what is cut and sent per size. */
  items: ItemCut[];
  /** Departments the sets may go to. null = an older backend: Stitching. */
  targets: StageCode[] | null;
  onClose: () => void;
  onSaved: (sets: number, to: StageCode) => void;
}

const inputId = (key: string) => `send-${key}`;

/** Cutting → another department (usually Stitching): full sets only. Sets are entered per size; the form shows the pieces that go with them. */
export const SendSetsDrawer = ({ open, productCode, items, targets, onClose, onSaved }: SendSetsDrawerProps) => {
  const t = useT();
  const plan = planSets(items);
  const [to, setTo] = useState<StageCode>(targets && !targets.includes('STITCHING') ? (targets[0] ?? 'STITCHING') : 'STITCHING');
  const [values, setValues] = useState<SetSendValues>({});
  const [errors, setErrors] = useState<SetSendErrors>({});
  const [formError, setFormError] = useState<unknown>(null);
  const [submitted, setSubmitted] = useState(false);
  const [saving, setSaving] = useState(false);
  const requestKey = useRef(newRequestKey());

  const change = (next: SetSendValues) => {
    setValues(next);
    setFormError(null);
    requestKey.current = newRequestKey();
    if (submitted) setErrors(validateSetSend(next, items).errors ?? {});
  };
  const now = validateSetSend(values, items);
  const setName = items.map((i) => `1 ${t(i.item)}`).join(' + ');
  const onlyDupatta = items.length === 1 && items[0].item === 'Dupatta';
  const pieces = (list: { item: string; qty: number }[]) =>
    ITEMS.map((item) => ({ item, qty: list.filter((e) => e.item === item).reduce((s, e) => s + e.qty, 0) }))
      .filter((x) => x.qty > 0)
      .map((x) => `${t(x.item)} ${formatNumber(x.qty)}`)
      .join(' · ');

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (saving) return;
    setSubmitted(true);
    if (now.errors) {
      setErrors(now.errors);
      const first = plan.rows.find((r) => now.errors.rows?.[setRowKey(r.size)]) ?? plan.rows[0];
      if (first) document.getElementById(inputId(setRowKey(first.size)))?.focus();
      return;
    }
    setErrors({});
    setSaving(true);
    try {
      await api.transferPieces(productCode, 'cutting', now.entries, requestKey.current, targets ? { toDepartment: to, workDone: true } : {});
      onSaved(now.sets, to);
    } catch (e) {
      setFormError(e);
      setSaving(false);
    }
  };

  return (
    <Drawer
      open={open}
      onClose={saving ? () => undefined : onClose}
      title={t('Send to {dept} · {code}', { code: productCode, dept: t(STAGE_NAME[to]) })}
      description={t('Only full sets leave Cutting. 1 set = {set}.', { set: setName })}
      footer={
        <>
          <Button onClick={onClose} disabled={saving}>
            {t('Cancel')}
          </Button>
          <Button variant="primary" type="submit" form="send-form" loading={saving}>
            {saving ? t('Saving…') : now.sets ? tn(t, now.sets, 'Send {n} full set', 'Send {n} full sets', { n: formatNumber(now.sets) }) : t('Send full sets')}
          </Button>
        </>
      }
    >
      <form id="send-form" noValidate onSubmit={handleSubmit} className="flex flex-col gap-4">
        {targets && targets.length > 1 && (
          <Field id="send-to" label={t('Send to')} required>
            <Select
              id="send-to"
              value={to}
              onChange={(e) => {
                setTo(e.target.value as StageCode);
                setFormError(null);
                requestKey.current = newRequestKey();
              }}
            >
              {targets.map((c) => (
                <option key={c} value={c}>
                  {t(STAGE_NAME[c])}
                </option>
              ))}
            </Select>
          </Field>
        )}
        <div className="flex items-center justify-between gap-3">
          <p className="text-label text-ink-muted">
            {tn(t, plan.total, '{n} full set ready to send', '{n} full sets ready to send', { n: formatNumber(plan.total) })}
          </p>
          <Button size="sm" onClick={() => change(plan.fill)}>
            {t('Send all ready')}
          </Button>
        </div>
        {errors.form && (
          <p role="alert" className="rounded-md bg-danger-50 px-3 py-2 text-label text-danger">
            {tm(t, errors.form)}
          </p>
        )}
        <Table label={t('Full sets')}>
          <THead>
            <tr>
              <TH>{t('Size')}</TH>
              <TH className="text-right">{t('Full sets')}</TH>
              <TH className="text-right">{t('Send now')}</TH>
            </tr>
          </THead>
          <TBody>
            {plan.rows.map((r) => {
              const key = setRowKey(r.size);
              const id = inputId(key);
              const err = tm(t, errors.rows?.[key]);
              return (
                <TR key={key} className="align-top">
                  <TD>
                    {r.size ?? t('Dupatta')}
                    {r.size === null && !onlyDupatta && (
                      <span className="block text-caption font-normal text-ink-muted">{t('The rest of these sets has already left Cutting')}</span>
                    )}
                  </TD>
                  <TD className="tabular text-right">{formatNumber(r.max)}</TD>
                  <TD className="text-right">
                    <Input
                      id={id}
                      inputMode="numeric"
                      autoComplete="off"
                      placeholder="0"
                      value={values[key] ?? ''}
                      invalid={Boolean(err)}
                      aria-label={t('{size}: full sets to send', { size: r.size ?? t('Dupatta') })}
                      aria-describedby={err ? `${id}-error` : undefined}
                      className="tabular ml-auto w-24"
                      onChange={(e) => change({ ...values, [key]: e.target.value.trim() })}
                    />
                    {err && (
                      <p id={`${id}-error`} className="mt-1 text-caption text-danger">
                        {err}
                      </p>
                    )}
                  </TD>
                </TR>
              );
            })}
          </TBody>
        </Table>
        <dl className="flex flex-col gap-1 rounded-md bg-surface-50 px-3 py-2 text-caption">
          <div className="flex flex-wrap justify-between gap-x-3">
            <dt className="text-ink-muted">{t('Pieces that go now')}</dt>
            <dd className="tabular text-label text-ink">{(now.entries && pieces(now.entries)) || '–'}</dd>
          </div>
          {plan.left.length > 0 && (
            <div className="flex flex-wrap justify-between gap-x-3">
              <dt className="text-ink-muted">{t('Stay in Cutting: no full set yet')}</dt>
              <dd className="tabular text-ink">{pieces(plan.left)}</dd>
            </div>
          )}
        </dl>
        {formError !== null && (
          <p role="alert" className="rounded-md bg-danger-50 px-3 py-2 text-label text-danger">
            {errorMessage(formError)}
          </p>
        )}
      </form>
    </Drawer>
  );
};
