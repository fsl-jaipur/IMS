'use client';

import { CheckCheck, CloudOff, Inbox, PackageCheck, PackageSearch, Pencil, RefreshCw, Repeat2, Send, Shirt, UserRoundPlus, XCircle } from 'lucide-react';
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
import { giveSources, sourceKey, workDone } from '@/lib/job-work';
import { ITEMS, LIVE_ROLES, STAGES, itemHasSize } from '@/lib/constants';
import { canSeeHistory } from '@/lib/logic';
import { correctionPath, historyCorrection } from '@/lib/corrections';
import { finishingNote, piecesNote, type ListedProduct } from '@/lib/product-lists';
import type { Msg } from '@/lib/cutting';
import { deptSummary, fullSetsIn, kaliSets, rejectable, type DeptConfig } from '@/lib/departments';
import { movable, sendersOf, stageCodeOf } from '@/lib/moves';
import { renewedFor } from '@/lib/renewals';
import { formatDateTime, formatNumber, formatShortDate } from '@/lib/format';
import { t as tNow, tn, useT } from '@/lib/i18n';
import { toast } from '@/lib/toast-store';
import type { Assignment, HistoryEntry, JobWorkType, Role, StageCode } from '@/lib/types';
import { AssignDrawer } from './assign-drawer';
import { EditEntryDrawer, type EditTarget } from './edit-entry-drawer';
import { FinishingSetsCard } from './finishing-sets';
import { MoveDrawer } from './move-drawer';
import { ReceiveDrawer } from './receive-drawer';
import { RejectedPiecesCard } from './rejected-pieces';
import { tm } from './msg';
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
  RENEW: { label: 'Renewed', tone: 'ok' },
  RENEW_CANCEL: { label: 'Renew cancelled', tone: 'muted' },
} as const;

type DrawerKind = 'receive' | 'assign' | 'reject' | 'send' | 'move' | 'complete' | 'work' | null;

