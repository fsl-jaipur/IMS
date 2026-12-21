'use client';

import { CloudOff, Layers, PackagePlus, PackageSearch, RefreshCw, Search } from 'lucide-react';
import Link from 'next/link';
import { useCallback, useMemo, useState } from 'react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Chip } from '@/components/ui/chip';
import { EmptyState } from '@/components/ui/empty-state';
import { Input } from '@/components/ui/field';
import { LoadingBlock } from '@/components/ui/spinner';
import { useApiData } from '@/hooks/use-api-data';
import { useHighlight } from '@/hooks/use-highlight';
import { useLiveUpdates } from '@/hooks/use-live-updates';
import { api } from '@/lib/api';
import { useAuthStore } from '@/lib/auth-store';
import { PRODUCT_EDIT_ROLES } from '@/lib/constants';
import { FABRIC_STATUSES, fabricRows, type FabricStatus } from '@/lib/fabric';
import { formatMeters, formatNumber } from '@/lib/format';
import { t as tNow, tn, useT } from '@/lib/i18n';
import { toast } from '@/lib/toast-store';
import { ProductDetailsDrawer } from '../../products/_components/product-details-drawer';
import { RawMaterialTable } from './raw-material-table';
import { ReceiveFabricDrawer } from './receive-fabric-drawer';
import { SendToCuttingDrawer } from './send-to-cutting-drawer';

type Filter = 'All' | FabricStatus;

