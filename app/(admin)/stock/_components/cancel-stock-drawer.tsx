'use client';

import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Drawer } from '@/components/ui/drawer';
import { api, errorMessage } from '@/lib/api';
import { formatQuantity, formatReportDate } from '@/lib/format';
import { useT } from '@/lib/i18n';
import { stockCode, type StockEntry } from '@/lib/stock';

interface CancelStockDrawerProps {
  open: boolean;
  entry: StockEntry;
  onClose: () => void;
  onCancelled: () => void;
}

/** Asks before a stock entry is undone. Only for an entry nothing was given away from. */
export const CancelStockDrawer = ({ open, entry, onClose, onCancelled }: CancelStockDrawerProps) => {
  const t = useT();
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<unknown>(null);
  const cancel = async () => {
    if (saving) return;
    setSaving(true);
    setError(null);
    try {
      await api.cancelStockEntry(entry.stockEntryId);
      onCancelled();
    } catch (e) {
      setError(e);
      setSaving(false);
    }
  };
  return (
    <Drawer
      open={open}
      onClose={saving ? () => undefined : onClose}
      title={t('Take out of stock · {code}', { code: stockCode(entry) })}
      description={
        entry.source === 'DIRECT'
          ? t('This purchase is removed, as if it was never added.')
          : entry.source === 'CUTTING'
          ? t('The fabric goes back to Cutting, and cutting of it opens again.')
          : t('The fabric goes back to the raw material store and can be sent to Cutting again.')
      }
      footer={
        <>
          <Button onClick={onClose} disabled={saving}>
            {t('Keep it')}
          </Button>
          <Button variant="danger" loading={saving} onClick={() => void cancel()}>
            {t('Take out of stock')}
          </Button>
        </>
      }
    >
      <p className="text-title text-ink">
        {t(entry.item)} · <span className="tabular">{formatQuantity(entry.available, entry.unit)}</span>
      </p>
      <p className="mt-1 text-label text-ink-muted">
        {formatReportDate(entry.date, false)}
        {entry.addedBy && ` · ${entry.addedBy}`}
      </p>
      {error !== null && (
        <p role="alert" className="mt-4 rounded-md bg-danger-50 px-3 py-2 text-label text-danger">
          {errorMessage(error)}
        </p>
      )}
    </Drawer>
  );
};
