'use client';

import { CheckCheck, CloudOff, Inbox, PackageCheck, PackageSearch, Pencil, RefreshCw, Send, Shirt, UserRoundPlus, XCircle } from 'lucide-react';
import { useCallback, useMemo, useState } from 'react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardHeader } from '@/components/ui/card';
import { EmptyState } from '@/components/ui/empty-state';
import { IconButton } from '@/components/ui/icon-button';
import { ProductImage } from '@/components/ui/product-image';
import { StatCard } from '@/components/ui/stat-card';
import { Table, TBody, TD, TH, THead, TR } from '@/components/ui/table';
import { useApiData } from '@/hooks/use-api-data';
import { useLiveUpdates } from '@/hooks/use-live-updates';
import { api } from '@/lib/api';
import { useAuthStore } from '@/lib/auth-store';
import { cn } from '@/lib/cn';
import { DASHBOARD_ROLES, STAGES } from '@/lib/constants';
import { correctionPath, historyCorrection } from '@/lib/corrections';
import { deptSummary, rejectable, type DeptConfig } from '@/lib/departments';
import { formatDateTime, formatNumber, formatShortDate } from '@/lib/format';
import { t as tNow, tn, useT } from '@/lib/i18n';
import { useSizes } from '@/lib/sizes-store';
import { toast } from '@/lib/toast-store';
import type { Assignment, HistoryEntry, Role, StageCode } from '@/lib/types';
import { canSeeHistory } from '@/lib/logic';
import { AssignDrawer } from './assign-drawer';
import { EditEntryDrawer, type EditTarget } from './edit-entry-drawer';
import { ProductList, useSelectedProduct } from './product-list';
import { QtyLinesDrawer } from './qty-lines-drawer';
import { RecordWorkDrawer } from './record-work-drawer';
import { RejectPiecesDrawer } from './reject-pieces-drawer';

const STAGE_NAME = (code: StageCode) => STAGES.find((s) => s.code === code)?.name ?? code;
const MANAGER: Record<DeptConfig['code'], Role> = {
  STITCHING: 'STITCHING_MANAGER',
  JOB_WORK: 'JOB_WORK_MANAGER',
  FINISHING: 'FINISHING_MANAGER',
};

/** Words that differ per department (English keys, translated on screen). */
const WORDS = {
  STITCHING: { assign: 'Assign to tailor', withWorkers: 'With tailors', workers: 'Tailors', worker: 'Tailor' },
  JOB_WORK: { assign: 'Assign to worker', withWorkers: 'With workers', workers: 'Workers', worker: 'Worker' },
  FINISHING: { assign: '', withWorkers: '', workers: '', worker: '' },
} as const;

const ACTION = {
  RECEIVE: { label: 'Received', tone: 'fabric' },
  ASSIGN: { label: 'Given to worker', tone: 'production' },
  COMPLETE: { label: 'Finished', tone: 'ok' },
  REJECT: { label: 'Rejected', tone: 'bad' },
  TRANSFER: { label: 'Sent on', tone: 'ok' },
} as const;

type DrawerKind = 'receive' | 'assign' | 'reject' | 'send' | 'complete' | 'work' | null;

