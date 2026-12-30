'use client';

import { Pencil } from 'lucide-react';
import { useMemo, useState } from 'react';
import { IconButton } from '@/components/ui/icon-button';
import { TBody, TD, TH, THead, TR, Table } from '@/components/ui/table';
import { useApiData } from '@/hooks/use-api-data';
import { api } from '@/lib/api';
import { correctionPath, isDeliveryEntry, isFromStock } from '@/lib/corrections';
import { bundleUnit } from '@/lib/fabric';
import { formatDateTime, formatQuantity } from '@/lib/format';
import { t as tNow, useT } from '@/lib/i18n';
import { toast } from '@/lib/toast-store';
import type { Bundle, HistoryEntry, Item, Unit } from '@/lib/types';
import { EditEntryDrawer, type EditTarget } from '../../production-orders/_components/edit-entry-drawer';
import { Loader } from '@/components/ui/loader';

interface RawMaterialDeliveriesProps {
  productCode: string;
  /** The product's bundles, for each delivery's unit. */
  bundles: Bundle[];
  headingId: string;
  /** Admin and Account manager: correct a delivery (new quantity; 0 cancels it). */
  canEdit?: boolean;
  /** Called after a correction, so the bundle totals can reload. */
  onChanged?: () => void;
}

/** Every raw material delivery of one product, newest first, from the raw material history. */
export const RawMaterialDeliveries = ({ productCode, bundles, headingId, canEdit = false, onChanged }: RawMaterialDeliveriesProps) => {
  const t = useT();
  const { data, error, loading, reload } = useApiData(() => api.departmentHistory('raw-material', productCode, 500), [productCode]);
  const deliveries = useMemo(() => (data ?? []).filter(isDeliveryEntry), [data]);
  const unitOf = (h: HistoryEntry): Unit => {
    const b = bundles.find((x) => x.item === h.item);
    if (b) return bundleUnit(b);
    return h.qty == null && h.meters != null ? 'METERS' : 'PIECES';
  };
  const quantityOf = (h: HistoryEntry) => Number(h.qty ?? h.meters ?? 0);

  const [edit, setEdit] = useState<{ target: EditTarget | null; open: boolean; key: number }>({ target: null, open: false, key: 0 });
  const openEdit = (h: HistoryEntry) => {
    const unit = unitOf(h);
    setEdit((e) => ({
      key: e.key + 1,
      open: true,
      target: {
        path: correctionPath('raw-material', productCode, h.id),
        summary: `${t('Delivery')} · ${h.item ? t(h.item as Item) : ''} · ${formatDateTime(h.at)}`,
        label: unit === 'PIECES' ? 'Pieces' : 'Meters',
        decimals: unit !== 'PIECES',
        valueKey: 'quantity',
        current: quantityOf(h),
        ...(h.reason ? { reason: h.reason } : {}),
      },
    }));
  };

  return (
    <section aria-labelledby={headingId}>
      <h3 id={headingId} className="text-heading text-ink">
        {t('Deliveries')}
      </h3>
      {loading && !data ? (
        <Loader className="mt-2 h-20 rounded-md bg-surface-100" />
      ) : error ? (
        <p role="alert" className="mt-2 rounded-md bg-danger-50 px-3 py-2 text-label text-danger">
          {error}
        </p>
      ) : deliveries.length === 0 ? (
        <p className="mt-1 text-body text-ink-muted">{t('No deliveries recorded yet.')}</p>
      ) : (
        <Table label={t('Deliveries')} className="mt-2 rounded-md border border-border">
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
            {deliveries.map((h) => (
              <TR key={h.id}>
                <TD className="tabular whitespace-nowrap">{formatDateTime(h.at)}</TD>
                <TD className="text-label">
                  {h.item ? t(h.item) : '–'}
                  {isFromStock(h) && <p className="whitespace-nowrap text-caption font-normal text-ink-muted">{h.bundleNumber}</p>}
                </TD>
                <TD className="tabular whitespace-nowrap text-right">
                  {formatQuantity(quantityOf(h), unitOf(h))}
                  {h.reason && <p className="text-caption font-normal text-danger">{h.reason}</p>}
                </TD>
                <TD>
                  <p>{h.by}</p>
                  {h.editedAt && (
                    <p className="text-caption font-normal text-ink-muted">
                      {t('Edited {when} by {name}', { when: formatDateTime(h.editedAt), name: h.editedBy ?? '–' })}
                    </p>
                  )}
                </TD>
                {canEdit && (
                  <TD className="text-right">
                    {/* Given from stock: taken back there, not corrected here. */}
                    {!isFromStock(h) && (
                      <IconButton label={t('Edit this entry')} onClick={() => openEdit(h)}>
                        <Pencil size={16} strokeWidth={1.8} />
                      </IconButton>
                    )}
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
