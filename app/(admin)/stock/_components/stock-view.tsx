'use client';

import { Boxes, CloudOff, PackagePlus, PackageSearch, Search } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { PageHeader } from '@/components/admin/page-header';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Chip } from '@/components/ui/chip';
import { EmptyState } from '@/components/ui/empty-state';
import { Checkbox, Input, Select } from '@/components/ui/field';
import { Loader } from '@/components/ui/loader';
import { StatCard } from '@/components/ui/stat-card';
import { useApiData } from '@/hooks/use-api-data';
import { useLiveUpdates } from '@/hooks/use-live-updates';
import { api } from '@/lib/api';
import { cn } from '@/lib/cn';
import { FABRICS } from '@/lib/constants';
import { formatNumber } from '@/lib/format';
import { t as tNow, tn, useT } from '@/lib/i18n';
import { SOURCE_LABEL, STOCK_SOURCES, type StockEntry, type StockFilters } from '@/lib/stock';
import { toast } from '@/lib/toast-store';
import type { Fabric } from '@/lib/types';
import { AddStockDrawer } from './add-stock-drawer';
import { CancelStockDrawer } from './cancel-stock-drawer';
import { EntryDrawer } from './entry-drawer';
import { GiveStockDrawer } from './give-stock-drawer';
import { StockTable } from './stock-table';

/** Wait this long after the last key, so a search is one request. */
const SEARCH_WAIT_MS = 300;
const NO_FILTERS: StockFilters = { search: '', item: '', source: '', withUsed: false };