export const DepartmentView = ({ config }: { config: DeptConfig }) => {
  const t = useT();
  const role = useAuthStore((s) => s.user?.role);
  const canEdit = role === 'ADMIN' || role === MANAGER[config.code];
  const showLog = canSeeHistory(role);
  const W = WORDS[config.code];
  const name = STAGE_NAME(config.code);
  const prevName = STAGE_NAME(config.prev);
  const nextName = config.next ? STAGE_NAME(config.next) : null;
  const sizes = useSizes();

  const products = useApiData(() => api.listProducts(), []);
  const [code, choose] = useSelectedProduct(products.data?.products);

  const detail = useApiData(
    async () =>
      code
        ? Promise.all([
            api.getProduct(code),
            showLog ? api.history(code, 200) : Promise.resolve([] as HistoryEntry[]),
            config.usesWorkers ? api.listAssignments(code, config.path) : Promise.resolve([] as Assignment[]),
          ])
        : null,
    [code, config.code, showLog],
  );
  // Kali has no pieces of its own after Cutting: its set counts per department come from GET /production/:code.
  const kaliOn = !!detail.data && detail.data[0].product.productCode === code && !!detail.data[0].product.hasKali;
  const kali = useApiData(() => (code && kaliOn ? api.kali(code) : Promise.resolve(null)), [code, kaliOn]);
  const reloadAll = useCallback(() => {
    void detail.reload();
    void products.reload();
    void kali.reload();
  }, [detail, products, kali]);
  const live = useLiveUpdates(reloadAll, !!role && DASHBOARD_ROLES.includes(role));

  const [drawer, setDrawer] = useState<{ kind: DrawerKind; key: number; assignment: Assignment | null }>({
    kind: null,
    key: 0,
    assignment: null,
  });
  const open = (kind: DrawerKind, assignment: Assignment | null = null) =>
    setDrawer((d) => ({ kind, key: d.key + 1, assignment }));
  const close = () => setDrawer((d) => ({ ...d, kind: null }));
  const [edit, setEdit] = useState<{ target: EditTarget | null; open: boolean; key: number }>({ target: null, open: false, key: 0 });
  const openEdit = (target: EditTarget) => setEdit((e) => ({ target, open: true, key: e.key + 1 }));
  const closeEdit = () => setEdit((e) => ({ ...e, open: false }));

  const current = detail.data && code && detail.data[0].product.productCode === code ? detail.data : null;
  /** This department's Kali sets (only for a product with Kali). */
  const kaliHere = kaliOn ? (kali.data?.byStage.find((k) => k.stage === config.code) ?? null) : null;
  const summary = useMemo(() => (current ? deptSummary(config, current[0].stages, current[2], sizes) : null), [current, config, sizes]);
  const history = useMemo(() => (current ? current[1].filter((h) => h.stage === name).slice(0, 20) : []), [current, name]);
  // Sizes this product comes in, in the Sizes list's order. An older backend sends none: then every size.
  const productSizes = useMemo(() => {
    const own = current?.[0].product.sizes;
    if (!own || own.length === 0) return sizes;
    return [...sizes.filter((s) => own.includes(s)), ...own.filter((s) => !sizes.includes(s))];
  }, [current, sizes]);
  const assignments = useMemo(
    () => (current ? [...current[2]].sort((a, b) => Number(b.openQty > 0) - Number(a.openQty > 0)) : []),
    [current],
  );

  /** Correction of a log entry, or null when that kind of entry is corrected elsewhere (or not at all). */
  const editForHistory = (h: HistoryEntry): EditTarget | null => {
    const kind = historyCorrection(h.action, config.path);
    if (!kind || h.qty == null || !current) return null;
    return {
      path: correctionPath(kind, current[0].product.productCode, h.id, config.path),
      summary: `${h.item ? `${t(h.item)} ${h.size ?? ''}`.trim() : ''} · ${formatDateTime(h.at)}`,
      label: 'Pieces',
      valueKey: 'qty',
      current: h.qty,
      ...(kind === 'reject' ? { reason: h.reason } : {}),
    };
  };
  const editForAssignment = (a: Assignment): EditTarget | null => {
    if (!current) return null;
    const outsourced = a.workType === 'OUTSOURCE';
    return {
      path: correctionPath(outsourced ? 'outsource' : 'assignment', current[0].product.productCode, a.assignmentId, config.path),
      summary: `${outsourced ? (a.companyName ?? t('Outsourced')) : (a.employeeName ?? t('No specific worker'))} · ${t(a.item)} ${a.size}`,
      label: 'Pieces given',
      valueKey: 'qty',
      current: a.assignedQty,
      ...(outsourced ? { companyName: a.companyName ?? '' } : {}),
    };
  };

  const T = summary?.totals;
  const lines = summary?.lines ?? [];
  const active = lines.filter((l) => l.toReceive || l.received);
  const toReceive = lines.filter((l) => l.toReceive > 0);
  const toAssign = lines.filter((l) => l.notAssigned > 0);
  const toSend = lines.filter((l) => l.ready > 0);
  const waiting = lines.filter((l) => l.waiting > 0);
  const rejectLines = lines.filter((l) => rejectable(config, l) > 0).map((l) => ({ item: l.item, size: l.size, max: rejectable(config, l) }));
  const canReject = rejectLines.length > 0;
  /** Stitching shows the no-size line and the size lines with different columns. */
  const split = !!config.sizeOnAssign;
  const num = (show: boolean, v: number, className?: string) => (
    <TD className={cn('tabular text-right', className)}>{show ? formatNumber(v) : <span className="text-ink-muted">–</span>}</TD>
  );

  /** Success message; a department name in it is translated when shown, so it follows the language switch. */
  const saved = (key: string, vars: Record<string, string | number>) => {
    close();
    const all: Record<string, string | number> = { code: current![0].product.productCode, ...vars };
    toast(() => tNow(key, { ...all, ...(typeof all.dept === 'string' ? { dept: tNow(all.dept) } : {}) }));
    reloadAll();
  };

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
        note={(p) =>
          p.packedReady > 0
            ? t('{n} packed', { n: formatNumber(p.packedReady) })
            : p.totalCut > 0
              ? t('{n} sets', { n: formatNumber(p.totalCut) })
              : t('Not cut yet')
        }
      />

      <div className="min-w-0">
        {!code && products.data ? (
          <Card>
            <EmptyState icon={<PackageSearch size={20} strokeWidth={1.8} />} title={t('No products yet')} message={t('Products appear here once they are added.')} />
          </Card>
        ) : !current || !summary || !T ? (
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
            <div aria-busy="true" aria-label={t('Loading')} className="h-96 animate-pulse rounded-lg bg-surface-100" />
          )
        ) : (
          <>
            {/* Product + actions */}
            <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <ProductImage src={current[0].product.imageUrl} code={current[0].product.productCode} size="md" />
                <div>
                  <h2 className="text-title text-ink">{current[0].product.productCode}</h2>
                  <p className="flex flex-wrap items-center gap-2 text-caption text-ink-muted">
                    {t('Product added {date}', { date: formatShortDate(current[0].product.receivedAt.slice(0, 10)) })}
                    {current[0].product.hasKali && Number(current[0].product.kaliPerTop) > 0 && (
                      <Badge tone="production">{t('Kali ({n})', { n: Number(current[0].product.kaliPerTop) })}</Badge>
                    )}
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
                    <Button onClick={() => open('receive')} disabled={toReceive.length === 0}>
                      <Inbox aria-hidden size={16} strokeWidth={1.8} />
                      {t('Receive pieces')}
                    </Button>
                    <Button onClick={() => open('reject')} disabled={!canReject}>
                      <XCircle aria-hidden size={16} strokeWidth={1.8} />
                      {t('Reject pieces')}
                    </Button>
                    {config.usesWorkers ? (
                      <>
                        <Button onClick={() => open('send')} disabled={toSend.length === 0}>
                          <Send aria-hidden size={16} strokeWidth={1.8} />
                          {t('Send to {dept}', { dept: t(nextName!) })}
                        </Button>
                        <Button variant="primary" onClick={() => open('assign')} disabled={toAssign.length === 0}>
                          <UserRoundPlus aria-hidden size={16} strokeWidth={1.8} />
                          {t(W.assign)}
                        </Button>
                      </>
                    ) : (
                      <Button variant="primary" onClick={() => open('complete')} disabled={waiting.length === 0}>
                        <PackageCheck aria-hidden size={16} strokeWidth={1.8} />
                        {t('Mark finished & packed')}
                      </Button>
                    )}
                  </>
                )}
              </div>
            </div>

            {kaliHere && (
              <section
                aria-label={t('Kali sets in {dept}', { dept: t(name) })}
                className="mb-4 flex flex-wrap items-center gap-x-5 gap-y-1 rounded-md border border-production-200 bg-production-50 px-4 py-2.5 text-caption"
              >
                <span className="text-label text-production-700">
                  {t('Kali sets ({n} pieces each)', { n: Number(current[0].product.kaliPerTop) })}
                </span>
                {(
                  [
                    ['Received', kaliHere.setsReceived],
                    ['Here now', kaliHere.setsInDepartment],
                    ['Done', kaliHere.setsDone],
                    ['Sent on', kaliHere.setsSent],
                    ...(kaliHere.setsPacked !== undefined && kaliHere.setsPacked !== null ? [['Packed', kaliHere.setsPacked] as const] : []),
                  ] as const
                ).map(([k, v]) => (
                  <span key={k} className="text-ink-muted">
                    {t(k)} <span className="tabular font-semibold text-ink">{formatNumber(Number(v) || 0)}</span>
                  </span>
                ))}
              </section>
            )}

            {T.toReceive > 0 && (
              <div role="status" className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-md bg-warning-50 px-4 py-3">
                <p className="text-label text-ink">
                  {tn(t, T.toReceive, '{n} piece sent by {dept} is waiting to be received.', '{n} pieces sent by {dept} are waiting to be received.', {
                    n: formatNumber(T.toReceive),
                    dept: t(prevName),
                  })}
                </p>
                {canEdit && (
                  <Button size="sm" onClick={() => open('receive')}>
                    {t('Receive now')}
                  </Button>
                )}
              </div>
            )}

            {/* Totals */}
            <section
              aria-label={t('{dept} totals', { dept: t(name) })}
              className={cn('mb-6 grid grid-cols-2 gap-4', config.usesWorkers ? 'sm:grid-cols-3 xl:grid-cols-5' : 'xl:grid-cols-4')}
            >
              <StatCard tone="fabric" label={t('To receive')} value={formatNumber(T.toReceive)} unit={t('pcs')} note={t('Sent by {dept}', { dept: t(prevName) })} />
              {config.usesWorkers ? (
                <>
                  <StatCard tone="warn" label={t('Not assigned')} value={formatNumber(T.notAssigned)} unit={t('pcs')} note={t('Received, not given out')} />
                  <StatCard tone="production" label={t(W.withWorkers)} value={formatNumber(T.withWorkers)} unit={t('pcs')} note={t('Being worked on')} />
                  <StatCard
                    tone="ok"
                    label={t('Ready to send')}
                    value={formatNumber(T.ready)}
                    unit={t('pcs')}
                    note={t('{n} sent to {dept}', { n: formatNumber(T.sent), dept: t(nextName!) })}
                  />
                </>
              ) : (
                <>
                  <StatCard tone="warn" label={t('Waiting to finish')} value={formatNumber(T.waiting)} unit={t('pcs')} note={t('Received, not packed yet')} />
                  <StatCard tone="ok" label={t('Packed & ready')} value={formatNumber(T.done)} unit={t('pcs')} note={t('Finished and packed')} />
                </>
              )}
              <StatCard tone="bad" label={t('Rejected')} value={formatNumber(T.rejected)} unit={t('pcs')} note={t('Every rejection has a reason')} />
            </section>

            {/* Workers */}
            {config.usesWorkers && (
              <Card className="mb-6">
                <CardHeader
                  title={t(W.workers)}
                  subtitle={tn(t, T.withWorkers, '{n} piece still being worked on', '{n} pieces still being worked on', {
                    n: formatNumber(T.withWorkers),
                  })}
                />
                {assignments.length === 0 ? (
                  <EmptyState
                    icon={<Shirt size={20} strokeWidth={1.8} />}
                    title={t('No pieces given out yet')}
                    message={canEdit ? t('Receive pieces, then give them to a worker with {action}.', { action: t(W.assign) }) : t('Pieces given to workers appear here.')}
                  />
                ) : (
                  <Table label={t(W.workers)} className="mt-3">
                    <THead>
                      <tr>
                        <TH>{t(W.worker)}</TH>
                        <TH>{t('Item')}</TH>
                        <TH className="text-right">{t('Given')}</TH>
                        <TH className="text-right">{t('Finished')}</TH>
                        <TH className="text-right">{t('Rejected')}</TH>
                        <TH className="text-right">{t('Open')}</TH>
                        <TH>
                          <span className="sr-only">{t('Actions')}</span>
                        </TH>
                      </tr>
                    </THead>
                    <TBody>
                      {assignments.map((a) => (
                        <TR key={a.assignmentId}>
                          <TD>
                            <p className="flex flex-wrap items-center gap-2 text-label text-ink">
                              {a.workType === 'OUTSOURCE' ? (a.companyName ?? t('Outsourced')) : (a.employeeName ?? t('No specific worker'))}
                              {a.workType === 'OUTSOURCE' && <Badge tone="production">{t('Outsourced')}</Badge>}
                            </p>
                            <p className="text-caption text-ink-muted">
                              {a.employeeCode ? `${a.employeeCode} · ` : ''}
                              {t(a.workType === 'OUTSOURCE' ? 'Sent {date}' : 'Given {date}', { date: formatDateTime(a.assignedAt) })}
                              {a.createdBy ? ` · ${a.createdBy}` : ''}
                            </p>
                          </TD>
                          <TD className="whitespace-nowrap">
                            {t(a.item)} {a.size}
                          </TD>
                          <TD className="tabular text-right">{formatNumber(a.assignedQty)}</TD>
                          <TD className="tabular text-right">{formatNumber(a.completedQty)}</TD>
                          <TD className={cn('tabular text-right', a.rejectedQty > 0 && 'text-danger')}>{formatNumber(a.rejectedQty)}</TD>
                          <TD className="tabular text-right">
                            {a.openQty > 0 ? (
                              <span className="font-semibold text-ink">{formatNumber(a.openQty)}</span>
                            ) : (
                              <Badge tone="ok">{t('Done')}</Badge>
                            )}
                          </TD>
                          <TD className="whitespace-nowrap text-right">
                            {canEdit && (
                              <IconButton
                                label={t('Edit {name}, {item} {size}', {
                                  name: a.workType === 'OUTSOURCE' ? (a.companyName ?? t('Outsourced')) : (a.employeeName ?? t('No specific worker')),
                                  item: t(a.item),
                                  size: a.size,
                                })}
                                onClick={() => {
                                  const target = editForAssignment(a);
                                  if (target) openEdit(target);
                                }}
                              >
                                <Pencil size={16} strokeWidth={1.8} />
                              </IconButton>
                            )}
                            {canEdit && a.openQty > 0 && (
                              <Button
                                size="sm"
                                onClick={() => open('work', a)}
                                aria-label={t('Record work for {name}, {item} {size}', {
                                  name: a.employeeName ?? t('No specific worker'),
                                  item: t(a.item),
                                  size: a.size,
                                })}
                              >
                                <CheckCheck aria-hidden size={16} strokeWidth={1.8} />
                                {t('Record work')}
                              </Button>
                            )}
                          </TD>
                        </TR>
                      ))}
                    </TBody>
                  </Table>
                )}
              </Card>
            )}

            {/* Per item and size */}
            <Card className="mb-6">
              <CardHeader title={t('{dept} by item and size', { dept: t(name) })} subtitle={t('Pieces in this department')} />
              {active.length === 0 ? (
                <EmptyState
                  icon={<Inbox size={20} strokeWidth={1.8} />}
                  title={t('No pieces here yet')}
                  message={t('Pieces appear here once {dept} sends them.', { dept: t(prevName) })}
                />
              ) : (
                <Table label={t('{dept} by item and size', { dept: t(name) })} className="mt-3">
                  <THead>
                    <tr>
                      <TH>{t('Item')}</TH>
                      <TH>{t('Size')}</TH>
                      <TH className="text-right">{t('To receive')}</TH>
                      <TH className="text-right">{t('Received')}</TH>
                      {config.usesWorkers ? (
                        <>
                          <TH className="text-right">{t('Not assigned')}</TH>
                          {split && <TH className="text-right">{t('Given out')}</TH>}
                          <TH className="text-right">{t(W.withWorkers)}</TH>
                          <TH className="text-right">{t('Finished')}</TH>
                        </>
                      ) : (
                        <>
                          <TH className="text-right">{t('Waiting')}</TH>
                          <TH className="text-right">{t('Packed')}</TH>
                        </>
                      )}
                      <TH className="text-right">{t('Rejected')}</TH>
                      {config.usesWorkers && (
                        <>
                          <TH className="text-right">{t('Sent')}</TH>
                          <TH className="text-right">{t('Ready to send')}</TH>
                        </>
                      )}
                    </tr>
                  </THead>
                  <TBody>
                    {active.map((l) => {
                      // Stitching: the no-size line holds what arrived; size lines hold what tailors work on.
                      const arrive = !split || l.pool;
                      const work = !split || !l.pool;
                      return (
                        <TR key={l.key}>
                          <TD>{t(l.item)}</TD>
                          <TD className="whitespace-nowrap">{l.size ?? <span className="text-ink-muted">{t('No size yet')}</span>}</TD>
                          {num(arrive, l.toReceive, l.toReceive > 0 ? 'font-semibold text-warning' : undefined)}
                          {num(arrive, l.received)}
                          {config.usesWorkers ? (
                            <>
                              {num(arrive, l.notAssigned)}
                              {split && num(true, l.pool ? l.sizedOut : l.received)}
                              {num(work, l.withWorkers)}
                              {num(work, l.done)}
                            </>
                          ) : (
                            <>
                              {num(true, l.waiting)}
                              {num(true, l.done, 'font-semibold text-ink')}
                            </>
                          )}
                          {num(true, l.rejected, l.rejected > 0 ? 'text-danger' : undefined)}
                          {config.usesWorkers && (
                            <>
                              {num(work, l.sent)}
                              {num(work, l.ready, l.ready > 0 ? 'font-semibold text-ink' : undefined)}
                            </>
                          )}
                        </TR>
                      );
                    })}
                  </TBody>
                </Table>
              )}
            </Card>

            {/* Log (Admin only) */}
            {showLog && (
            <Card>
              <CardHeader title={t('Recent {dept} entries', { dept: t(name) })} subtitle={t('Latest first')} />
              {history.length === 0 ? (
                <p className="px-4 pb-5 pt-2 text-body text-ink-muted sm:px-6">{t('No entries yet.')}</p>
              ) : (
                <ul className="divide-y divide-border">
                  {history.map((h) => {
                    const a = ACTION[h.action as keyof typeof ACTION];
                    const label =
                      h.action === 'TRANSFER' && nextName
                        ? t('Sent to {dept}', { dept: t(nextName) })
                        : h.action === 'COMPLETE' && !config.usesWorkers
                          ? t('Packed')
                          : t(a?.label ?? h.action);
                    const editTarget = canEdit ? editForHistory(h) : null;
                    return (
                      <li key={h.id} className="flex flex-wrap items-start justify-between gap-2 px-4 py-3 sm:px-6">
                        <div className="min-w-0">
                          <p className="flex flex-wrap items-center gap-2 text-label text-ink">
                            <Badge tone={a?.tone ?? 'muted'}>{label}</Badge>
                            {h.item && `${t(h.item)} ${h.size ?? ''}`}
                            {h.qty != null && (
                              <span className="tabular">· {tn(t, h.qty, '{n} piece', '{n} pieces', { n: formatNumber(h.qty) })}</span>
                            )}
                            {(h.companyName ?? h.worker) && <span className="text-ink-muted">· {h.companyName ?? h.worker}</span>}
                          </p>
                          {h.reason && <p className="mt-0.5 text-caption text-danger">{h.reason}</p>}
                          {h.editedAt && (
                            <p className="mt-0.5 text-caption text-ink-muted">
                              {t('Edited {when} by {name}', { when: formatDateTime(h.editedAt), name: h.editedBy ?? '–' })}
                            </p>
                          )}
                        </div>
                        <div className="flex items-center gap-2">
                          <p className="text-caption text-ink-muted">
                            {formatDateTime(h.at)} · {h.by}
                          </p>
                          {editTarget && (
                            <IconButton label={t('Edit this entry')} onClick={() => openEdit({ ...editTarget, summary: `${label} · ${editTarget.summary}` })}>
                              <Pencil size={16} strokeWidth={1.8} />
                            </IconButton>
                          )}
                        </div>
                      </li>
                    );
                  })}
                </ul>
              )}
            </Card>
            )}

            {/* Forms */}
            {canEdit && (
              <>
                <EditEntryDrawer
                  key={`edit-${edit.key}`}
                  open={edit.open}
                  target={edit.target}
                  onClose={closeEdit}
                  onSaved={() => {
                    closeEdit();
                    toast(() => tNow('Entry corrected'));
                    reloadAll();
                  }}
                />
                <QtyLinesDrawer
                  key={`receive-${drawer.key}`}
                  open={drawer.kind === 'receive'}
                  formId="receive-pieces-form"
                  idPrefix="recv"
                  hideSize={split}
                  title="Receive pieces · {code}"
                  titleVars={{ code: current[0].product.productCode }}
                  description={
                    split
                      ? 'Count the complete sets that arrived from {dept}. They have no size yet: the size is chosen when giving them to a tailor.'
                      : 'Count the pieces that arrived from {dept} and enter them here.'
                  }
                  descriptionVars={{ dept: t(prevName) }}
                  maxLabel="Sent, not received"
                  inputLabel="Received now"
                  inputAria="{item} {size}: pieces received"
                  fillLabel="Receive all"
                  totalLabel="{n} pieces waiting to be received"
                  submitLabel="Receive {n} pieces"
                  emptySubmitLabel="Receive pieces"
                  overKey="Only {n} were sent and not received yet"
                  emptyKey="Enter the pieces received"
                  lines={toReceive.map((l) => ({ item: l.item, size: l.size, max: l.toReceive }))}
                  submit={(entries, key) => api.receivePieces(current[0].product.productCode, config.path, entries, key)}
                  onClose={close}
                  onSaved={(n) => saved('{code}: {n} pieces received', { n: formatNumber(n) })}
                />
                <RejectPiecesDrawer
                  key={`reject-${drawer.key}`}
                  open={drawer.kind === 'reject'}
                  config={config}
                  productCode={current[0].product.productCode}
                  lines={rejectLines}
                  onClose={close}
                  onSaved={(n) => saved('{code}: {n} pieces rejected', { n: formatNumber(n) })}
                />
                {config.usesWorkers ? (
                  <>
                    <AssignDrawer
                      key={`assign-${drawer.key}`}
                      open={drawer.kind === 'assign'}
                      config={config}
                      productCode={current[0].product.productCode}
                      lines={toAssign}
                      sizes={productSizes}
                      onClose={close}
                      onSaved={(n, worker) =>
                        worker
                          ? saved('{code}: {n} pieces given to {name}', { n: formatNumber(n), name: worker })
                          : saved('{code}: {n} pieces given out', { n: formatNumber(n) })
                      }
                    />
                    <RecordWorkDrawer
                      key={`work-${drawer.key}`}
                      open={drawer.kind === 'work'}
                      assignment={drawer.assignment}
                      onClose={close}
                      onSaved={(done, rejected) =>
                        rejected > 0
                          ? saved('{code}: {done} finished, {rejected} rejected', { done: formatNumber(done), rejected: formatNumber(rejected) })
                          : saved('{code}: {n} pieces finished', { n: formatNumber(done) })
                      }
                    />
                    <QtyLinesDrawer
                      key={`send-${drawer.key}`}
                      open={drawer.kind === 'send'}
                      formId="dept-send-form"
                      idPrefix="dsend"
                      title="Send to {dept} · {code}"
                      titleVars={{ code: current[0].product.productCode, dept: t(nextName!) }}
                      description="Enter how many finished pieces go to {dept} now. {dept} then marks them as received."
                      descriptionVars={{ dept: t(nextName!) }}
                      maxLabel="Ready"
                      inputLabel="Send now"
                      inputAria="{item} {size}: pieces to send"
                      fillLabel="Send all ready"
                      totalLabel="{n} pieces ready to send"
                      submitLabel="Send {n} pieces"
                      emptySubmitLabel="Send pieces"
                      overKey="Only {n} ready to send"
                      emptyKey="Enter the pieces to send"
                      lines={toSend.map((l) => ({ item: l.item, size: l.size, max: l.ready }))}
                      submit={(entries, key) => api.transferPieces(current[0].product.productCode, config.path, entries, key)}
                      onClose={close}
                      onSaved={(n) => saved('{code}: {n} pieces sent to {dept}', { n: formatNumber(n), dept: nextName! })}
                    />
                  </>
                ) : (
                  <QtyLinesDrawer
                    key={`complete-${drawer.key}`}
                    open={drawer.kind === 'complete'}
                    formId="complete-form"
                    idPrefix="pack"
                    title="Mark finished & packed · {code}"
                    titleVars={{ code: current[0].product.productCode }}
                    description="Enter the pieces that are finished and packed. They are then ready to dispatch."
                    maxLabel="Waiting"
                    inputLabel="Packed now"
                    inputAria="{item} {size}: pieces packed"
                    fillLabel="Pack all waiting"
                    totalLabel="{n} pieces waiting to be finished"
                    submitLabel="Mark {n} pieces packed"
                    emptySubmitLabel="Mark packed"
                    overKey="Only {n} pieces are waiting here"
                    emptyKey="Enter the pieces packed"
                    lines={waiting.map((l) => ({ item: l.item, size: l.size, max: l.waiting }))}
                    submit={(entries, key) => api.completePieces(current[0].product.productCode, entries, key)}
                    onClose={close}
                    onSaved={(n) => saved('{code}: {n} pieces packed', { n: formatNumber(n) })}
                  />
                )}
              </>
            )}
          </>
        )}
      </div>
    </div>
  );
};
