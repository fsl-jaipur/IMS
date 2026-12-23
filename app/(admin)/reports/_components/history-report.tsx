'use client';

import { CloudOff, History, RefreshCw, Search, Shirt } from 'lucide-react';
import { useMemo, useState } from 'react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardHeader } from '@/components/ui/card';
import { EmptyState } from '@/components/ui/empty-state';
import { Input } from '@/components/ui/field';
import { useApiData } from '@/hooks/use-api-data';
import { api } from '@/lib/api';
import { formatDateTime, formatMeters, formatNumber } from '@/lib/format';
import { tn, useT } from '@/lib/i18n';
import { byDepartment, departmentCounts, historyAction, searchHistory, type DeptFilter } from '@/lib/reports';
import { DepartmentChips, ProductSelect } from './report-filters';
import { Loader } from '@/components/ui/loader';

/** The most entries the backend returns for one product. */
const HISTORY_LIMIT = 1000;

interface HistoryReportProps {
  codes: string[];
  productsLoading: boolean;
  productsError: string | null;
  reloadProducts: () => Promise<void>;
  productCode: string | null;
  onProductChange: (code: string | null) => void;
}

export const HistoryReport = ({
  codes,
  productsLoading,
  productsError,
  reloadProducts,
  productCode,
  onProductChange,
}: HistoryReportProps) => {
  const t = useT();
  const [dept, setDept] = useState<DeptFilter>('All');
  const [query, setQuery] = useState('');

  const { data, error, loading, reload } = useApiData(
    () => (productCode ? api.history(productCode, HISTORY_LIMIT) : Promise.resolve(null)),
    [productCode],
  );

  const all = useMemo(() => data ?? [], [data]);
  const counts = useMemo(() => departmentCounts(all), [all]);
  const rows = useMemo(() => searchHistory(byDepartment(all, dept), query), [all, dept, query]);
  const filtered = dept !== 'All' || query.trim() !== '';

  const clear = () => {
    setDept('All');
    setQuery('');
  };

  if (productsError && codes.length === 0) {
    return (
      <Card>
        <EmptyState
          icon={<CloudOff size={20} strokeWidth={1.8} />}
          title={t('Could not load products')}
          message={productsError}
          action={
            <Button onClick={reloadProducts}>
              <RefreshCw aria-hidden size={16} strokeWidth={1.8} />
              {t('Try again')}
            </Button>
          }
        />
      </Card>
    );
  }

  return (
    <>
      <Card className="mb-6 p-4 sm:p-6">
        <div className="flex flex-wrap items-end gap-4">
          <ProductSelect id="hist-product" codes={codes} value={productCode} onChange={onProductChange} allowAll={false} />
          <div className="flex flex-col gap-1.5">
            <label htmlFor="hist-search" className="text-label text-ink">
              {t('Search')}
            </label>
            <div className="relative">
              <Search
                aria-hidden
                size={16}
                strokeWidth={1.8}
                className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-ink-muted"
              />
              <Input
                id="hist-search"
                type="search"
                placeholder={t('Worker, reason, size…')}
                className="w-64 max-w-full pl-9"
                value={query}
                disabled={!productCode}
                onChange={(e) => setQuery(e.target.value)}
              />
            </div>
          </div>
          {filtered && (
            <Button variant="ghost" onClick={clear}>
              {t('Clear filters')}
            </Button>
          )}
          {productCode && (
            <Button className="ml-auto" onClick={reload}>
              <RefreshCw aria-hidden size={16} strokeWidth={1.8} />
              {t('Refresh')}
            </Button>
          )}
        </div>
        {productCode && (
          <div className="mt-4">
            <DepartmentChips value={dept} onChange={setDept} counts={counts} />
          </div>
        )}
      </Card>

      {!productCode ? (
        <Card>
          <EmptyState
            icon={<Shirt size={20} strokeWidth={1.8} />}
            title={productsLoading ? t('Loading…') : codes.length === 0 ? t('No products yet') : t('Choose a product')}
            message={
              codes.length === 0 && !productsLoading
                ? t('Products appear here once they are added.')
                : t('Pick a Product ID to see everything recorded on it.')
            }
          />
        </Card>
      ) : loading && !data ? (
        <Card>
          <Loader className="py-14" />
        </Card>
      ) : error && !data ? (
        <Card>
          <EmptyState
            icon={<CloudOff size={20} strokeWidth={1.8} />}
            title={t('Could not load the history')}
            message={error}
            action={
              <Button onClick={reload}>
                <RefreshCw aria-hidden size={16} strokeWidth={1.8} />
                {t('Try again')}
              </Button>
            }
          />
        </Card>
      ) : rows.length === 0 ? (
        <Card>
          <EmptyState
            icon={<History size={20} strokeWidth={1.8} />}
            title={filtered ? t('No entries match') : t('No entries yet')}
            message={
              filtered ? t('Try another department or search.') : t('Nothing has been recorded on {code} yet.', { code: productCode })
            }
            action={filtered ? <Button onClick={clear}>{t('Clear filters')}</Button> : undefined}
          />
        </Card>
      ) : (
        <Card>
          <CardHeader
            title={t('History of {code}', { code: productCode })}
            subtitle={
              <>
                {tn(t, rows.length, '{n} entry', '{n} entries', { n: formatNumber(rows.length) })} · {t('Latest first')}
                {all.length >= HISTORY_LIMIT && ` · ${t('Only the latest {n} entries are shown.', { n: formatNumber(HISTORY_LIMIT) })}`}
              </>
            }
          />
          <ul className="mt-2 divide-y divide-border">
            {rows.map((h) => {
              const a = historyAction(h);
              return (
                <li key={h.id} className="flex flex-wrap items-start justify-between gap-2 px-4 py-3 sm:px-6">
                  <div className="min-w-0">
                    <p className="flex flex-wrap items-center gap-2 text-label text-ink">
                      <Badge tone="muted" dot={false}>
                        {t(h.stage)}
                      </Badge>
                      <Badge tone={a.tone}>{t(a.label)}</Badge>
                      {h.part ? `${t(h.part)} ${h.size ?? ''}` : h.item && `${t(h.item)} ${h.size ?? ''}`}
                      {h.qty != null && (
                        <span className="tabular">· {h.part === 'Kali' ? tn(t, h.qty, '{n} set', '{n} sets', { n: formatNumber(h.qty) }) : tn(t, h.qty, '{n} piece', '{n} pieces', { n: formatNumber(h.qty) })}</span>
                      )}
                      {h.meters != null && <span className="tabular">· {formatMeters(h.meters)}</span>}
                      {h.jobWorkTypeName && <span className="text-ink-muted">· {h.jobWorkTypeName}</span>}
                      {h.worker && <span className="text-ink-muted">· {h.worker}</span>}
                    </p>
                    {h.reason && <p className="mt-0.5 text-caption text-danger">{h.reason}</p>}
                  </div>
                  <p className="text-caption text-ink-muted">
                    {formatDateTime(h.at)} · {h.by}
                  </p>
                </li>
              );
            })}
          </ul>
        </Card>
      )}
    </>
  );
};