/** Raw material department: what was received per product and bundle; receive it and send it to Cutting. Shown as a tab of Departments. */
export const RawMaterialView = () => {
  const t = useT();
  const role = useAuthStore((s) => s.user?.role);
  const canReceive = !!role && PRODUCT_EDIT_ROLES.includes(role);

  const { data, error, loading, reload } = useApiData(() => api.overview(), []);
  const live = useLiveUpdates(useCallback(() => void reload(), [reload]));

  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState<Filter>('All');
  const [receive, setReceive] = useState<{ open: boolean; code: string; key: number }>({ open: false, code: '', key: 0 });
  const [sending, setSending] = useState<{ open: boolean; code: string; key: number }>({ open: false, code: '', key: 0 });
  const [viewing, setViewing] = useState<string | null>(null);
  const [highlightCode, flash] = useHighlight();

  const rows = useMemo(() => (data ? fabricRows(data.products, data.bundles) : []), [data]);
  const counts = useMemo(() => {
    const c = { All: rows.length } as Record<Filter, number>;
    for (const s of FABRIC_STATUSES) c[s] = rows.filter((r) => r.status === s).length;
    return c;
  }, [rows]);

  const visible = useMemo(() => {
    const q = query.trim().toLowerCase();
    return rows.filter(
      (r) =>
        (filter === 'All' || r.status === filter) &&
        (!q || r.productCode.toLowerCase().includes(q)),
    );
  }, [rows, query, filter]);

  const openReceive = (code = '') => setReceive((d) => ({ open: true, code, key: d.key + 1 }));
  const closeReceive = () => setReceive((d) => ({ ...d, open: false }));
  const clearFilters = () => {
    setQuery('');
    setFilter('All');
  };

  const handleSaved = (productCode: string, itemCount: number) => {
    closeReceive();
    const vars = { code: productCode, n: itemCount };
    toast(() => (itemCount === 1 ? tNow('{code}: {n} bundle received', vars) : tNow('{code}: {n} bundles received', vars)));
    void reload();
    flash(productCode);
  };

  const openSend = (code: string) => setSending((d) => ({ open: true, code, key: d.key + 1 }));
  const closeSend = () => setSending((d) => ({ ...d, open: false }));
  const handleSent = (productCode: string, lines: number) => {
    closeSend();
    const vars = { code: productCode, n: lines };
    toast(() => (lines === 1 ? tNow('{code}: {n} component sent to Cutting', vars) : tNow('{code}: {n} components sent to Cutting', vars)));
    void reload();
    flash(productCode);
  };

  if (loading && !data) return <LoadingBlock label={t('Loading')} className="h-60 rounded-lg bg-surface-100" />;

  return (
    <>
      {/* Inside the Departments page: no page title of its own, just the summary and actions. */}
      <div className="mb-4 flex flex-wrap items-end justify-between gap-4">
        <p className="inline-flex flex-wrap items-center gap-2 text-body text-ink-muted">
          {rows.length > 0 && counts['Not received'] === 0
            ? t('Every product has raw material')
            : tn(t, counts['Not received'] ?? 0, '{n} product waiting for raw material', '{n} products waiting for raw material')}
          {data && <Badge tone={live ? 'ok' : 'muted'}>{live ? t('Live') : t('Not live')}</Badge>}
        </p>
        <div className="flex flex-wrap items-center gap-2">
            <div className="relative">
              <Search
                aria-hidden
                size={16}
                strokeWidth={1.8}
                className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-ink-muted"
              />
              <Input
                type="search"
                aria-label={t('Search products by Product ID')}
                placeholder={t('Search Product ID')}
                className="w-64 max-w-full pl-9"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
              />
            </div>
            {canReceive && (
              <Button variant="primary" onClick={() => openReceive()} disabled={rows.length === 0}>
                <PackagePlus aria-hidden size={16} strokeWidth={1.8} />
                {t('Receive raw material')}
              </Button>
            )}
        </div>
      </div>

      {error && !data ? (
        <Card>
          <EmptyState
            icon={<CloudOff size={20} strokeWidth={1.8} />}
            title={t('Could not load raw material')}
            message={error}
            action={
              <Button onClick={reload}>
                <RefreshCw aria-hidden size={16} strokeWidth={1.8} />
                {t('Try again')}
              </Button>
            }
          />
        </Card>
      ) : (
        <>

          <div role="group" aria-label={t('Filter by status')} className="mb-4 flex flex-wrap gap-2">
            {(['All', ...FABRIC_STATUSES] as Filter[]).map((f) => (
              <Chip
                key={f}
                pressed={filter === f}
                onToggle={() => setFilter(filter === f && f !== 'All' ? 'All' : f)}
                count={counts[f]}
              >
                {t(f)}
              </Chip>
            ))}
          </div>

          <Card>
            {visible.length > 0 ? (
              <RawMaterialTable
                rows={visible}
                canReceive={canReceive}
                highlightCode={highlightCode}
                onReceive={openReceive}
                onSendToCutting={openSend}
                onView={setViewing}
              />
            ) : rows.length === 0 ? (
              <EmptyState
                icon={<Layers size={20} strokeWidth={1.8} />}
                title={t('No products yet')}
                message={t('Add a product first, then receive its raw material here.')}
                action={
                  canReceive ? (
                    <Link
                      href="/products?add=1"
                      className="inline-flex h-9 items-center rounded-md bg-brand px-4 text-label text-white hover:bg-brand-hover"
                    >
                      {t('Add product')}
                    </Link>
                  ) : undefined
                }
              />
            ) : (
              <EmptyState
                icon={<PackageSearch size={20} strokeWidth={1.8} />}
                title={t('No products match')}
                message={
                  query
                    ? filter === 'All'
                      ? t('Nothing matches “{q}”.', { q: query.trim() })
                      : t('Nothing matches “{q}” in {status}.', { q: query.trim(), status: t(filter) })
                    : t('No products in “{status}”.', { status: t(filter) })
                }
                action={<Button onClick={clearFilters}>{t('Clear filters')}</Button>}
              />
            )}
          </Card>
          {error && data && (
            <p role="status" className="mt-3 text-caption text-warning">
              {t('Showing the last numbers loaded.')} {error}
            </p>
          )}
        </>
      )}

      {canReceive && (
        <ReceiveFabricDrawer
          key={receive.key}
          open={receive.open}
          initialCode={receive.code}
          rows={rows}
          onClose={closeReceive}
          onSaved={handleSaved}
        />
      )}

      {canReceive && sending.code && (
        <SendToCuttingDrawer
          key={sending.key}
          open={sending.open}
          productCode={sending.code}
          onClose={closeSend}
          onSaved={handleSent}
        />
      )}

      <ProductDetailsDrawer
        open={viewing !== null}
        productCode={viewing}
        canEdit={canReceive}
        onClose={() => setViewing(null)}
        onImageChanged={() => void reload()}
      />
    </>
  );
};
