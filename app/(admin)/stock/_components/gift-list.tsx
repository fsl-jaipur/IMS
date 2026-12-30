'use client';

import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Field, Input } from '@/components/ui/field';
import { api, errorMessage } from '@/lib/api';
import { formatDateTime, formatQuantity } from '@/lib/format';
import { t as tNow, useT } from '@/lib/i18n';
import type { StockGift } from '@/lib/stock';
import { toast } from '@/lib/toast-store';

interface GiftListProps {
  title: string;
  /** Makes the ids on the page unique. */
  id: string;
  gifts: StockGift[];
  /** The gifts went to `product` (→), or came from it (←). */
  direction: 'to' | 'from';
  /** Shown first; the rest opens with a button. */
  limit?: number;
  onCancelled: () => void;
}

/** Stock given to a product, newest first. It can be taken back while the fabric is still in that product's store. */
export const GiftList = ({ title, id, gifts, direction, limit = 10, onCancelled }: GiftListProps) => {
  const t = useT();
  const [all, setAll] = useState(false);
  const [asking, setAsking] = useState<string | null>(null);
  if (gifts.length === 0) return null;
  return (
    <section aria-labelledby={`${id}-title`}>
      <h3 id={`${id}-title`} className="text-heading text-ink">
        {title}
      </h3>
      <ul className="mt-2 divide-y divide-border rounded-md border border-border">
        {(all ? gifts : gifts.slice(0, limit)).map((g) => (
          <li key={`${g.id}-${g.item}`} className="px-3 py-2 text-label">
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <p className="text-ink">
                  {t(g.item)} · <span className="tabular">{formatQuantity(g.quantity, g.unit)}</span> {direction === 'to' ? '→' : '←'} {g.product ?? t('Purchased')}
                </p>
                <p className="break-words text-caption font-normal text-ink-muted">
                  {formatDateTime(g.at)}
                  {g.by && ` · ${g.by}`}
                  {g.note && ` · ${g.note}`}
                </p>
                {g.canCancel === false && (
                  <p className="text-caption font-normal text-ink-muted">{t('Already out of the product’s store, so it cannot be cancelled.')}</p>
                )}
              </div>
              {g.canCancel && asking !== g.id && (
                <Button
                  size="sm"
                  variant="ghost"
                  className="!text-danger"
                  aria-label={t('Cancel {amount} {item}', { amount: formatQuantity(g.quantity, g.unit), item: t(g.item) })}
                  onClick={() => setAsking(g.id)}
                >
                  {t('Cancel')}
                </Button>
              )}
            </div>
            {asking === g.id && (
              <CancelGift
                gift={g}
                onKeep={() => setAsking(null)}
                onCancelled={() => {
                  setAsking(null);
                  toast(() => tNow('{amount} {item} is back in stock', { amount: formatQuantity(g.quantity, g.unit), item: tNow(g.item) }));
                  onCancelled();
                }}
              />
            )}
          </li>
        ))}
      </ul>
      {!all && gifts.length > limit && (
        <Button size="sm" variant="ghost" className="mt-1" onClick={() => setAll(true)}>
          {t('Show all {n}', { n: gifts.length })}
        </Button>
      )}
    </section>
  );
};

/** Asks once more, with an optional reason. Not a <form>: the list can sit next to one. */
const CancelGift = ({ gift, onKeep, onCancelled }: { gift: StockGift; onKeep: () => void; onCancelled: () => void }) => {
  const t = useT();
  const [reason, setReason] = useState('');
  const [error, setError] = useState<unknown>(null);
  const [saving, setSaving] = useState(false);
  const id = `cancel-gift-${gift.id}`;
  const cancel = async () => {
    if (saving) return;
    setSaving(true);
    setError(null);
    try {
      await api.cancelGift(gift.id, reason.trim());
      onCancelled();
    } catch (e) {
      setError(e);
      setSaving(false);
    }
  };
  return (
    <div className="mt-2 flex flex-col gap-3 rounded-md bg-surface-50 p-3">
      <p className="text-label font-normal text-ink">{t('The fabric leaves the product’s raw material store and goes back to stock.')}</p>
      <Field id={id} label={t('Reason')} optional>
        <Input id={id} autoFocus autoComplete="off" maxLength={500} value={reason} disabled={saving} onChange={(e) => setReason(e.target.value)} />
      </Field>
      {error !== null && (
        <p role="alert" className="rounded-md bg-danger-50 px-3 py-2 text-label text-danger">
          {errorMessage(error)}
        </p>
      )}
      <div className="flex flex-wrap gap-2">
        <Button size="sm" variant="danger" loading={saving} onClick={() => void cancel()}>
          {t('Take it back')}
        </Button>
        <Button size="sm" disabled={saving} onClick={onKeep}>
          {t('Keep it')}
        </Button>
      </div>
    </div>
  );
};
