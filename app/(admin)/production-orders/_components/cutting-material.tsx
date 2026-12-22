'use client';

import { useMemo, useRef, useState, type FormEvent } from 'react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardHeader } from '@/components/ui/card';
import { Drawer } from '@/components/ui/drawer';
import { Field, Input, describedBy } from '@/components/ui/field';
import { api, errorMessage } from '@/lib/api';
import { cn } from '@/lib/cn';
import { FABRICS, LINING_OF } from '@/lib/constants';
import { bundleSent, bundleUnit, fabricKey, validateCuttingReceive, type SendErrors } from '@/lib/fabric';
import { formatDateTime, formatQuantity } from '@/lib/format';
import { useT } from '@/lib/i18n';
import type { Bundle, CuttingFabricBalance, CuttingReceipt, Fabric } from '@/lib/types';
import { newRequestKey, tm } from './msg';

export type Balances = Partial<Record<Fabric, CuttingFabricBalance>>;

/** Balances by fabric, in screen order. */
export const balancesByFabric = (fabric: CuttingFabricBalance[]): Balances =>
  Object.fromEntries(fabric.map((f) => [f.item, f])) as Balances;

interface CuttingMaterialCardProps {
  /** Fabrics this product takes (lining included). */
  fabrics: Fabric[];
  /** Bundles sent to Cutting, for the fallback when the backend has no receive step. */
  bundles: Partial<Record<Fabric, Bundle>>;
  /** Sent / received / not yet received per fabric; null while loading or when the backend has none. */
  balances: Balances | null;
}

/** What the Raw material department sent to Cutting, and how much of it Cutting has accepted. */
/** The "Receive material" button is in the product header, with the other Cutting actions. */
export const CuttingMaterialCard = ({ fabrics, bundles, balances }: CuttingMaterialCardProps) => {
  const t = useT();
  const waiting = balances ? fabrics.filter((f) => (balances[f]?.notYetReceived ?? 0) > 0) : [];

  return (
    <Card className="mb-6">
      <CardHeader
        title={t('Material with Cutting')}
        subtitle={
          balances
            ? waiting.length > 0
              ? t('Sent by the Raw material department. Receive it when it reaches Cutting.')
              : t('Sent by the Raw material department, per fabric')
            : t('Sent by the Raw material department, per component')
        }
      />
      <ul className="grid gap-4 px-4 pb-5 pt-3 sm:grid-cols-3 sm:px-6 xl:grid-cols-5">
        {fabrics.map((f) => {
          const bal = balances?.[f];
          const b = bundles[f];
          return (
            <li key={f} className="min-w-0">
              <p className="text-label text-ink">{t(f)}</p>
              {LINING_OF[f] && <p className="text-caption text-ink-muted">{t('Cut with the {item} set', { item: t(LINING_OF[f]!) })}</p>}
              {bal && bal.sent > 0 ? (
                <dl className="mt-1 grid grid-cols-[auto_1fr] gap-x-3 gap-y-0.5 text-caption">
                  <dt className="text-ink-muted">{t('Sent')}</dt>
                  <dd className="tabular text-ink">{formatQuantity(bal.sent, bal.unit)}</dd>
                  <dt className="text-ink-muted">{t('Received')}</dt>
                  <dd className="tabular text-ink">{formatQuantity(bal.received, bal.unit)}</dd>
                  {bal.notYetReceived > 0 && (
                    <>
                      <dt className="text-warning">{t('Not received yet')}</dt>
                      <dd className="tabular font-semibold text-warning">{formatQuantity(bal.notYetReceived, bal.unit)}</dd>
                    </>
                  )}
                </dl>
              ) : !balances && b ? (
                // No receive step on this backend: show what was sent.
                <p className="tabular mt-0.5 text-body text-ink">
                  {formatQuantity(b.sentToCutting === undefined ? b.receivedMeters : bundleSent(b), bundleUnit(b))}
                </p>
              ) : (
                <p className="mt-0.5 text-caption text-ink-muted">{t('Nothing sent yet')}</p>
              )}
            </li>
          );
        })}
      </ul>
    </Card>
  );
};

interface ReceiveAtCuttingDrawerProps {
  open: boolean;
  productCode: string;
  fabrics: Fabric[];
  balances: Balances;
  receipts: CuttingReceipt[];
  onClose: () => void;
  onSaved: (lines: number) => void;
}

