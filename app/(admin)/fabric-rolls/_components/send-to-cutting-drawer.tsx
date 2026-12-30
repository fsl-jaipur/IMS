'use client';

import { useMemo, useRef, useState, type FormEvent } from 'react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Drawer } from '@/components/ui/drawer';
import { Field, Input, describedBy } from '@/components/ui/field';
import { useApiData } from '@/hooks/use-api-data';
import { api, errorMessage } from '@/lib/api';
import { useAuthStore } from '@/lib/auth-store';
import { FABRICS } from '@/lib/constants';
import { bundleAvailable, bundleSent, bundleUnit, fabricKey, validateSendToCutting, type Msg, type SendErrors } from '@/lib/fabric';
import { formatQuantity } from '@/lib/format';
import { useT } from '@/lib/i18n';
import { canSeeHistory } from '@/lib/logic';
import type { Fabric, Unit } from '@/lib/types';
import { CuttingTransfers } from './cutting-transfers';
import { newRequestKey } from './receive-fabric-drawer';
import { Loader } from '@/components/ui/loader';

interface SendToCuttingDrawerProps {
  open: boolean;
  productCode: string;
  onClose: () => void;
  onSaved: (productCode: string, lines: number) => void;
}

/** Give raw material from the store to the Cutting department: one quantity per component. */
export const SendToCuttingDrawer = ({ open, productCode, onClose, onSaved }: SendToCuttingDrawerProps) => {
  const t = useT();
  const showLog = canSeeHistory(useAuthStore((s) => s.user?.role));
  const { data, error, loading } = useApiData(() => api.rawMaterial(productCode), [productCode]);
  const [values, setValues] = useState<Partial<Record<Fabric, string>>>({});
  const [errors, setErrors] = useState<SendErrors>({});
  const [formError, setFormError] = useState<unknown>(null);
  const [saving, setSaving] = useState(false);
  const requestKey = useRef(newRequestKey());
  const msg = (m?: Msg) => (m ? t(m.key, m.vars) : undefined);

  const items = useMemo(() => data?.fabrics ?? [], [data]);
  /** Each component's bundle: its unit and how much can still be sent. */
  const bundles = useMemo(() => {
    const map: Partial<Record<Fabric, { unit: Unit; available: number; sent: number; stock: number; finished: boolean }>> = {};
    for (const b of data?.rawMaterials ?? [])
      if (items.includes(b.item)) {
        const finished = Boolean(b.cuttingFinishedAt);
        map[b.item] = { unit: bundleUnit(b), available: finished ? 0 : bundleAvailable(b), sent: bundleSent(b), stock: Number(b.movedToStock ?? 0), finished };
      }
    return map;
  }, [data, items]);
  const nothingToSend = data !== null && items.every((i) => !bundles[i] || bundles[i]!.available <= 0);

  const setValue = (item: Fabric, v: string) => {
    setValues((prev) => ({ ...prev, [item]: v.replace(',', '.') }));
    setErrors({});
    setFormError(null);
    requestKey.current = newRequestKey();
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (saving || !data) return;
    const result = validateSendToCutting(values, bundles);
    if (result.errors) {
      setErrors(result.errors);
      const first = FABRICS.find((i) => result.errors.items?.[i]) ?? items.find((i) => (bundles[i]?.available ?? 0) > 0);
      if (first) document.getElementById(`send-${fabricKey(first)}`)?.focus();
      return;
    }
    setSaving(true);
    try {
      await api.sendToCutting(productCode, result.data, requestKey.current);
      onSaved(productCode, result.data.length);
    } catch (e) {
      setFormError(e);
      setSaving(false);
    }
  };

  return (
    <Drawer
      open={open}
      onClose={saving ? () => undefined : onClose}
      title={t('Send to Cutting — {code}', { code: productCode })}
      description={t('Give raw material from the store to the Cutting department. Enter how much of each fabric goes.')}
      footer={
        <>
          <Button onClick={onClose} disabled={saving}>
            {t('Cancel')}
          </Button>
          <Button variant="primary" type="submit" form="send-form" loading={saving} disabled={!data || nothingToSend}>
            {saving ? t('Saving…') : t('Send to Cutting')}
          </Button>
        </>
      }
    >
      {loading ? (
        <Loader className="h-40 rounded-md bg-surface-100" />
      ) : error || !data ? (
        <p role="alert" className="rounded-md bg-danger-50 px-3 py-2 text-label text-danger">
          {error ?? t('Product not found.')}
        </p>
      ) : (
        <div className="flex flex-col gap-6">
          <form id="send-form" noValidate onSubmit={handleSubmit} className="flex flex-col gap-4">
            {errors.form && (
              <p role="alert" className="rounded-md bg-danger-50 px-3 py-2 text-label text-danger">
                {msg(errors.form)}
              </p>
            )}
            {items.map((item) => {
              const b = bundles[item];
              const id = `send-${fabricKey(item)}`;
              const e = msg(errors.items?.[item]);
              return (
                <fieldset key={item} className="rounded-lg border border-border p-4">
                  <legend className="flex items-center gap-2 px-1 text-heading text-ink">
                    {t(item)}
                    {b?.finished ? (
                      <Badge tone="ok">{t('Cutting finished')}</Badge>
                    ) : b ? (
                      <Badge tone={b.available > 0 ? 'fabric' : 'muted'}>
                        {t('{q} available', { q: formatQuantity(b.available, b.unit) })}
                      </Badge>
                    ) : (
                      <Badge tone="muted">{t('Not received')}</Badge>
                    )}
                  </legend>
                  {!b ? (
                    <p className="text-caption text-ink-muted">{t('Receive this component first.')}</p>
                  ) : b.finished ? (
                    <p className="text-caption text-ink-muted">{t('Its leftover went to stock, so no more can be sent to Cutting.')}</p>
                  ) : b.available <= 0 && b.stock > 0 ? (
                    <p className="text-caption text-ink-muted">
                      {t('Nothing left in the store: {sent} sent, {stock} put in stock.', { sent: formatQuantity(b.sent, b.unit), stock: formatQuantity(b.stock, b.unit) })}
                    </p>
                  ) : b.available <= 0 ? (
                    <p className="text-caption text-ink-muted">
                      {t('All of it is already with Cutting ({q} sent).', { q: formatQuantity(b.sent, b.unit) })}
                    </p>
                  ) : (
                    <Field
                      id={id}
                      label={b.unit === 'PIECES' ? t('Pieces to send') : t('Meters to send')}
                      help={b.sent > 0 ? t('{q} sent before.', { q: formatQuantity(b.sent, b.unit) }) : undefined}
                      error={e}
                    >
                      <div className="flex items-center gap-2">
                        <Input
                          id={id}
                          inputMode={b.unit === 'PIECES' ? 'numeric' : 'decimal'}
                          autoComplete="off"
                          placeholder="0"
                          className="w-40"
                          value={values[item] ?? ''}
                          invalid={Boolean(e)}
                          aria-describedby={describedBy(id, b.sent > 0, e)}
                          onChange={(ev) => setValue(item, ev.target.value)}
                        />
                        <Button size="sm" variant="ghost" onClick={() => setValue(item, String(b.available))}>
                          {t('Send all')}
                        </Button>
                      </div>
                    </Field>
                  )}
                </fieldset>
              );
            })}
            {formError !== null && (
              <p role="alert" className="rounded-md bg-danger-50 px-3 py-2 text-label text-danger">
                {errorMessage(formError)}
              </p>
            )}
          </form>

          {showLog && <CuttingTransfers productCode={productCode} headingId="send-history-title" />}
        </div>
      )}
    </Drawer>
  );
};
