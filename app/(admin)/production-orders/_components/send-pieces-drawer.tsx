'use client';

import { useMemo, useRef, useState, type FormEvent } from 'react';
import { Button } from '@/components/ui/button';
import { Drawer } from '@/components/ui/drawer';
import { Input } from '@/components/ui/field';
import { Table, TBody, TD, TH, THead, TR } from '@/components/ui/table';
import { api, errorMessage } from '@/lib/api';
import { validateSend, type CutLine, type LineKey, type SendFormErrors, type SendFormValues, lineKey } from '@/lib/cutting';
import { formatNumber } from '@/lib/format';
import { useT } from '@/lib/i18n';
import { newRequestKey, tm } from './msg';

interface SendPiecesDrawerProps {
  open: boolean;
  productCode: string;
  /** Lines with pieces cut and not sent yet. */
  lines: CutLine[];
  onClose: () => void;
  onSaved: (pieces: number) => void;
}

/** Send cut pieces to Stitching, per item and size, never more than are ready. */
export const SendPiecesDrawer = ({ open, productCode, lines, onClose, onSaved }: SendPiecesDrawerProps) => {
  const t = useT();
  const ready = useMemo(
    () => Object.fromEntries(lines.map((l) => [lineKey(l.item, l.size), l.ready])) as Partial<Record<LineKey, number>>,
    [lines],
  );
  const [values, setValues] = useState<SendFormValues>({});
  const [errors, setErrors] = useState<SendFormErrors>({});
  const [formError, setFormError] = useState<unknown>(null);
  const [submitted, setSubmitted] = useState(false);
  const [saving, setSaving] = useState(false);
  const requestKey = useRef(newRequestKey());

  const change = (next: SendFormValues) => {
    setValues(next);
    setFormError(null);
    requestKey.current = newRequestKey();
    if (submitted) setErrors(validateSend(next, ready).errors ?? {});
  };

  const fillAll = () =>
    change(Object.fromEntries(lines.map((l) => [lineKey(l.item, l.size), String(l.ready)])) as SendFormValues);

  const total = Object.values(values).reduce((s, v) => s + (/^\d+$/.test(v ?? '') ? Number(v) : 0), 0);

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (saving) return;
    setSubmitted(true);
    const result = validateSend(values, ready);
    if (result.errors) {
      setErrors(result.errors);
      const first = lines.find((l) => result.errors.lines?.[lineKey(l.item, l.size)]) ?? lines[0];
      if (first) document.getElementById(`send-${first.item}-${first.size}`)?.focus();
      return;
    }
    setErrors({});
    setSaving(true);
    try {
      await api.transferPieces(productCode, 'cutting', result.entries, requestKey.current);
      onSaved(result.entries.reduce((s, e) => s + e.qty, 0));
    } catch (e) {
      setFormError(e);
      setSaving(false);
    }
  };

  return (
    <Drawer
      open={open}
      onClose={saving ? () => undefined : onClose}
      title={t('Send to Stitching · {code}', { code: productCode })}
      description={t('Enter how many cut pieces go to Stitching now. Stitching then marks them as received.')}
      footer={
        <>
          <Button onClick={onClose} disabled={saving}>
            {t('Cancel')}
          </Button>
          <Button variant="primary" type="submit" form="send-form" disabled={saving}>
            {saving ? t('Saving…') : total > 0 ? t('Send {n} pieces', { n: formatNumber(total) }) : t('Send pieces')}
          </Button>
        </>
      }
    >
      <form id="send-form" noValidate onSubmit={handleSubmit} className="flex flex-col gap-4">
        <div className="flex items-center justify-between gap-3">
          <p className="text-label text-ink-muted">
            {t('{n} pieces ready to send', { n: formatNumber(lines.reduce((s, l) => s + l.ready, 0)) })}
          </p>
          <Button size="sm" onClick={fillAll}>
            {t('Send all ready')}
          </Button>
        </div>
        {errors.form && (
          <p role="alert" className="rounded-md bg-danger-50 px-3 py-2 text-label text-danger">
            {tm(t, errors.form)}
          </p>
        )}
        <Table label={t('Pieces to send')}>
          <THead>
            <tr>
              <TH>{t('Item')}</TH>
              <TH>{t('Size')}</TH>
              <TH className="text-right">{t('Ready')}</TH>
              <TH className="text-right">{t('Send now')}</TH>
            </tr>
          </THead>
          <TBody>
            {lines.map((l) => {
              const key = lineKey(l.item, l.size);
              const id = `send-${l.item}-${l.size}`;
              const err = tm(t, errors.lines?.[key]);
              return (
                <TR key={key} className="align-top">
                  <TD>{t(l.item)}</TD>
                  <TD>{l.size}</TD>
                  <TD className="tabular text-right">{formatNumber(l.ready)}</TD>
                  <TD className="text-right">
                    <Input
                      id={id}
                      inputMode="numeric"
                      autoComplete="off"
                      placeholder="0"
                      value={values[key] ?? ''}
                      invalid={Boolean(err)}
                      aria-label={t('{item} {size}: pieces to send', { item: t(l.item), size: l.size })}
                      aria-describedby={err ? `${id}-error` : undefined}
                      className="tabular ml-auto w-24 text-right"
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