/** Cutting accepts the fabric the store sent: one quantity per fabric, up to what has not been received yet. */
export const ReceiveAtCuttingDrawer = ({ open, productCode, fabrics, balances, receipts, onClose, onSaved }: ReceiveAtCuttingDrawerProps) => {
  const t = useT();
  const [values, setValues] = useState<Partial<Record<Fabric, string>>>({});
  const [errors, setErrors] = useState<SendErrors>({});
  const [formError, setFormError] = useState<unknown>(null);
  const [saving, setSaving] = useState(false);
  const requestKey = useRef(newRequestKey());

  const waiting = useMemo(() => fabrics.filter((f) => (balances[f]?.notYetReceived ?? 0) > 0), [fabrics, balances]);
  const recent = useMemo(() => [...receipts].sort((a, b) => b.receivedAt.localeCompare(a.receivedAt)).slice(0, 10), [receipts]);

  const setValue = (f: Fabric, v: string) => {
    setValues((prev) => ({ ...prev, [f]: v.replace(',', '.').trim() }));
    setErrors({});
    setFormError(null);
    requestKey.current = newRequestKey();
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (saving) return;
    const result = validateCuttingReceive(values, balances);
    if (result.errors) {
      setErrors(result.errors);
      const first = FABRICS.find((f) => result.errors.items?.[f]) ?? waiting[0];
      if (first) document.getElementById(`cut-receive-${fabricKey(first)}`)?.focus();
      return;
    }
    setSaving(true);
    try {
      await api.receiveAtCutting(productCode, result.data, requestKey.current);
      onSaved(result.data.length);
    } catch (e) {
      setFormError(e);
      setSaving(false);
    }
  };

  return (
    <Drawer
      open={open}
      onClose={saving ? () => undefined : onClose}
      title={t('Receive material — {code}', { code: productCode })}
      description={t('Enter how much of each fabric reached Cutting. It cannot be more than was sent.')}
      footer={
        <>
          <Button onClick={onClose} disabled={saving}>
            {t('Cancel')}
          </Button>
          <Button variant="primary" type="submit" form="cut-receive-form" loading={saving} disabled={waiting.length === 0}>
            {saving ? t('Saving…') : t('Receive material')}
          </Button>
        </>
      }
    >
      <div className="flex flex-col gap-6">
        <form id="cut-receive-form" noValidate onSubmit={handleSubmit} className="flex flex-col gap-4">
          {errors.form && (
            <p role="alert" className="rounded-md bg-danger-50 px-3 py-2 text-label text-danger">
              {tm(t, errors.form)}
            </p>
          )}
          {waiting.length === 0 && (
            <p className="rounded-md bg-surface-100 px-3 py-2 text-label text-ink-muted">{t('Everything sent to Cutting has been received.')}</p>
          )}
          {waiting.map((f) => {
            const b = balances[f]!;
            const id = `cut-receive-${fabricKey(f)}`;
            const e = tm(t, errors.items?.[f]);
            return (
              <fieldset key={f} className="rounded-lg border border-border p-4">
                <legend className="flex flex-wrap items-center gap-2 px-1 text-heading text-ink">
                  {t(f)}
                  <Badge tone="warn">{t('{q} not received yet', { q: formatQuantity(b.notYetReceived, b.unit) })}</Badge>
                </legend>
                <Field
                  id={id}
                  label={b.unit === 'PIECES' ? t('Pieces received') : t('Meters received')}
                  help={t('{sent} sent, {received} received so far.', {
                    sent: formatQuantity(b.sent, b.unit),
                    received: formatQuantity(b.received, b.unit),
                  })}
                  error={e}
                >
                  <div className="flex items-center gap-2">
                    <Input
                      id={id}
                      inputMode={b.unit === 'PIECES' ? 'numeric' : 'decimal'}
                      autoComplete="off"
                      placeholder="0"
                      className="tabular w-40"
                      value={values[f] ?? ''}
                      invalid={Boolean(e)}
                      aria-describedby={describedBy(id, true, e)}
                      onChange={(ev) => setValue(f, ev.target.value)}
                    />
                    <Button size="sm" variant="ghost" onClick={() => setValue(f, String(b.notYetReceived))}>
                      {t('Receive all')}
                    </Button>
                  </div>
                </Field>
              </fieldset>
            );
          })}
          {formError !== null && (
            <p role="alert" className="rounded-md bg-danger-50 px-3 py-2 text-label text-danger">
              {errorMessage(formError)}
            </p>
          )}
        </form>

        {recent.length > 0 && (
          <section aria-labelledby="cut-receipts-title">
            <h3 id="cut-receipts-title" className="text-heading text-ink">
              {t('Received before')}
            </h3>
            <ul className="mt-2 divide-y divide-border rounded-md border border-border">
              {recent.map((r) => (
                <li key={r.id} className={cn('flex flex-wrap items-baseline justify-between gap-2 px-3 py-2 text-label')}>
                  <span className="text-ink">
                    {t(r.item)} · <span className="tabular">{formatQuantity(r.quantity, r.unit)}</span>
                  </span>
                  <span className="text-caption text-ink-muted">
                    {formatDateTime(r.receivedAt)}
                    {r.receivedBy ? ` · ${r.receivedBy}` : ''}
                  </span>
                </li>
              ))}
            </ul>
          </section>
        )}
      </div>
    </Drawer>
  );
};
