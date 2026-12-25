'use client';

import { useEffect, useMemo, useRef, useState, type FormEvent, type ReactNode } from 'react';
import { Button } from '@/components/ui/button';
import { Drawer } from '@/components/ui/drawer';
import { Input } from '@/components/ui/field';
import { Table, TBody, TD, TH, THead, TR } from '@/components/ui/table';
import { errorMessage } from '@/lib/api';
import { lineKey, validateQtyLines, type QtyLimit, type SendFormErrors, type SendFormValues } from '@/lib/cutting';
import { formatNumber } from '@/lib/format';
import { useT } from '@/lib/i18n';
import type { QtyEntry } from '@/lib/types';
import { newRequestKey, tm } from './msg';

/** One line: an item, its size (null = Dupatta, no size) and the most that can be entered. */
export type QtyLine = QtyLimit;

/** Input id for a line; a missing size becomes "none". */
export const qtyInputId = (prefix: string, l: Pick<QtyLine, 'item' | 'size'>) => `${prefix}-${l.item}-${l.size ?? 'none'}`;

/** All texts are English keys, translated here. `{n}` in submitLabel/totalLabel is the number. */
export interface QtyLinesDrawerProps {
  open: boolean;
  formId: string;
  /** Input ids are `${idPrefix}-${item}-${size}` (size "none" when there is no size). */
  idPrefix: string;
  title: string;
  titleVars?: Record<string, string | number>;
  description: string;
  descriptionVars?: Record<string, string | number>;
  maxLabel: string;
  inputLabel: string;
  /** e.g. '{item} {size}: pieces to send' ({size} is empty when there is no size) */
  inputAria: string;
  fillLabel: string;
  totalLabel: string;
  submitLabel: string;
  emptySubmitLabel: string;
  overKey: string;
  emptyKey: string;
  lines: QtyLine[];
  /** Fields above the lines, e.g. which department the pieces go to. */
  top?: ReactNode;
  /** False when `top` is not filled in right (it shows and focuses its own error). */
  checkTop?: () => boolean;
  /** Another set of lines was chosen in `top`: what was typed is emptied. */
  linesId?: string;
  /** What `top` adds to the request: a change makes it another request, not a repeat. */
  requestContext?: string;
  submit: (entries: QtyEntry[], requestKey: string) => Promise<unknown>;
  onClose: () => void;
  onSaved: (pieces: number) => void;
}

/** Amounts per item + size, never more than each line's maximum (receive, send on, mark packed). */
export const QtyLinesDrawer = (p: QtyLinesDrawerProps) => {
  const t = useT();
  const lines = useMemo(() => p.lines, [p.lines]);
  const [values, setValues] = useState<SendFormValues>({});
  const [errors, setErrors] = useState<SendFormErrors>({});
  const [formError, setFormError] = useState<unknown>(null);
  const [submitted, setSubmitted] = useState(false);
  const [saving, setSaving] = useState(false);
  const requestKey = useRef(newRequestKey());

  const { linesId, requestContext } = p;
  useEffect(() => {
    setValues({});
    setErrors({});
    setFormError(null);
    requestKey.current = newRequestKey();
  }, [linesId]);
  useEffect(() => {
    setFormError(null);
    requestKey.current = newRequestKey();
  }, [requestContext]);

  const check = (v: SendFormValues) => validateQtyLines(v, lines, p.overKey, p.emptyKey);
  const change = (next: SendFormValues) => {
    setValues(next);
    setFormError(null);
    requestKey.current = newRequestKey();
    if (submitted) setErrors(check(next).errors ?? {});
  };
  const fillAll = () => change(Object.fromEntries(p.lines.map((l) => [lineKey(l.item, l.size), String(l.max)])) as SendFormValues);
  const total = Object.values(values).reduce((s, v) => s + (/^\d+$/.test(v ?? '') ? Number(v) : 0), 0);

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (saving) return;
    setSubmitted(true);
    const result = check(values);
    if (p.checkTop && !p.checkTop()) {
      setErrors(result.errors ?? {});
      return;
    }
    if (result.errors) {
      setErrors(result.errors);
      const first = p.lines.find((l) => result.errors.lines?.[lineKey(l.item, l.size)]) ?? p.lines[0];
      if (first) document.getElementById(qtyInputId(p.idPrefix, first))?.focus();
      return;
    }
    setErrors({});
    setSaving(true);
    try {
      await p.submit(result.entries, requestKey.current);
      p.onSaved(result.entries.reduce((s, e) => s + e.qty, 0));
    } catch (e) {
      setFormError(e);
      setSaving(false);
    }
  };

  return (
    <Drawer
      open={p.open}
      onClose={saving ? () => undefined : p.onClose}
      title={t(p.title, p.titleVars)}
      description={t(p.description, p.descriptionVars)}
      footer={
        <>
          <Button onClick={p.onClose} disabled={saving}>
            {t('Cancel')}
          </Button>
          <Button variant="primary" type="submit" form={p.formId} disabled={saving}>
            {saving ? t('Saving…') : total > 0 ? t(p.submitLabel, { n: formatNumber(total) }) : t(p.emptySubmitLabel)}
          </Button>
        </>
      }
    >
      <form id={p.formId} noValidate onSubmit={handleSubmit} className="flex flex-col gap-4">
        {p.top}
        <div className="flex items-center justify-between gap-3">
          <p className="text-label text-ink-muted">
            {t(p.totalLabel, { n: formatNumber(p.lines.reduce((s, l) => s + l.max, 0)) })}
          </p>
          <Button size="sm" onClick={fillAll}>
            {t(p.fillLabel)}
          </Button>
        </div>
        {errors.form && (
          <p role="alert" className="rounded-md bg-danger-50 px-3 py-2 text-label text-danger">
            {tm(t, errors.form)}
          </p>
        )}
        <Table label={t(p.inputLabel)}>
          <THead>
            <tr>
              <TH>{t('Item')}</TH>
              <TH>{t('Size')}</TH>
              <TH className="text-right">{t(p.maxLabel)}</TH>
              <TH className="text-right">{t(p.inputLabel)}</TH>
            </tr>
          </THead>
          <TBody>
            {p.lines.map((l) => {
              const key = lineKey(l.item, l.size);
              const id = qtyInputId(p.idPrefix, l);
              const err = tm(t, errors.lines?.[key]);
              return (
                <TR key={key} className="align-top">
                  <TD>{t(l.item)}</TD>
                  <TD className="whitespace-nowrap">{l.size ?? <span className="text-ink-muted">–</span>}</TD>
                  <TD className="tabular text-right">{formatNumber(l.max)}</TD>
                  <TD className="text-right">
                    <Input
                      id={id}
                      inputMode="numeric"
                      autoComplete="off"
                      placeholder="0"
                      value={values[key] ?? ''}
                      invalid={Boolean(err)}
                      aria-label={t(p.inputAria, { item: t(l.item), size: l.size ?? '' }).replace(/\s+:/, ':').replace(/\s{2,}/g, ' ')}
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
        {formError !== null && (
          <p role="alert" className="rounded-md bg-danger-50 px-3 py-2 text-label text-danger">
            {errorMessage(formError)}
          </p>
        )}
      </form>
    </Drawer>
  );
};
