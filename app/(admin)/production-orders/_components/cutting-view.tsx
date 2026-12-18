'use client';

import { CloudOff, PackageSearch, RefreshCw, Scissors, Send } from 'lucide-react';
import { useCallback, useMemo, useState } from 'react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardHeader } from '@/components/ui/card';
import { EmptyState } from '@/components/ui/empty-state';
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
import { bundlesByItem, cuttingSummary, partsFor } from '@/lib/cutting';
import { usableMeters } from '@/lib/fabric';
import { formatDateTime, formatMeters, formatNumber, formatShortDate } from '@/lib/format';
import { t as tNow, tn, useT } from '@/lib/i18n';
import { toast } from '@/lib/toast-store';
import type { HistoryEntry } from '@/lib/types';
import { ProductList, useSelectedProduct } from './product-list';
import { RecordCuttingDrawer } from './record-cutting-drawer';
import { SendPiecesDrawer } from './send-pieces-drawer';
import { LoadingBlock } from '@/components/ui/spinner';

const ACTION_LABEL: Record<string, string> = { CUT: 'Cut', REJECT: 'Rejected', TRANSFER: 'Sent to Stitching' };
const NO_LINING = { topHasLining: false, bottomHasLining: false };
const ACTION_TONE = { CUT: 'production', REJECT: 'bad', TRANSFER: 'ok' } as const;

export const CuttingView = () => {
  const t = useT();
  const role = useAuthStore((s) => s.user?.role);
  const canEdit = role === 'ADMIN' || role === 'CUTTING_MANAGER';

  const products = useApiData(() => api.listProducts(), []);
  const [code, choose] = useSelectedProduct(products.data?.products);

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

  const current = detail.data && code && detail.data[0].product.productCode === code ? detail.data : null;
  const lining = current ? { topHasLining: !!current[0].product.topHasLining, bottomHasLining: !!current[0].product.bottomHasLining } : NO_LINING;
  const summary = useMemo(
    () =>
      current
        ? cuttingSummary(current[0].stages, current[0].cuttingParts, {
            topHasLining: !!current[0].product.topHasLining,
            bottomHasLining: !!current[0].product.bottomHasLining,
          })
        : null,
    [current],
  );
  const bundles = useMemo(() => (current ? bundlesByItem(current[0].rawMaterials) : {}), [current]);
  const history = useMemo(
    () => (current ? current[1].filter((h: HistoryEntry) => h.stage === 'Cutting').slice(0, 20) : []),
    [current],
  );
  const activeItems = summary?.items.filter((i) => i.parts.some((p) => p.cut || p.rejected) || i.sent) ?? [];
  const readyItems = summary?.items.filter((i) => i.ready > 0) ?? [];
  const parts = partsFor(lining);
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
      <ProductList
        products={products.data?.products}
        loading={products.loading}
        selected={code}
        onSelect={choose}
        note={(p) => (p.totalCut > 0 ? t('{n} sets', { n: formatNumber(p.totalCut) }) : t('Not cut yet'))}
      />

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
                    {lining.topHasLining && <Badge tone="fabric">{t('Top has lining')}</Badge>}
                    {lining.bottomHasLining && <Badge tone="fabric">{t('Bottom has lining')}</Badge>}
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
                    <Button onClick={() => open('send')} disabled={readyItems.length === 0}>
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
              <StatCard
                tone="production"
                label={t('Complete sets')}
                value={formatNumber(summary!.totals.sets)}
                unit={t('sets')}
                note={t('Every part cut, no size')}
              />
              <StatCard tone="warn" label={t('Ready to send')} value={formatNumber(summary!.totals.ready)} unit={t('sets')} note={t('Complete, not sent yet')} />
              <StatCard
                tone="ok"
                label={t('Sent to Stitching')}
                value={formatNumber(summary!.totals.sent)}
                unit={t('sets')}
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
                title={t('Parts cut')}
                subtitle={tn(t, summary!.totals.sets, '{n} complete set', '{n} complete sets', { n: formatNumber(summary!.totals.sets) })}
              />
              {activeItems.length === 0 ? (
                <EmptyState
                  icon={<Scissors size={20} strokeWidth={1.8} />}
                  title={t('Nothing cut yet')}
                  message={canEdit && hasFabric ? t('Use Record cutting after each cutting session.') : t('Numbers appear here once Cutting records pieces.')}
                />
              ) : (
                <div className="grid gap-4 px-4 pb-5 pt-3 sm:px-6 xl:grid-cols-3">
                  {activeItems.map((i) => (
                    <section key={i.item} aria-label={t(i.item)} className="rounded-md border border-border">
                      <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-border px-3 py-2">
                        <h3 className="text-heading text-ink">{t(i.item)}</h3>
                        <p className="tabular text-label text-ink">
                          {tn(t, i.sets, '{n} complete set', '{n} complete sets', { n: formatNumber(i.sets) })}
                        </p>
                      </div>
                      <Table label={t('{item} parts', { item: t(i.item) })}>
                        <THead>
                          <tr>
                            <TH>{t('Part')}</TH>
                            <TH className="text-right">{t('Cut')}</TH>
                            <TH className="text-right">{t('Rejected')}</TH>
                          </tr>
                        </THead>
                        <TBody>
                          {i.parts.map((p) => (
                            <TR key={p.part}>
                              <TD>
                                {t(p.part)}
                                {i.short.includes(p.part) && <span className="block text-caption text-warning">{t('Fewest cut')}</span>}
                                {!p.required && <span className="block text-caption text-ink-muted">{t('Not needed for this style')}</span>}
                              </TD>
                              <TD className={cn('tabular text-right', i.short.includes(p.part) && 'font-semibold text-warning')}>{formatNumber(p.cut)}</TD>
                              <TD className={cn('tabular text-right', p.rejected > 0 && 'text-danger')}>{formatNumber(p.rejected)}</TD>
                            </TR>
                          ))}
                        </TBody>
                      </Table>
                      <dl className="grid grid-cols-2 gap-2 border-t border-border px-3 py-2 text-caption">
                        <div>
                          <dt className="text-ink-muted">{t('Sent to Stitching')}</dt>
                          <dd className="tabular text-label text-ink">
                            {formatNumber(i.sent)}
                            {i.notReceived > 0 && (
                              <span className="block text-caption font-normal text-warning">{t('{n} not received yet', { n: formatNumber(i.notReceived) })}</span>
                            )}
                          </dd>
                        </div>
                        <div>
                          <dt className="text-ink-muted">{t('Ready to send')}</dt>
                          <dd className={cn('tabular text-label', i.ready > 0 ? 'font-semibold text-ink' : 'text-ink-muted')}>{formatNumber(i.ready)}</dd>
                        </div>
                      </dl>
                    </section>
                  ))}
                </div>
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
                          {h.part ? t(h.part) : h.item ? t(h.item) : null}
                          {h.qty != null &&
                            (h.action === 'TRANSFER' ? (
                              <span className="tabular">· {tn(t, h.qty, '{n} set', '{n} sets', { n: formatNumber(h.qty) })}</span>
                            ) : (
                              <span className="tabular">· {tn(t, h.qty, '{n} piece', '{n} pieces', { n: formatNumber(h.qty) })}</span>
                            ))}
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
                  parts={parts}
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
                  items={readyItems}
                  onClose={close}
                  onSaved={(sets) => {
                    close();
                    const vars = { code: current[0].product.productCode, n: formatNumber(sets) };
                    toast(() => tNow('{code}: {n} sets sent to Stitching', vars));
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
