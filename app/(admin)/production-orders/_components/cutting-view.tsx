'use client';

import { CloudOff, PackageSearch, RefreshCw, Scissors, Search, Send } from 'lucide-react';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardHeader } from '@/components/ui/card';
import { EmptyState } from '@/components/ui/empty-state';
import { Input } from '@/components/ui/field';
import { IconButton } from '@/components/ui/icon-button';
import { ProductImage } from '@/components/ui/product-image';
import { ProgressBar } from '@/components/ui/progress-bar';
import { StatCard } from '@/components/ui/stat-card';
import { Table, TBody, TD, TH, THead, TR } from '@/components/ui/table';
import { useApiData } from '@/hooks/use-api-data';
import { useLiveUpdates } from '@/hooks/use-live-updates';
import { api } from '@/lib/api';
import { useAuthStore } from '@/lib/auth-store';
import { cn } from '@/lib/cn';
import { DASHBOARD_ROLES, ITEMS } from '@/lib/constants';
import { bundlesByItem, cuttingSummary } from '@/lib/cutting';
import { usableMeters } from '@/lib/fabric';
import { formatDateTime, formatMeters, formatNumber, formatShortDate } from '@/lib/format';
import { t as tNow, tn, useT } from '@/lib/i18n';
import { toast } from '@/lib/toast-store';
import type { HistoryEntry } from '@/lib/types';
import { RecordCuttingDrawer } from './record-cutting-drawer';
import { SendPiecesDrawer } from './send-pieces-drawer';
import { LoadingBlock } from '@/components/ui/spinner';

const ACTION_LABEL: Record<string, string> = { CUT: 'Cut', REJECT: 'Rejected', TRANSFER: 'Sent to Stitching' };
const ACTION_TONE = { CUT: 'production', REJECT: 'bad', TRANSFER: 'ok' } as const;

/** Product from the URL (?product=K-101), so a refresh or a shared link opens the same product. */
const readProductParam = () =>
  typeof window === 'undefined' ? null : new URLSearchParams(window.location.search).get('product');

