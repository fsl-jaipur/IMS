'use client';

import { Pencil } from 'lucide-react';
import { useState } from 'react';
import { IconButton } from '@/components/ui/icon-button';
import { LoadingBlock } from '@/components/ui/spinner';
import { TBody, TD, TH, THead, TR, Table } from '@/components/ui/table';
import { useApiData } from '@/hooks/use-api-data';
import { api } from '@/lib/api';
import { correctionPath } from '@/lib/corrections';
import { formatDateTime, formatQuantity } from '@/lib/format';
import { t as tNow, useT } from '@/lib/i18n';
import { toast } from '@/lib/toast-store';
import type { CuttingTransfer } from '@/lib/types';
import { EditEntryDrawer, type EditTarget } from '../../production-orders/_components/edit-entry-drawer';

interface CuttingTransfersProps {
  productCode: string;
  /** Change it to load the list again (e.g. after a send). */
  reloadKey?: number;
  /** Heading id, so the section can be labelled by it. */
  headingId: string;
  /** Admin and Account manager: correct a send (new quantity; 0 cancels it). */
  canEdit?: boolean;
  /** Called after a correction, so the numbers around the list can reload. */
  onChanged?: () => void;
}

/** Everything sent from the raw material store to Cutting for one product, newest first. */
export const CuttingTransfers = ({ productCode, reloadKey = 0, headingId, canEdit = false, onChanged }: CuttingTransfersProps) => {
  const t = useT();
  const { data, error, loading, reload } = useApiData(() => api.listCuttingTransfers(productCode), [productCode, reloadKey]);
  const [edit, setEdit] = useState<{ target: EditTarget | null; open: boolean; key: number }>({ target: null, open: false, key: 0 });
  const openEdit = (x: CuttingTransfer) =>
    setEdit((e) => ({
      key: e.key + 1,
      open: true,
      target: {
        path: correctionPath('send-to-cutting', productCode, x.id),
        summary: `${t('Sent to Cutting')} · ${t(x.item)} · ${formatDateTime(x.sentAt)}`,
        label: x.unit === 'PIECES' ? 'Pieces' : 'Meters',
        decimals: x.unit !== 'PIECES',
        valueKey: 'quantity',
        current: x.quantity,
      },
    }));

  return (
    <section aria-labelledby={headingId}>
      <h3 id={headingId} className="text-heading text-ink">
        {t('Sent to Cutting')}
      </h3>
      {loading && !data ? (
        <LoadingBlock label={t('Loading')} className="mt-2 h-20 rounded-md bg-surface-100" />
      ) : error ? (
        <p role="alert" className="mt-2 rounded-md bg-danger-50 px-3 py-2 text-label text-danger">
          {error}
        </p>
      ) : !data || data.length === 0 ? (
        <p className="mt-1 text-body text-ink-muted">{t('Nothing sent to Cutting yet.')}</p>
      ) : (
        <Table label={t('Sent to Cutting')} className="mt-2 rounded-md border border-border">
          <THead>
            <tr>
              <TH>{t('When')}</TH>
              <TH>{t('Item')}</TH>
              <TH className="text-right">{t('Quantity')}</TH>
              <TH>{t('By')}</TH>
              {canEdit && (
                <TH>
                  <span className="sr-only">{t('Actions')}</span>
                </TH>
              )}
            </tr>
          </THead>
          <TBody>
            {data.map((x) => (
              <TR key={x.id}>
                <TD className="tabular whitespace-nowrap">{formatDateTime(x.sentAt)}</TD>
                <TD className="text-label">{t(x.item)}</TD>
                <TD className="tabular whitespace-nowrap text-right">{formatQuantity(x.quantity, x.unit)}</TD>
                <TD>
                  <p>{x.sentBy ?? '–'}</p>
                  {x.editedAt && (
                    <p className="text-caption font-normal text-ink-muted">
                      {t('Edited {when} by {name}', { when: formatDateTime(x.editedAt), name: x.editedBy ?? '–' })}
                    </p>
                  )}
                </TD>
                {canEdit && (
                  <TD className="text-right">
                    <IconButton label={t('Edit this entry')} onClick={() => openEdit(x)}>
                      <Pencil size={16} strokeWidth={1.8} />
                    </IconButton>
                  </TD>
                )}
              </TR>
            ))}
          </TBody>
        </Table>
      )}
      {canEdit && (
        <EditEntryDrawer
          key={`edit-${edit.key}`}
          open={edit.open}
          target={edit.target}
          onClose={() => setEdit((e) => ({ ...e, open: false }))}
          onSaved={() => {
            setEdit((e) => ({ ...e, open: false }));
            toast(() => tNow('Entry corrected'));
            void reload();
            onChanged?.();
          }}
        />
      )}
    </section>
  );
};
