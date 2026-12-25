'use client';

import { Plus, Trash2 } from 'lucide-react';
import { useRef, useState, type FormEvent } from 'react';
import { Button } from '@/components/ui/button';
import { Drawer } from '@/components/ui/drawer';
import { Field, Input, Select, describedBy } from '@/components/ui/field';
import { IconButton } from '@/components/ui/icon-button';
import { api, errorMessage } from '@/lib/api';
import { lineKey, type LineKey } from '@/lib/cutting';
import { validateRejectLines, type RejectErrors, type RejectLine } from '@/lib/departments';
import { formatNumber } from '@/lib/format';
import { useT } from '@/lib/i18n';
import type { Item, Size } from '@/lib/types';
import { newRequestKey, tm } from './msg';

interface RejectPiecesDrawerProps {
  open: boolean;
  /** cutting (pieces that came back) | stitching | job-work | finishing */
  path: string;
  productCode: string;
  /** Lines with pieces that can be rejected (not with a worker / waiting), in screen order. size null = Dupatta. */
  lines: { item: Item; size: Size | null; max: number }[];
  onClose: () => void;
  onSaved: (pieces: number) => void;
}

let nextId = 1;
const newLine = (line: LineKey | '' = ''): RejectLine => ({ id: nextId++, line, qty: '', reason: '' });

/** Reject pieces in a department, each line with a reason. */
export const RejectPiecesDrawer = ({ open, path, productCode, lines: limits, onClose, onSaved }: RejectPiecesDrawerProps) => {
  const t = useT();
  const [lines, setLines] = useState<RejectLine[]>(() => [newLine(limits.length === 1 ? lineKey(limits[0].item, limits[0].size) : '')]);
  const [errors, setErrors] = useState<RejectErrors>({});
  const [formError, setFormError] = useState<unknown>(null);
  const [submitted, setSubmitted] = useState(false);
  const [saving, setSaving] = useState(false);
  const requestKey = useRef(newRequestKey());

  const label = (l: { item: Item; size: Size | null }) => (l.size ? `${t(l.item)} ${l.size}` : t(l.item));

  const change = (next: RejectLine[]) => {
    setLines(next);
    setFormError(null);
    requestKey.current = newRequestKey();
    if (submitted) setErrors(validateRejectLines(next, limits).errors ?? {});
  };
  const set = (id: number, patch: Partial<RejectLine>) => change(lines.map((l) => (l.id === id ? { ...l, ...patch } : l)));

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (saving) return;
    setSubmitted(true);
    const result = validateRejectLines(lines, limits);
    if (result.errors) {
      setErrors(result.errors);
      for (const l of lines) {
        const e = result.errors.rejects?.[l.id];
        const k = e && (['line', 'qty', 'reason'] as const).find((x) => e[x]);
        if (k) {
          document.getElementById(`dreject-${l.id}-${k}`)?.focus();
          break;
        }
      }
      return;
    }
    setErrors({});
    setSaving(true);
    try {
      await api.rejectPieces(productCode, path, result.entries, requestKey.current);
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
      title={t('Reject pieces · {code}', { code: productCode })}
      description={
        path === 'cutting'
          ? t('For pieces that came back to Cutting. Each line needs a reason.')
          : path === 'finishing'
            ? t('For pieces waiting in Finishing. Each line needs a reason.')
            : t('For pieces not given to a worker. Pieces a worker spoiled are rejected on their assignment.')
      }
      footer={
        <>
          <Button onClick={onClose} disabled={saving}>
            {t('Cancel')}
          </Button>
          <Button variant="primary" type="submit" form="reject-form" disabled={saving}>
            {saving ? t('Saving…') : t('Save rejection')}
          </Button>
        </>
      }
    >
      <form id="reject-form" noValidate onSubmit={handleSubmit} className="flex flex-col gap-4">
        {errors.form && (
          <p role="alert" className="rounded-md bg-danger-50 px-3 py-2 text-label text-danger">
            {tm(t, errors.form)}
          </p>
        )}
        <ul className="flex flex-col gap-4">
          {lines.map((l, index) => {
            const e = errors.rejects?.[l.id] ?? {};
            const id = (k: string) => `dreject-${l.id}-${k}`;
            const available = l.line ? (limits.find((x) => lineKey(x.item, x.size) === l.line)?.max ?? null) : null;
            return (
              <li key={l.id} className="rounded-md border border-border p-3">
                <div className="mb-2 flex items-center justify-between">
                  <p className="text-label text-ink">{t('Rejected line {n}', { n: index + 1 })}</p>
                  {lines.length > 1 && (
                    <IconButton label={t('Remove line {n}', { n: index + 1 })} variant="danger" onClick={() => change(lines.filter((x) => x.id !== l.id))}>
                      <Trash2 size={16} strokeWidth={1.8} />
                    </IconButton>
                  )}
                </div>
                <div className="grid grid-cols-[minmax(0,2fr)_minmax(0,1fr)] gap-2">
                  <Field id={id('line')} label={t('Item and size')} error={tm(t, e.line)}>
                    <Select
                      id={id('line')}
                      value={l.line}
                      invalid={Boolean(e.line)}
                      aria-describedby={describedBy(id('line'), undefined, tm(t, e.line))}
                      onChange={(ev) => set(l.id, { line: ev.target.value })}
                    >
                      <option value="">{t('Choose')}</option>
                      {limits.map((x) => (
                        <option key={lineKey(x.item, x.size)} value={lineKey(x.item, x.size)}>
                          {label(x)}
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
                      value={l.qty}
                      invalid={Boolean(e.qty)}
                      aria-describedby={describedBy(id('qty'), undefined, tm(t, e.qty))}
                      className="tabular"
                      onChange={(ev) => set(l.id, { qty: ev.target.value.trim() })}
                    />
                  </Field>
                </div>
                {available !== null && !e.qty && (
                  <p className="mt-1 text-caption text-ink-muted">{t('{n} can be rejected', { n: formatNumber(available) })}</p>
                )}
                <div className="mt-2">
                  <Field id={id('reason')} label={t('Reason')} required error={tm(t, e.reason)}>
                    <Input
                      id={id('reason')}
                      autoComplete="off"
                      maxLength={500}
                      placeholder={t('e.g. Stain, wrong stitch, torn')}
                      value={l.reason}
                      invalid={Boolean(e.reason)}
                      aria-required="true"
                      aria-describedby={describedBy(id('reason'), undefined, tm(t, e.reason))}
                      onChange={(ev) => set(l.id, { reason: ev.target.value })}
                    />
                  </Field>
                </div>
              </li>
            );
          })}
        </ul>
        <Button size="sm" className="self-start" onClick={() => change([...lines, newLine()])} disabled={lines.length >= limits.length}>
          <Plus aria-hidden size={16} strokeWidth={1.8} />
          {t('Add another line')}
        </Button>
        {formError !== null && (
          <p role="alert" className="rounded-md bg-danger-50 px-3 py-2 text-label text-danger">
            {errorMessage(formError)}
          </p>
        )}
      </form>
    </Drawer>
  );
};