export const CuttingView = () => {
  const t = useT();
  const role = useAuthStore((s) => s.user?.role);
  const canEdit = role === 'ADMIN' || role === 'CUTTING_MANAGER';

  const products = useApiData(() => api.listProducts(), []);
  const [query, setQuery] = useState('');
  const [code, setCode] = useState<string | null>(null);

  // Pick the product from the URL, else the newest one.
  useEffect(() => {
    if (code || !products.data) return;
    const fromUrl = readProductParam();
    const list = products.data.products;
    setCode(list.find((p) => p.productCode === fromUrl)?.productCode ?? list[0]?.productCode ?? null);
  }, [products.data, code]);

  const choose = (next: string) => {
    setCode(next);
    const url = new URL(window.location.href);
    url.searchParams.set('product', next);
    window.history.replaceState(null, '', url);
  };

  const detail = useApiData(
    async () => (code ? Promise.all([api.getProduct(code), api.history(code, 100)]) : null),
    [code],
  );
  const reloadAll = useCallback(() => {
    void detail.reload();
    void products.reload();
  }, [detail, products]);

  // Only Admin and Account manager may open the live stream (backend rule); others refresh by hand.
  const live = useLiveUpdates(reloadAll, !!role && DASHBOARD_ROLES.includes(role));

  const [drawer, setDrawer] = useState<{ kind: 'cut' | 'send' | null; key: number }>({ kind: null, key: 0 });
  const open = (kind: 'cut' | 'send') => setDrawer((d) => ({ kind, key: d.key + 1 }));
  const close = () => setDrawer((d) => ({ ...d, kind: null }));

  const visibleProducts = useMemo(() => {
    const q = query.trim().toLowerCase();
    return (products.data?.products ?? []).filter((p) => !q || p.productCode.toLowerCase().includes(q));
  }, [products.data, query]);

  const current = detail.data && code && detail.data[0].product.productCode === code ? detail.data : null;
  const summary = useMemo(() => (current ? cuttingSummary(current[0].stages) : null), [current]);
  const bundles = useMemo(() => (current ? bundlesByItem(current[0].rawMaterials) : {}), [current]);
  const history = useMemo(
    () => (current ? current[1].filter((h: HistoryEntry) => h.stage === 'Cutting').slice(0, 20) : []),
    [current],
  );
  const activeLines = summary?.lines.filter((l) => l.cut || l.rejected || l.sent) ?? [];
  const readyLines = summary?.lines.filter((l) => l.ready > 0) ?? [];
  const hasFabric = ITEMS.some((i) => bundles[i]);

  if (products.error && !products.data) {
    return (
      <Card>
        <EmptyState
          icon={<CloudOff size={20} strokeWidth={1.8} />}
          title={t('Could not load products')}
          message={products.error}
          action={
            <Button onClick={() => void products.reload()}>
              <RefreshCw aria-hidden size={16} strokeWidth={1.8} />
              {t('Try again')}
            </Button>
          }
        />
      </Card>
    );
  }

  return (
    <div className="grid gap-6 lg:grid-cols-[260px_minmax(0,1fr)]">
      {/* Product list */}
      <Card className="self-start">
        <div className="border-b border-border p-3">
          <div className="relative">
            <Search aria-hidden size={16} strokeWidth={1.8} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-ink-muted" />
            <Input
              type="search"
              aria-label={t('Search products by Product ID')}
              placeholder={t('Search Product ID')}
              className="pl-9"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
          </div>
        </div>
        {products.loading && !products.data ? (
          <LoadingBlock label={t('Loading')} className="p-6" />
        ) : visibleProducts.length === 0 ? (
          <p className="p-4 text-caption text-ink-muted">{t('No products match')}</p>
        ) : (
          <ul aria-label={t('Products')} className="max-h-[60vh] overflow-y-auto p-2 lg:max-h-[70vh]">
            {visibleProducts.map((p) => (
              <li key={p.productCode}>
                <button
                  type="button"
                  aria-pressed={p.productCode === code}
                  onClick={() => choose(p.productCode)}
                  className={cn(
                    'flex w-full items-center gap-3 rounded-md px-2 py-2 text-left transition-colors',
                    p.productCode === code ? 'bg-fabric-50 ring-1 ring-fabric-700' : 'hover:bg-surface-100',
                  )}
                >
                  <ProductImage src={p.imageUrl} code={p.productCode} size="sm" />
                  <span className="min-w-0">
                    <span className="block truncate text-label text-ink">{p.productCode}</span>
                    <span className="block text-caption text-ink-muted">
                      {p.totalCut > 0 ? t('{n} cut', { n: formatNumber(p.totalCut) }) : t('Not cut yet')}
                    </span>
                  </span>
                </button>
              </li>
            ))}
          </ul>
        )}
      </Card>

      {/* Selected product */}
      <div className="min-w-0">
        {!code && products.data ? (
          <Card>
            <EmptyState icon={<PackageSearch size={20} strokeWidth={1.8} />} title={t('No products yet')} message={t('Add a product first, then receive its fabric here.')} />
          </Card>
        ) : !current ? (
          detail.error ? (
            <Card>
              <EmptyState
                icon={<CloudOff size={20} strokeWidth={1.8} />}
                title={t('Could not load this product')}
                message={detail.error}
                action={<Button onClick={() => void detail.reload()}>{t('Try again')}</Button>}
              />
            </Card>
          ) : (
            <div aria-busy="true" aria-label={t('Loading')} className="relative h-96 rounded-lg bg-surface-100">
              <div className="absolute inset-0 animate-pulse rounded-lg bg-surface-100" />
              <LoadingBlock label={t('Loading')} className="relative h-full" />
            </div>
          )
        ) : (
          <>
            <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <ProductImage src={current[0].product.imageUrl} code={current[0].product.productCode} size="md" />
                <div>
                  <h2 className="text-title text-ink">{current[0].product.productCode}</h2>
                  <p className="flex flex-wrap items-center gap-2 text-caption text-ink-muted">
                    {t('Product added {date}', { date: formatShortDate(current[0].product.receivedAt.slice(0, 10)) })}
                    {!!role && DASHBOARD_ROLES.includes(role) && (
                      <Badge tone={live ? 'ok' : 'muted'}>{live ? t('Live') : t('Not live')}</Badge>
                    )}
                  </p>
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <IconButton label={t('Refresh')} onClick={reloadAll}>
                  <RefreshCw size={16} strokeWidth={1.8} />
                </IconButton>
                {canEdit && (
                  <>
                    <Button onClick={() => open('send')} disabled={readyLines.length === 0}>
                      <Send aria-hidden size={16} strokeWidth={1.8} />
                      {t('Send to Stitching')}
                    </Button>
                    <Button variant="primary" onClick={() => open('cut')} disabled={!hasFabric}>
                      <Scissors aria-hidden size={16} strokeWidth={1.8} />
                      {t('Record cutting')}
                    </Button>
                  </>
                )}
              </div>
            </div>

            {!hasFabric && (
              <p role="status" className="mb-4 rounded-md bg-warning-50 px-4 py-3 text-label text-ink">
                {t('Fabric for this product has not been received yet. The account manager receives it on the Raw material page.')}
              </p>
            )}

            <section aria-label={t('Cutting totals')} className="mb-6 grid grid-cols-2 gap-4 xl:grid-cols-4">
              <StatCard tone="production" label={t('Pieces cut')} value={formatNumber(summary!.totals.cut)} unit={t('pcs')} note={t('Good pieces')} />
              <StatCard
                tone="warn"
                label={t('Ready to send')}
                value={formatNumber(summary!.totals.ready)}
                unit={t('pcs')}
                note={t('Cut, not sent yet')}
              />
              <StatCard
                tone="ok"
                label={t('Sent to Stitching')}
                value={formatNumber(summary!.totals.sent)}
                unit={t('pcs')}
                note={
                  summary!.totals.notReceived > 0
                    ? t('{n} not received by Stitching yet', { n: formatNumber(summary!.totals.notReceived) })
                    : t('All received by Stitching')
                }
                noteTone={summary!.totals.notReceived > 0 ? 'warn' : 'default'}
              />
              <StatCard tone="bad" label={t('Rejected')} value={formatNumber(summary!.totals.rejected)} unit={t('pcs')} note={t('Every rejection has a reason')} />
            </section>

            <Card className="mb-6">
              <CardHeader title={t('Fabric for cutting')} subtitle={t('Meters left in each bundle')} />
              <ul className="grid gap-4 px-4 pb-5 pt-3 sm:grid-cols-3 sm:px-6">
                {ITEMS.map((item) => {
                  const b = bundles[item];
                  return (
                    <li key={item}>
                      <p className="flex items-baseline justify-between gap-2 text-label text-ink">
                        {t(item)}
                        <span className="tabular text-caption text-ink-muted">
                          {b ? `${formatNumber(b.remainingMeters)} / ${formatMeters(usableMeters(b))}` : t('Not received')}
                        </span>
                      </p>
                      <ProgressBar
                        className="mt-1.5"
                        size="sm"
                        value={b?.remainingMeters ?? 0}
                        max={b ? usableMeters(b) : 1}
                        label={t('{item}: {a} of {b} meters left', { item: t(item), a: formatNumber(b?.remainingMeters ?? 0), b: formatNumber(b ? usableMeters(b) : 0) })}
                      />
                      {b && (
                        <p className="mt-1 text-caption text-ink-muted">{t('{m} used', { m: formatMeters(b.usedMeters) })}</p>
                      )}
                    </li>
                  );
                })}
              </ul>
            </Card>

            <Card className="mb-6">
              <CardHeader
                title={t('Cut by item and size')}
                subtitle={tn(t, summary!.totals.cut, '{n} good piece cut', '{n} good pieces cut', { n: formatNumber(summary!.totals.cut) })}
              />
              {activeLines.length === 0 ? (
                <EmptyState
                  icon={<Scissors size={20} strokeWidth={1.8} />}
                  title={t('Nothing cut yet')}
                  message={canEdit && hasFabric ? t('Use Record cutting after each cutting session.') : t('Numbers appear here once Cutting records pieces.')}
                />
              ) : (
                <Table label={t('Cut by item and size')} className="mt-3">
                  <THead>
                    <tr>
                      <TH>{t('Item')}</TH>
                      <TH>{t('Size')}</TH>
                      <TH className="text-right">{t('Cut')}</TH>
                      <TH className="text-right">{t('Rejected')}</TH>
                      <TH className="text-right">{t('Sent to Stitching')}</TH>
                      <TH className="text-right">{t('Ready to send')}</TH>
                    </tr>
                  </THead>
                  <TBody>
                    {activeLines.map((l) => (
                      <TR key={`${l.item}-${l.size}`}>
                        <TD>{t(l.item)}</TD>
                        <TD>{l.size}</TD>
                        <TD className="tabular text-right">{formatNumber(l.cut)}</TD>
                        <TD className={cn('tabular text-right', l.rejected > 0 && 'text-danger')}>{formatNumber(l.rejected)}</TD>
                        <TD className="tabular text-right">
                          {formatNumber(l.sent)}
                          {l.notReceived > 0 && (
                            <span className="block text-caption text-warning">{t('{n} not received yet', { n: formatNumber(l.notReceived) })}</span>
                          )}
                        </TD>
                        <TD className={cn('tabular text-right', l.ready > 0 && 'font-semibold text-ink')}>{formatNumber(l.ready)}</TD>
                      </TR>
                    ))}
                  </TBody>
                </Table>
              )}
            </Card>

            <Card>
              <CardHeader title={t('Recent cutting entries')} subtitle={t('Latest first')} />
              {history.length === 0 ? (
                <p className="px-4 pb-5 pt-2 text-body text-ink-muted sm:px-6">{t('No entries yet.')}</p>
              ) : (
                <ul className="divide-y divide-border">
                  {history.map((h) => (
                    <li key={h.id} className="flex flex-wrap items-start justify-between gap-2 px-4 py-3 sm:px-6">
                      <div className="min-w-0">
                        <p className="flex flex-wrap items-center gap-2 text-label text-ink">
                          <Badge tone={ACTION_TONE[h.action as keyof typeof ACTION_TONE] ?? 'muted'}>
                            {t(ACTION_LABEL[h.action] ?? h.action)}
                          </Badge>
                          {h.item && `${t(h.item)} ${h.size ?? ''}`}
                          {h.qty != null && <span className="tabular">· {tn(t, h.qty, '{n} piece', '{n} pieces', { n: formatNumber(h.qty) })}</span>}
                          {h.meters != null && h.meters > 0 && (
                            <span className="tabular text-ink-muted">· {t('{m} fabric', { m: formatMeters(h.meters) })}</span>
                          )}
                        </p>
                        {h.reason && <p className="mt-0.5 text-caption text-danger">{h.reason}</p>}
                      </div>
                      <p className="text-caption text-ink-muted">
                        {formatDateTime(h.at)} · {h.by}
                      </p>
                    </li>
                  ))}
                </ul>
              )}
            </Card>

            {canEdit && (
              <>
                <RecordCuttingDrawer
                  key={`cut-${drawer.key}`}
                  open={drawer.kind === 'cut'}
                  productCode={current[0].product.productCode}
                  bundles={bundles}
                  onClose={close}
                  onSaved={({ cut, rejected }) => {
                    close();
                    const vars = { code: current[0].product.productCode, cut: formatNumber(cut), rejected: formatNumber(rejected) };
                    toast(() =>
                      rejected > 0
                        ? tNow('{code}: {cut} cut, {rejected} rejected', vars)
                        : tNow('{code}: {cut} pieces cut', vars),
                    );
                    reloadAll();
                  }}
                />
                <SendPiecesDrawer
                  key={`send-${drawer.key}`}
                  open={drawer.kind === 'send'}
                  productCode={current[0].product.productCode}
                  lines={readyLines}
                  onClose={close}
                  onSaved={(pieces) => {
                    close();
                    const vars = { code: current[0].product.productCode, n: formatNumber(pieces) };
                    toast(() => tNow('{code}: {n} pieces sent to Stitching', vars));
                    reloadAll();
                  }}
                />
              </>
            )}
          </>
        )}
      </div>
    </div>
  );
};