export const DepartmentView = ({ config }: { config: DeptConfig }) => {
  const t = useT();
  const role = useAuthStore((s) => s.user?.role);
  const canEdit = role === 'ADMIN' || role === MANAGER[config.code];
  const showLog = canSeeHistory(role);
  const W = WORDS[config.code];
  const name = STAGE_NAME(config.code);
  const prevName = STAGE_NAME(config.prev);
  const nextName = config.next ? STAGE_NAME(config.next) : null;

  // The list's line under each product differs per department, so it is made where the list's type is known.
  const products = useApiData(async (): Promise<(ListedProduct & { note: Msg })[]> => {
    if (config.path === 'finishing') return (await api.departmentProducts('finishing')).map((p) => ({ ...p, note: finishingNote(p) }));
    return (await api.departmentProducts(config.path)).map((p) => ({ ...p, note: piecesNote(p) }));
  }, [config.path]);
  const [code, choose] = useSelectedProduct(products.data ?? undefined);

  // Everything comes from this department's own route: its numbers, what is on its way here, its workers' pieces.
  const detail = useApiData(async () => (code ? api.department(config.path, code) : null), [code, config.path]);
  // This department's own entries (their ids are what a correction needs). Kept apart: the page still works without them.
  const log = useApiData(
    () => (code && showLog ? api.departmentHistory(config.path, code) : Promise.resolve([] as HistoryEntry[])),
    [code, config.path, showLog],
  );
  // Finishing only: sets formed from the finished pieces, and bundles.
  const finishing = config.code === 'FINISHING';
  const sets = useApiData(() => (code && finishing ? api.finishingSets(code) : Promise.resolve(null)), [code, finishing]);
  // Rejected pieces one by one; null while the backend cannot renew them.
  const rejections = useApiData(() => (code ? api.rejections(config.path, code) : Promise.resolve(null)), [code, config.path]);
  const reloadAll = useCallback(() => {
    void rejections.reload();
    void detail.reload();
    void products.reload();
    void log.reload();
    void sets.reload();
  }, [detail, products, log, sets, rejections]);
  const live = useLiveUpdates(reloadAll, !!role && LIVE_ROLES.includes(role));

  const jobTypes = useApiData<JobWorkType[] | null>(() => (config.code === 'JOB_WORK' ? api.jobWorkTypes() : Promise.resolve(null)), [config.code]);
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

  const current = detail.data && detail.data.productCode === code ? detail.data : null;
  /** Date of the selected product, from the list on the left. */
  const row = products.data?.find((p) => p.productCode === code);
  const kaliPerTop = current?.product.hasKali ? Number(current.product.kaliPerTop) || 0 : 0;
  const summary = useMemo(() => (current ? deptSummary(config, current, current.product.sizes) : null), [current, config]);
  const history = log.loading ? [] : (log.data ?? []).slice(0, 20);
  const assignments = useMemo(
    () => (current ? [...current.assignments].sort((a, b) => Number(b.openQty > 0) - Number(a.openQty > 0)) : []),
    [current],
  );

  /** Correction of a log entry, or null when that kind of entry is corrected elsewhere (or not at all). */
  const editForHistory = (h: HistoryEntry): EditTarget | null => {
    const kind = historyCorrection(h, config.path);
    if (!kind || h.qty == null || !current) return null;
    return {
      path: correctionPath(kind, current.productCode, h.id, config.path),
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
      path: correctionPath(outsourced ? 'outsource' : 'assignment', current.productCode, a.assignmentId, config.path),
      summary: `${outsourced ? (a.companyName ?? t('Outsourced')) : (a.employeeName ?? t('No specific worker'))} · ${`${t(a.item)} ${a.size ?? ''}`.trim()}`,
      label: 'Pieces given',
      valueKey: 'qty',
      current: a.assignedQty,
      noZero: true,
      // Both fields are always sent: the company, or the worker the pieces stay with.
      ...(outsourced ? { companyName: a.companyName ?? '' } : { employeeId: a.employeeId }),
      ...(jobTypes.data ? { jobType: { types: jobTypes.data, typeId: a.jobWorkTypeId ?? null } } : {}),
    };
  };

  /** What was done on the pieces before this assignment. */
  const worksBefore = (a: Assignment) =>
    workDone(current?.assignments ?? [], a.assignmentId)
      .slice(0, -1)
      .map((d) => [d.type ?? t('Job work'), d.by && `(${d.by})`].filter(Boolean).join(' '))
      .join(' → ') || t('Job work');

  const kali = kaliSets(current?.summary ?? []);
  const T = summary?.totals;
  const lines = summary?.lines ?? [];
  const active = lines.filter((l) => l.toReceive || l.received);
  const items = current?.product.items ?? ITEMS;
  // Full sets first, as in Cutting; the pieces beside them, because work is given out per piece.
  const setsToReceive = fullSetsIn(lines, items, (l) => l.toReceive);
  const setsReady = fullSetsIn(lines, items, (l) => l.ready);
  /** Card numbers: full sets with the pieces in the note; loose pieces that make no set are shown as pieces. */
  const inSets = (sets: number, pieces: number, note: string) =>
    sets > 0 || pieces === 0
      ? { value: formatNumber(sets), unit: t('sets'), note: pieces > 0 ? `${tn(t, pieces, '{n} piece', '{n} pieces', { n: formatNumber(pieces) })} · ${note}` : note }
      : { value: formatNumber(pieces), unit: t('pcs'), note };
  const toReceive = lines.filter((l) => l.toReceive > 0);
  const senders = sendersOf(current?.incoming ?? []);
  /** Who sent what is waiting to be received. */
  const senderNames = (senders.length > 0 ? senders.map((s) => (s.from ? STAGE_NAME(s.from) : prevName)) : [prevName]).map((x) => t(x)).join(', ');
  // Any department, as soon as the backend says which ones. Until then only the next one.
  const targets = current?.canSendTo ?? null;
  const finishedHere = movable(config, lines, true);
  const untouched = movable(config, lines, false);
  const renewedByLine = Object.fromEntries(lines.map((l) => [l.key, renewedFor(rejections.data ?? [], l.item, l.size)]).filter(([, v]) => v.length > 0));
  // Job Work: kinds of work, and finished pieces that go for more work. Both switch on when the backend has them.
  const moreWork = config.code === 'JOB_WORK' && jobTypes.data !== null;
  const toAssign = giveSources(lines, current?.assignments ?? [], moreWork);
  const toSend = lines.filter((l) => l.ready > 0);
  const waiting = lines.filter((l) => l.waiting > 0);
  const rejectLines = lines.filter((l) => rejectable(config, l) > 0).map((l) => ({ item: l.item, size: l.size, max: rejectable(config, l) }));
  const canReject = rejectLines.length > 0;
  const num = (v: number, className?: string) => <TD className={cn('tabular text-right', className)}>{formatNumber(v)}</TD>;

  /** Success message; a department name in it is translated when shown, so it follows the language switch. */
  const saved = (key: string, vars: Record<string, string | number>) => {
    close();
    const all: Record<string, string | number> = { code: current!.productCode, ...vars };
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
        products={products.data ?? undefined}
        loading={products.loading}
        selected={code}
        onSelect={choose}
        note={(p) => tm(t, p.note) ?? ''}
      />

      <div className="min-w-0">
        {!code && products.data ? (
          <Card>
            <EmptyState icon={<PackageSearch size={20} strokeWidth={1.8} />} title={t('No products yet')} message={t('Products appear here once {dept} sends them.', { dept: t(prevName) })} />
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
                <ProductImage src={current.product.imageUrl} code={current.productCode} size="md" />
                <div>
                  <h2 className="text-title text-ink">{current.productCode}</h2>
                  <p className="flex flex-wrap items-center gap-2 text-caption text-ink-muted">
                    {row && t('Product added {date}', { date: formatShortDate(row.receivedAt.slice(0, 10)) })}
                    {kaliPerTop > 0 && <Badge tone="production">{t('Kali ({n})', { n: kaliPerTop })}</Badge>}
                    {!!role && LIVE_ROLES.includes(role) && (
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
                    {targets && targets.length > 0 && (
                      <Button onClick={() => open('move')} disabled={finishedHere.length + untouched.length === 0}>
                        <Send aria-hidden size={16} strokeWidth={1.8} />
                        {t('Send pieces')}
                      </Button>
                    )}
                    {config.usesWorkers ? (
                      <>
                        {!targets && (
                          <Button onClick={() => open('send')} disabled={toSend.length === 0}>
                            <Send aria-hidden size={16} strokeWidth={1.8} />
                            {t('Send to {dept}', { dept: t(nextName!) })}
                          </Button>
                        )}
                        <Button variant="primary" onClick={() => open('assign')} disabled={toAssign.length === 0 || (config.code === 'JOB_WORK' && jobTypes.loading && !jobTypes.data)}>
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

            {kaliPerTop > 0 && (
              <section
                aria-label={t('Kali sets in {dept}', { dept: t(name) })}
                className="mb-4 flex flex-wrap items-center gap-x-5 gap-y-1 rounded-md border border-production-200 bg-production-50 px-4 py-2.5 text-caption"
              >
                <span className="text-label text-production-700">{t('Kali sets ({n} pieces each)', { n: kaliPerTop })}</span>
                {(
                  [
                    ['Received', kali.received],
                    ['Here now', kali.here],
                    ['Done', kali.done],
                    ...(finishing ? [] : [['Sent on', kali.sent] as const]),
                  ] as const
                ).map(([k, v]) => (
                  <span key={k} className="text-ink-muted">
                    {t(k)} <span className="tabular font-semibold text-ink">{formatNumber(v)}</span>
                  </span>
                ))}
              </section>
            )}

            {T.toReceive > 0 && (
              <div role="status" className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-md bg-warning-50 px-4 py-3">
                <p className="text-label text-ink">
                  {setsToReceive > 0
                    ? tn(t, setsToReceive, '{n} full set ({p} pieces) sent by {dept} is waiting to be received.', '{n} full sets ({p} pieces) sent by {dept} are waiting to be received.', {
                        n: formatNumber(setsToReceive),
                        p: formatNumber(T.toReceive),
                        dept: senderNames,
                      })
                    : tn(t, T.toReceive, '{n} piece sent by {dept} is waiting to be received.', '{n} pieces sent by {dept} are waiting to be received.', {
                        n: formatNumber(T.toReceive),
                        dept: senderNames,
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
              <StatCard tone="fabric" label={t('To receive')} {...inSets(setsToReceive, T.toReceive, t('Sent by {dept}', { dept: senderNames }))} />
              {config.usesWorkers ? (
                <>
                  <StatCard tone="warn" label={t('Not assigned')} value={formatNumber(T.notAssigned)} unit={t('pcs')} note={t('Received, not given out')} />
                  <StatCard tone="production" label={t(W.withWorkers)} value={formatNumber(T.withWorkers)} unit={t('pcs')} note={t('Being worked on')} />
                  <StatCard
                    tone="ok"
                    label={t('Ready to send')}
                    {...inSets(setsReady, T.ready, targets ? t('{n} sent on', { n: formatNumber(T.sent) }) : t('{n} sent to {dept}', { n: formatNumber(T.sent), dept: t(nextName!) }))}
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
                              {a.jobWorkTypeName && <Badge tone="fabric">{a.jobWorkTypeName}</Badge>}
                            </p>
                            <p className="text-caption text-ink-muted">
                              {a.employeeCode ? `${a.employeeCode} · ` : ''}
                              {t(a.workType === 'OUTSOURCE' ? 'Sent {date}' : 'Given {date}', { date: formatDateTime(a.assignedAt) })}
                              {a.createdBy ? ` · ${a.createdBy}` : ''}
                            </p>
                            {a.fromAssignmentId != null && (
                              <p className="text-caption text-ink-muted">{t('After: {work}', { work: worksBefore(a) })}</p>
                            )}
                          </TD>
                          <TD className="whitespace-nowrap">
                            {t(a.item)} {a.size}
                          </TD>
                          <TD className="tabular text-right">{formatNumber(a.assignedQty)}</TD>
                          <TD className="tabular text-right">
                            {formatNumber(a.completedQty)}
                            {(a.reassignedQty ?? 0) > 0 && (
                              <span className="block whitespace-nowrap text-caption text-ink-muted">{t('{n} went for more work', { n: formatNumber(a.reassignedQty!) })}</span>
                            )}
                          </TD>
                          <TD className={cn('tabular text-right', a.rejectedQty > 0 && 'text-danger')}>{formatNumber(a.rejectedQty)}</TD>
                          <TD className="tabular text-right">
                            {a.openQty > 0 ? (
                              <span className="font-semibold text-ink">{formatNumber(a.openQty)}</span>
                            ) : (
                              <Badge tone="ok">{t('Done')}</Badge>
                            )}
                          </TD>
                          <TD className="whitespace-nowrap text-right">
                            <div className="flex items-center justify-end gap-2">
                            {canEdit && (
                              <IconButton
                                label={t('Edit {name}, {item} {size}', {
                                  name: a.workType === 'OUTSOURCE' ? (a.companyName ?? t('Outsourced')) : (a.employeeName ?? t('No specific worker')),
                                  item: t(a.item),
                                  size: a.size ?? '',
                                })}
                                onClick={() => {
                                  const target = editForAssignment(a);
                                  if (target) openEdit(target);
                                }}
                              >
                                <Pencil size={16} strokeWidth={1.8} />
                              </IconButton>
                            )}
                            <div className="flex flex-col items-stretch gap-2 empty:hidden">
                            {canEdit && toAssign.some((l) => l.fromAssignmentId === a.assignmentId) && (
                              <Button
                                size="sm"
                                onClick={() => open('assign', a)}
                                aria-label={t('More work for {item} {size}', { item: t(a.item), size: a.size ?? '' }).trim()}
                              >
                                <Repeat2 aria-hidden size={16} strokeWidth={1.8} />
                                {t('More work')}
                              </Button>
                            )}
                            {canEdit && a.openQty > 0 && (
                              <Button
                                size="sm"
                                onClick={() => open('work', a)}
                                aria-label={t('Record work for {name}, {item} {size}', {
                                  name: a.employeeName ?? t('No specific worker'),
                                  item: t(a.item),
                                  size: a.size ?? '',
                                })}
                              >
                                <CheckCheck aria-hidden size={16} strokeWidth={1.8} />
                                {t('Record work')}
                              </Button>
                            )}
                            </div>
                            </div>
                          </TD>
                        </TR>
                      ))}
                    </TBody>
                  </Table>
                )}
              </Card>
            )}

            {finishing && (
              <FinishingSetsCard
                productCode={current.productCode}
                items={items}
                sets={sets.loading ? null : sets.data}
                error={sets.error}
                canEdit={canEdit}
                onSaved={saved}
              />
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
                <div className="flex flex-col gap-4 px-4 pb-5 pt-3 sm:px-6">
                  {ITEMS.map((item) => {
                    const own = active.filter((l) => l.item === item);
                    if (own.length === 0) return null;
                    const sum = (pick: (l: (typeof own)[number]) => number) => formatNumber(own.reduce((x, l) => x + pick(l), 0));
                    return (
                      <section key={item} aria-label={t(item)} className="rounded-md border border-border">
                        <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-border px-3 py-2">
                          <h3 className="text-heading text-ink">{t(item)}</h3>
                          <p className="tabular text-label text-ink">
                            {t('{a} of {b} received', { a: sum((l) => l.received), b: sum((l) => l.received + l.toReceive) })}
                          </p>
                        </div>
                        <Table label={t('{item} by size', { item: t(item) })}>
                          <THead>
                            <tr>
                              {itemHasSize(item) && <TH>{t('Size')}</TH>}
                              <TH className="text-right">{t('To receive')}</TH>
                              <TH className="text-right">{t('Received')}</TH>
                              {config.usesWorkers ? (
                                <>
                                  <TH className="text-right">{t('Not assigned')}</TH>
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
                            {own.map((l) => (
                              <TR key={l.key}>
                                {itemHasSize(item) && <TD className="whitespace-nowrap text-label text-ink">{l.size ?? <span className="text-ink-muted">{t('No size')}</span>}</TD>}
                                {num(l.toReceive, l.toReceive > 0 ? 'font-semibold text-warning' : undefined)}
                                {num(l.received)}
                                {config.usesWorkers ? (
                                  <>
                                    {num(l.notAssigned)}
                                    {num(l.withWorkers)}
                                    {num(l.done)}
                                  </>
                                ) : (
                                  <>
                                    {num(l.waiting)}
                                    {num(l.done, 'font-semibold text-ink')}
                                  </>
                                )}
                                <TD className={cn('tabular text-right', l.rejected > 0 && 'text-danger')}>
                                  {formatNumber(l.rejected)}
                                  {l.renewed > 0 && <span className="block whitespace-nowrap text-caption font-normal text-ink-muted">{t('{n} renewed', { n: formatNumber(l.renewed) })}</span>}
                                </TD>
                                {config.usesWorkers && (
                                  <>
                                    {num(l.sent)}
                                    {num(l.ready, l.ready > 0 ? 'font-semibold text-ink' : undefined)}
                                  </>
                                )}
                              </TR>
                            ))}
                          </TBody>
                        </Table>
                      </section>
                    );
                  })}
                </div>
              )}
            </Card>

            <RejectedPiecesCard
              key={`rejected-${current.productCode}`}
              productCode={current.productCode}
              path={config.path}
              entries={rejections.data ?? null}
              error={rejections.error && !rejections.data ? rejections.error : null}
              canEdit={canEdit}
              onSaved={saved}
            />

            {/* Log */}
            {showLog && (
            <Card>
              <CardHeader title={t('Recent {dept} entries', { dept: t(name) })} subtitle={t('Latest first')} />
              {log.error ? (
                <p role="alert" className="px-4 pb-5 pt-2 text-body text-danger sm:px-6">{log.error}</p>
              ) : history.length === 0 ? (
                <p className="px-4 pb-5 pt-2 text-body text-ink-muted sm:px-6">{t('No entries yet.')}</p>
              ) : (
                <ul className="divide-y divide-border">
                  {history.map((h) => {
                    const a = ACTION[h.action as keyof typeof ACTION];
                    const label =
                      h.action === 'TRANSFER' && (stageCodeOf(h.toStage) || nextName)
                        ? t('Sent to {dept}', { dept: t(stageCodeOf(h.toStage) ? STAGE_NAME(stageCodeOf(h.toStage)!) : nextName!) })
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
                            {h.pieceNo && <span className="tabular">· {h.pieceNo}</span>}
                            {h.jobWorkTypeName && <span className="text-ink-muted">· {h.jobWorkTypeName}</span>}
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
                <ReceiveDrawer
                  key={`receive-${drawer.key}`}
                  open={drawer.kind === 'receive'}
                  productCode={current.productCode}
                  path={config.path}
                  senders={senders}
                  usualSender={prevName}
                  nameSender={current.canSendTo !== null}
                  onClose={close}
                  onSaved={(n) => saved('{code}: {n} pieces received', { n: formatNumber(n) })}
                />
                {targets && (
                  <MoveDrawer
                    key={`move-${drawer.key}`}
                    open={drawer.kind === 'move'}
                    productCode={current.productCode}
                    path={config.path}
                    targets={targets}
                    suggested={config.next}
                    finished={finishedHere}
                    untouched={untouched}
                    onClose={close}
                    onSaved={(n, to) => saved('{code}: {n} pieces sent to {dept}', { n: formatNumber(n), dept: STAGE_NAME(to) })}
                  />
                )}
                <RejectPiecesDrawer
                  key={`reject-${drawer.key}`}
                  open={drawer.kind === 'reject'}
                  path={config.path}
                  productCode={current.productCode}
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
                      productCode={current.productCode}
                      lines={toAssign}
                      renewed={renewedByLine}
                      startWith={drawer.kind === 'assign' && drawer.assignment ? { key: sourceKey(drawer.assignment.assignmentId), outsource: drawer.assignment.workType === 'OUTSOURCE' } : null}
                      jobTypes={jobTypes.data}
                      jobTypesError={jobTypes.error}
                      onTypeAdded={() => void jobTypes.reload()}
                      companies={[...new Set(current.assignments.flatMap((a) => (a.companyName ? [a.companyName] : [])))]}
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
                      stagePath={config.path}
                      assignment={drawer.assignment}
                      onClose={close}
                      onSaved={(done, rejected) =>
                        rejected > 0
                          ? saved('{code}: {done} finished, {rejected} rejected', { done: formatNumber(done), rejected: formatNumber(rejected) })
                          : saved('{code}: {n} pieces finished', { n: formatNumber(done) })
                      }
                    />
                    {!targets && (
                    <QtyLinesDrawer
                      key={`send-${drawer.key}`}
                      open={drawer.kind === 'send'}
                      formId="dept-send-form"
                      idPrefix="dsend"
                      title="Send to {dept} · {code}"
                      titleVars={{ code: current.productCode, dept: t(nextName!) }}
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
                      submit={(entries, key) => api.transferPieces(current.productCode, config.path, entries, key)}
                      onClose={close}
                      onSaved={(n) => saved('{code}: {n} pieces sent to {dept}', { n: formatNumber(n), dept: nextName! })}
                    />
                    )}
                  </>
                ) : (
                  <QtyLinesDrawer
                    key={`complete-${drawer.key}`}
                    open={drawer.kind === 'complete'}
                    formId="complete-form"
                    idPrefix="pack"
                    title="Mark finished & packed · {code}"
                    titleVars={{ code: current.productCode }}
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
                    submit={(entries, key) => api.completePieces(current.productCode, entries, key)}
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
