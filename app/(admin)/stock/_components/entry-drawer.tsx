'use client';

import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Drawer } from '@/components/ui/drawer';
import { Loader } from '@/components/ui/loader';
import { useApiData } from '@/hooks/use-api-data';
import { api } from '@/lib/api';
import { formatQuantity, formatReportDate } from '@/lib/format';
import { WIDTH_LABEL } from '@/lib/garment';
import { useT } from '@/lib/i18n';
import { SOURCE_LABEL, stockCode, type StockEntry } from '@/lib/stock';
import { GiftList } from './gift-list';

interface EntryDrawerProps {
  open: boolean;
  entry: StockEntry;
  onClose: () => void;
  /** A gift was taken back. */
  onChanged: () => void;
}

/** One stock entry, and the products that got fabric from it. */
export const EntryDrawer = ({ open, entry: row, onClose, onChanged }: EntryDrawerProps) => {
  const t = useT();
  const { data, error, loading, reload } = useApiData(() => api.stockEntry(row.stockEntryId), [row.stockEntryId]);
  const e = data?.entry ?? row;
  const lines: [string, string | null][] = [
    [t('Put in stock'), formatQuantity(e.quantity, e.unit)],
    [t('Given'), formatQuantity(e.given, e.unit)],
    [t('Still in stock'), formatQuantity(e.available, e.unit)],
    [t('Where it came from'), t(SOURCE_LABEL[e.source])],
    [t('Date'), formatReportDate(e.date, false)],
    [t('By'), e.addedBy],
    [t('Note'), e.note],
  ];
  return (
    <Drawer open={open} onClose={onClose} title={`${t('Stock')} · ${stockCode(e)}`} description={e.productName ?? undefined} footer={<Button onClick={onClose}>{t('Close')}</Button>}>
      <div className="flex flex-col gap-6">
        <section>
          <p className="flex flex-wrap items-center gap-2 text-heading text-ink">
            {t(e.item)}
            {e.width && <Badge tone="muted">{t(WIDTH_LABEL[e.width])}</Badge>}
          </p>
          <dl className="mt-2 grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 text-body">
            {lines.map(([label, value]) =>
              value === null ? null : (
                <div key={label} className="contents">
                  <dt className="text-ink-muted">{label}</dt>
                  <dd className="tabular min-w-0 break-words text-ink">{value}</dd>
                </div>
              ),
            )}
          </dl>
        </section>
        {loading ? (
          <Loader className="h-20 rounded-md bg-surface-100" />
        ) : error || !data ? (
          <p role="alert" className="rounded-md bg-danger-50 px-3 py-2 text-label text-danger">
            {error}
          </p>
        ) : data.given.length === 0 ? (
          <p className="text-body text-ink-muted">{t('Nothing of it was given to a product.')}</p>
        ) : (
          <GiftList
            title={t('Given to')}
            id="entry-given"
            gifts={data.given}
            direction="to"
            onCancelled={() => {
              void reload();
              onChanged();
            }}
          />
        )}
      </div>
    </Drawer>
  );
};
