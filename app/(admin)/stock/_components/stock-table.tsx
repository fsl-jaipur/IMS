'use client';

import { Eye, Send, Undo2 } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { IconButton } from '@/components/ui/icon-button';
import { TBody, TD, TH, THead, TR, Table } from '@/components/ui/table';
import { formatQuantity, formatReportDate } from '@/lib/format';
import { WIDTH_LABEL } from '@/lib/garment';
import { useT } from '@/lib/i18n';
import { SOURCE_LABEL, canCancelStock, stockCode, type StockEntry } from '@/lib/stock';

interface StockTableProps {
  entries: StockEntry[];
  onGive: (entry: StockEntry) => void;
  onCancel: (entry: StockEntry) => void;
  /** The entry, and the products that got fabric from it. */
  onShow: (entry: StockEntry) => void;
}

/** One row for each time fabric was put in stock, the latest date first. */
export const StockTable = ({ entries, onGive, onCancel, onShow }: StockTableProps) => {
  const t = useT();
  return (
    <Table label={t('Stock')}>
      <THead>
        <tr>
          <TH>{t('Product')}</TH>
          <TH>{t('Fabric')}</TH>
          <TH className="text-right">{t('In stock')}</TH>
          <TH>{t('Date')}</TH>
          <TH>
            <span className="sr-only">{t('Actions')}</span>
          </TH>
        </tr>
      </THead>
      <TBody>
        {entries.map((e) => (
          <TR key={e.stockEntryId} className="align-top">
            <TD>
              <div className="min-w-[110px]">
                <p className="text-label text-ink">{e.productCode ?? t('Purchased')}</p>
                {/* The number of a purchase: the product that gets it sees it as the bundle number. */}
                {(e.productName || !e.productCode) && <p className="text-caption font-normal text-ink-muted">{e.productName ?? stockCode(e)}</p>}
              </div>
            </TD>
            <TD>
              <div className="flex min-w-[120px] flex-wrap items-center gap-2">
                <span className="text-label text-ink">{t(e.item)}</span>
                {e.width && <Badge tone="muted">{t(WIDTH_LABEL[e.width])}</Badge>}
              </div>
              {e.source !== 'DIRECT' && <p className="text-caption font-normal text-ink-muted">{t(SOURCE_LABEL[e.source])}</p>}
            </TD>
            <TD className="tabular whitespace-nowrap text-right">
              <p className="text-label text-ink">{e.available > 0 ? formatQuantity(e.available, e.unit) : t('All given away')}</p>
              {e.given > 0 && (
                <p className="text-caption font-normal text-ink-muted">
                  {t('{given} of {total} given', { given: formatQuantity(e.given, e.unit), total: formatQuantity(e.quantity, e.unit) })}
                </p>
              )}
            </TD>
            <TD>
              <p className="tabular whitespace-nowrap">{formatReportDate(e.date, false)}</p>
              {e.addedBy && <p className="text-caption font-normal text-ink-muted">{e.addedBy}</p>}
              {e.note && <p className="max-w-[240px] break-words text-caption font-normal text-ink-muted">{e.note}</p>}
            </TD>
            <TD>
              <div className="flex items-center justify-end gap-1">
                {e.given > 0 && (
                  <IconButton label={t('Who got {item} of {code}', { item: t(e.item), code: stockCode(e) })} onClick={() => onShow(e)}>
                    <Eye size={16} strokeWidth={1.8} />
                  </IconButton>
                )}
                {e.available > 0 && (
                  <Button
                    size="sm"
                    variant="primary"
                    onClick={() => onGive(e)}
                    aria-label={t('Give {item} of {code} to another product', { item: t(e.item), code: stockCode(e) })}
                  >
                    <Send aria-hidden size={14} strokeWidth={1.8} />
                    {t('Give')}
                  </Button>
                )}
                {canCancelStock(e) && (
                  <IconButton label={t('Take {item} of {code} out of stock', { item: t(e.item), code: stockCode(e) })} variant="danger" onClick={() => onCancel(e)}>
                    <Undo2 size={16} strokeWidth={1.8} />
                  </IconButton>
                )}
              </div>
            </TD>
          </TR>
        ))}
      </TBody>
    </Table>
  );
};
