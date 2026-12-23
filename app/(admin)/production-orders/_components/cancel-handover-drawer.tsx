'use client';

import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Drawer } from '@/components/ui/drawer';
import { Table, TBody, TD, TH, THead, TR } from '@/components/ui/table';
import { api, errorMessage } from '@/lib/api';
import { formatDateTime, formatNumber } from '@/lib/format';
import { useT } from '@/lib/i18n';
import type { HistoryEntry } from '@/lib/types';

interface CancelHandoverDrawerProps {
  open: boolean;
  productCode: string;
  handoverId: string;
  /** Every line of the handover. */
  entries: HistoryEntry[];
  onClose: () => void;
  onCancelled: () => void;
}

/** Asks before a whole handover is taken back from Stitching: one line alone would break the full sets. */
export const CancelHandoverDrawer = ({ open, productCode, handoverId, entries, onClose, onCancelled }: CancelHandoverDrawerProps) => {
  const t = useT();
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<unknown>(null);
  const cancel = async () => {
    if (saving) return;
    setSaving(true);
    setError(null);
    try {
      await api.cancelHandover(productCode, handoverId);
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
      title={t('Cancel handover · {code}', { code: productCode })}
      description={t('All these pieces come back to Cutting. This works only while Stitching has not received any of them.')}
      footer={
        <>
          <Button onClick={onClose} disabled={saving}>
            {t('Keep it')}
          </Button>
          <Button variant="danger" loading={saving} onClick={() => void cancel()}>
            {t('Cancel handover')}
          </Button>
        </>
      }
    >
      <div className="flex flex-col gap-4">
        {entries[0] && (
          <p className="text-label text-ink-muted">
            {t('Sent to Stitching')} · {formatDateTime(entries[0].at)} · {entries[0].by}
          </p>
        )}
        <Table label={t('Cancel handover')}>
          <THead>
            <tr>
              <TH>{t('Item')}</TH>
              <TH>{t('Size')}</TH>
              <TH className="text-right">{t('Pieces')}</TH>
            </tr>
          </THead>
          <TBody>
            {entries.map((h) => (
              <TR key={h.id}>
                <TD>{h.item ? t(h.item) : '–'}</TD>
                <TD>{h.size ?? <span className="text-ink-muted">–</span>}</TD>
                <TD className="tabular text-right">{formatNumber(h.qty ?? 0)}</TD>
              </TR>
            ))}
          </TBody>
        </Table>
        {error !== null && (
          <p role="alert" className="rounded-md bg-danger-50 px-3 py-2 text-label text-danger">
            {errorMessage(error)}
          </p>
        )}
      </div>
    </Drawer>
  );
};