/** Leftover and purchased fabric: put it in stock, give it to a product, or take it out again. */
export const StockView = () => {
  const t = useT();
  const [query, setQuery] = useState('');
  const [filters, setFilters] = useState<StockFilters>(NO_FILTERS);
  const change = (f: Partial<StockFilters>) => setFilters((old) => ({ ...old, ...f }));
  useEffect(() => {
    const timer = setTimeout(() => setFilters((f) => (f.search === query.trim() ? f : { ...f, search: query.trim() })), SEARCH_WAIT_MS);
    return () => clearTimeout(timer);
  }, [query]);

  const { data, error, loading, reload } = useApiData(() => api.stock(filters), [filters]);
  useLiveUpdates(useCallback(() => void reload(), [reload]));

  const [adding, setAdding] = useState({ open: false, key: 0 });
  const [giving, setGiving] = useState<{ entry: StockEntry | null; open: boolean; key: number }>({ entry: null, open: false, key: 0 });
  const [cancelling, setCancelling] = useState<{ entry: StockEntry | null; open: boolean; key: number }>({ entry: null, open: false, key: 0 });

  const [showing, setShowing] = useState<{ entry: StockEntry | null; open: boolean; key: number }>({ entry: null, open: false, key: 0 });

  const filtered = query.trim() !== '' || filters.item !== '' || filters.source !== '';
  const clearFilters = () => {
    setQuery('');
    setFilters((f) => ({ ...NO_FILTERS, withUsed: f.withUsed }));
  };
  const openAdd = () => setAdding((d) => ({ open: true, key: d.key + 1 }));

  if (loading && !data && !error) return <Loader variant="page" />;

  return (
    <>
      <PageHeader
        title={t('Stock')}
        stretchActions
        subtitle={t('Leftover and purchased fabric that can be given to a product')}
        actions={
          <>
            <div className="relative min-w-0 flex-1 sm:flex-none">
              <Search aria-hidden size={16} strokeWidth={1.8} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-ink-muted" />
              <Input
                type="search"
                aria-label={t('Search by Product ID or name')}
                placeholder={t('Product ID or name')}
                className="w-full pl-9 sm:w-64"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
              />
            </div>
            <Button variant="primary" className="shrink-0" onClick={openAdd}>
              <PackagePlus aria-hidden size={16} strokeWidth={1.8} />
              <span className="sm:hidden">{t('Add')}</span>
              <span className="hidden sm:inline">{t('Put in stock')}</span>
            </Button>
          </>
        }
      />

      {!data ? (
        <Card>
          <EmptyState
            icon={<CloudOff size={20} strokeWidth={1.8} />}
            title={t('Could not load the stock')}
            message={error ?? t('The backend does not have stock yet.')}
            action={<Button onClick={() => void reload()}>{t('Try again')}</Button>}
          />
        </Card>
      ) : (
        <>
          <div className="mb-4 flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
            <div
              role="group"
              aria-label={t('Filter by fabric')}
              className="scrollbar-none -mx-4 flex gap-1.5 overflow-x-auto px-4 sm:mx-0 sm:flex-wrap sm:gap-2 sm:overflow-visible sm:px-0"
            >
              {(['', ...FABRICS] as (Fabric | '')[]).map((f) => (
                <Chip key={f || 'all'} pressed={filters.item === f} onToggle={() => change({ item: filters.item === f ? '' : f })}>
                  {f ? t(f) : t('All')}
                </Chip>
              ))}
            </div>
            <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
              <div className="w-48">
                <Select aria-label={t('Where it came from')} value={filters.source} onChange={(e) => change({ source: e.target.value as StockFilters['source'] })}>
                  <option value="">{t('From anywhere')}</option>
                  {STOCK_SOURCES.map((s) => (
                    <option key={s} value={s}>
                      {t(SOURCE_LABEL[s])}
                    </option>
                  ))}
                </Select>
              </div>
              <Checkbox id="stock-used" label={t('Also show what was given away')} checked={filters.withUsed} onChange={(e) => change({ withUsed: e.target.checked })} />
            </div>
          </div>

          <div className={cn('transition-opacity', loading && 'opacity-60')} aria-busy={loading}>
            {data.totals.some((x) => x.available > 0) && (
              <section aria-label={t('In stock now')} className="mb-4 grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4 xl:grid-cols-5">
                {data.totals
                  .filter((x) => x.available > 0)
                  .map((x) => (
                    <StatCard
                      key={`${x.item}-${x.unit}`}
                      tone="fabric"
                      compact
                      label={t(x.item)}
                      value={formatNumber(x.available)}
                      unit={x.unit === 'METERS' ? t('m') : t('pcs')}
                    />
                  ))}
              </section>
            )}

            <Card>
              {data.entries.length > 0 ? (
                <StockTable
                  entries={data.entries}
                  onGive={(entry) => setGiving((d) => ({ entry, open: true, key: d.key + 1 }))}
                  onShow={(entry) => setShowing((d) => ({ entry, open: true, key: d.key + 1 }))}
                  onCancel={(entry) => setCancelling((d) => ({ entry, open: true, key: d.key + 1 }))}
                />
              ) : filtered ? (
                <EmptyState
                  icon={<PackageSearch size={20} strokeWidth={1.8} />}
                  title={t('Nothing found in stock')}
                  message={t('No stock matches these filters.')}
                  action={<Button onClick={clearFilters}>{t('Clear filters')}</Button>}
                />
              ) : (
                <EmptyState
                  icon={<Boxes size={20} strokeWidth={1.8} />}
                  title={t('No fabric in stock')}
                  message={t('Put fabric here that is left over from a product, or that you purchased without a product.')}
                  action={<Button onClick={openAdd}>{t('Put in stock')}</Button>}
                />
              )}
            </Card>
          </div>
          {error && (
            <p role="status" className="mt-3 text-caption text-warning">
              {t('Showing the last numbers loaded.')} {error}
            </p>
          )}
        </>
      )}

      <AddStockDrawer key={`add-${adding.key}`} open={adding.open} onClose={() => setAdding((d) => ({ ...d, open: false }))} onChanged={() => void reload()} />
      {giving.entry && (
        <GiveStockDrawer
          key={`give-${giving.key}`}
          open={giving.open}
          entry={giving.entry}
          onChanged={() => void reload()}
          onClose={() => setGiving((d) => ({ ...d, open: false }))}
          onSaved={(amount, item, target) => {
            setGiving((d) => ({ ...d, open: false }));
            toast(() => tNow('{amount} {item} given to {code}', { amount: amount(), item: tNow(item), code: target }));
            void reload();
          }}
        />
      )}
      {showing.entry && (
        <EntryDrawer
          key={`show-${showing.key}`}
          open={showing.open}
          entry={showing.entry}
          onClose={() => setShowing((d) => ({ ...d, open: false }))}
          onChanged={() => void reload()}
        />
      )}
      {cancelling.entry && (
        <CancelStockDrawer
          key={`cancel-${cancelling.key}`}
          open={cancelling.open}
          entry={cancelling.entry}
          onClose={() => setCancelling((d) => ({ ...d, open: false }))}
          onCancelled={() => {
            setCancelling((d) => ({ ...d, open: false }));
            toast(() => tNow('Taken out of stock'));
            void reload();
          }}
        />
      )}
      {data && data.entries.length > 0 && (
        <p className="mt-3 text-caption text-ink-muted">{tn(t, data.entries.length, '{n} entry', '{n} entries')}</p>
      )}
    </>
  );
};
