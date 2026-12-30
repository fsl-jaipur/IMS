'use client';

import { CloudOff, PackageCheck, PackageSearch, Pencil, RefreshCw, Scissors, Send, Undo2 } from 'lucide-react';
import { useCallback, useLayoutEffect, useMemo, useRef, useState } from 'react';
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
import { LIVE_ROLES, STAGE_NAME, itemHasSize } from '@/lib/constants';
import { sendersOf, stageCodeOf } from '@/lib/moves';
import { canSeeHistory } from '@/lib/logic';
import { correctionPath, historyCorrection } from '@/lib/corrections';
import { fabricsAtCutting, partsFor, shortParts, type ItemCut } from '@/lib/cutting';
import { formatDateTime, formatMeters, formatNumber, formatShortDate } from '@/lib/format';
import { t as tNow, tn, useT } from '@/lib/i18n';
import { toast } from '@/lib/toast-store';
import { cuttingNote } from '@/lib/product-lists';
import { canCancelHandover, canTakeBack, groupHandovers, piecesOf, planSets } from '@/lib/send-sets';
import { productFabrics } from '@/lib/products';
import type { HistoryEntry, Part } from '@/lib/types';
import { tm } from './msg';
import { MoveDrawer } from './move-drawer';
import { ReceiveDrawer } from './receive-drawer';
import { RejectPiecesDrawer } from './reject-pieces-drawer';
import { RejectedPiecesCard } from './rejected-pieces';
import { ReturnedPiecesCard } from './returned-pieces';
import { ProductList, useSelectedProduct } from './product-list';
import { FabricEstimateCard } from './fabric-estimate';
import { EditEntryDrawer, type EditTarget } from './edit-entry-drawer';
import { balancesByFabric, CuttingMaterialCard, ReceiveAtCuttingDrawer } from './cutting-material';
import { RecordCuttingDrawer } from './record-cutting-drawer';
import { SendSetsDrawer } from './send-sets-drawer';
import { CancelHandoverDrawer } from './cancel-handover-drawer';
import { Loader } from '@/components/ui/loader';

const ACTION_LABEL: Record<string, string> = { CUT: 'Cut', REJECT: 'Rejected', TRANSFER: 'Sent to Stitching', CUTTING_RECEIVE: 'Material received', TRANSFER_CANCEL: 'Handover cancelled', RECEIVE: 'Received', REJECT_RETURNED: 'Rejected', RENEW: 'Renewed', RENEW_CANCEL: 'Renew cancelled', STOCK_IN: 'Leftover put in stock', STOCK_CANCEL: 'Taken out of stock' };
/** Entries visible in the log before it scrolls. */
const LOG_VISIBLE_ROWS = 5;
/** Entries loaded: enough to hold every line of the handovers shown. */
const LOG_LIMIT = 200;
const ACTION_TONE = { CUT: 'production', REJECT: 'bad', TRANSFER: 'ok', CUTTING_RECEIVE: 'fabric', RECEIVE: 'fabric', REJECT_RETURNED: 'bad', RENEW: 'ok' } as const;

/** One item of the Parts cut card: a row per size with the pieces of each part, and how many of the item they complete. */
const ItemSizes = ({ item: i, kaliPerTop }: { item: ItemCut; kaliPerTop: number }) => {
  const t = useT();
  const sized = itemHasSize(i.item);
  const rejected = i.parts.filter((p) => p.rejected > 0);
  const needed = i.parts.filter((p) => p.required).map((p) => p.part);
  // The Dupatta is its own only part: Complete already shows it.
  const columns = sized ? i.parts : [];
  return (
    <section aria-label={t(i.item)} className="rounded-md border border-border">
      <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-border px-3 py-2">
        <h3 className="text-heading text-ink">{t(i.item)}</h3>
        <p className="tabular text-label text-ink">{t('{n} complete', { n: formatNumber(i.sets) })}</p>
      </div>
      <Table label={t('{item} by size', { item: t(i.item) })}>
        <THead>
          <tr>
            {sized && <TH>{t('Size')}</TH>}
            {columns.map((p) => (
              <TH key={p.part} className="text-right">
                {p.part === 'Kali' ? t('Kali (sets)') : t(p.part)}
              </TH>
            ))}
            <TH className="text-right">{t('Complete')}</TH>
            <TH className="text-right">{t('Sent')}</TH>
            <TH className="text-right">{t('Not sent')}</TH>
          </tr>
        </THead>
        <TBody>
          {i.sizes.map((s) => {
            const short = shortParts(s.cut, needed);
            return (
              <TR key={s.size ?? 'none'} className="align-top">
                {sized && <TD className="text-label text-ink">{s.size ?? <span className="text-ink-muted">{t('No size')}</span>}</TD>}
                {columns.map((p) => {
                  const extra = s.extra[p.part] ?? 0;
                  return (
                    <TD key={p.part} className={cn('tabular text-right', short.includes(p.part) && 'font-semibold text-warning')}>
                      {formatNumber(s.cut[p.part] ?? 0)}
                      {p.part === 'Kali' && kaliPerTop > 0 && (s.cut.Kali ?? 0) > 0 && (
                        <span className="block whitespace-nowrap text-caption font-normal text-ink-muted">
                          {t('{n} pieces', { n: formatNumber((s.cut.Kali ?? 0) * kaliPerTop) })}
                        </span>
                      )}
                      {short.includes(p.part) && <span className="block whitespace-nowrap text-caption">{t('Fewest')}</span>}
                      {extra > 0 && <span className="block whitespace-nowrap text-caption font-normal text-ink-muted">{t('{n} extra', { n: formatNumber(extra) })}</span>}
                    </TD>
                  );
                })}
                <TD className="tabular text-right font-semibold text-ink">{formatNumber(s.sets)}</TD>
                <TD className="tabular text-right">{formatNumber(s.sent)}</TD>
                <TD className={cn('tabular text-right', s.ready > 0 ? 'font-semibold text-ink' : 'text-ink-muted')}>{formatNumber(s.ready)}</TD>
              </TR>
            );
          })}
        </TBody>
      </Table>
      {rejected.length > 0 && (
        <p className="border-t border-border px-3 py-2 text-caption text-danger">
          {t('Rejected')}: {rejected.map((p) => `${t(p.part)} ${formatNumber(p.rejected)}`).join(' · ')}
        </p>
      )}
    </section>
  );
};

/** back-*: pieces that another department sent back to Cutting. */
type DrawerKind = 'cut' | 'send' | 'receive' | 'back-receive' | 'back-send' | 'back-reject';

export const CuttingView = () => {
  const t = useT();
  const role = useAuthStore((s) => s.user?.role);
  const canEdit = role === 'ADMIN' || role === 'CUTTING_MANAGER';
  const showLog = canSeeHistory(role);

  const products = useApiData(() => api.departmentProducts('cutting'), []);
  const [code, choose] = useSelectedProduct(products.data ?? undefined);

  // Everything Cutting needs comes from its own route: parts, sets, fabric and receipts.
  const detail = useApiData(async () => (code ? api.cutting(code) : null), [code]);
  // Its own entries (their ids are what a correction needs). Kept apart: the page still works without them.
  const log = useApiData(
    () => (code && showLog ? api.departmentHistory('cutting', code, LOG_LIMIT) : Promise.resolve([] as HistoryEntry[])),
    [code, showLog],
  );
  // Rejected parts one by one; null while the backend cannot renew them.
  const rejections = useApiData(() => (code ? api.rejections('cutting', code) : Promise.resolve(null)), [code]);
  const reloadAll = useCallback(() => {
    void rejections.reload();
    void detail.reload();
    void products.reload();
    void log.reload();
  }, [detail, products, log, rejections]);

  // Only Admin and Account manager may open the live stream (backend rule); others refresh by hand.
  const live = useLiveUpdates(reloadAll, !!role && LIVE_ROLES.includes(role));

  const [drawer, setDrawer] = useState<{ kind: DrawerKind | null; key: number }>({ kind: null, key: 0 });
  const open = (kind: DrawerKind) => setDrawer((d) => ({ kind, key: d.key + 1 }));
  const close = () => setDrawer((d) => ({ ...d, kind: null }));
  const [edit, setEdit] = useState<{ target: EditTarget | null; open: boolean; key: number }>({ target: null, open: false, key: 0 });
  const openEdit = (target: EditTarget) => setEdit((e) => ({ target, open: true, key: e.key + 1 }));
  const closeEdit = () => setEdit((e) => ({ ...e, open: false }));
  const [undo, setUndo] = useState<{ id: string; entries: HistoryEntry[]; open: boolean; key: number }>({ id: '', entries: [], open: false, key: 0 });
  const closeUndo = () => setUndo((u) => ({ ...u, open: false }));
  /** The oldest entry loaded may belong to a handover with more lines than are loaded. */
  const cutOffId = (log.data?.length ?? 0) >= LOG_LIMIT ? log.data![log.data!.length - 1].handoverId : null;

  const current = detail.data && detail.data.productCode === code ? detail.data : null;
  /** Photo and date of the selected product, from the list on the left. */
  const row = products.data?.find((p) => p.productCode === code);
  const items = useMemo(() => (current?.items ?? []).map((i) => i.item), [current]);
  // Fabric it takes: its components plus Top Lining / Bottom Lining when that component has lining.
  const fabrics = useMemo(() => (current ? productFabrics({ items, ...current.lining }) : []), [current, items]);
  const balances = useMemo(() => balancesByFabric(current?.fabric ?? []), [current]);
  // Cutting cuts only fabric it has received.
  const received = useMemo(() => fabricsAtCutting(current?.fabric ?? []), [current]);
  const notReceived = useMemo(() => fabrics.filter((f) => (balances[f]?.sent ?? 0) > 0 && !received[f]), [fabrics, balances, received]);
  const hasFabric = items.some((i) => received[i]);
  const sentButNotReceived = !hasFabric && notReceived.length > 0;
  /** Some fabric was sent to Cutting and is not received yet. */
  const waitingFabric = fabrics.some((f) => (balances[f]?.notYetReceived ?? 0) > 0);
  const history = useMemo(() => (log.loading ? [] : groupHandovers(log.data ?? []).slice(0, 50)), [log.loading, log.data]);
  const activeItems = current?.items.filter((i) => i.parts.some((p) => p.cut || p.rejected) || i.sent) ?? [];
  /** Full sets that can go to Stitching now. */
  const setsToSend = planSets(current?.items ?? []).total;
  const parts = current ? partsFor(current.lining, undefined, items) : [];
  const partLabel = (p: Part) => t(p);
  const shownHistory = history;
  // The log shows 5 entries at a time and scrolls for the rest (rows differ in height, so measure them).
  const logRef = useRef<HTMLUListElement>(null);
  const [logHeight, setLogHeight] = useState<number | null>(null);
  useLayoutEffect(() => {
    const list = logRef.current;
    if (!list) return;
    const measure = () => {
      const rows = Array.from(list.children) as HTMLElement[];
      const fifth = rows[LOG_VISIBLE_ROWS - 1];
      setLogHeight(fifth ? fifth.offsetTop - rows[0].offsetTop + fifth.offsetHeight : null);
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(list);
    return () => observer.disconnect();
  }, [shownHistory, showLog]);

  /** Correction of a cutting log entry: pieces (cut, rejected, sets sent) or fabric meters. */
  const editFor = (h: HistoryEntry): EditTarget | null => {
    const kind = historyCorrection(h, 'cutting');
    if (!kind || !current) return null;
    const fabricOnly = h.qty == null && h.meters != null;
    if (h.qty == null && !fabricOnly) return null;
    // One line of a handover can change only when that breaks no full set in Stitching (the backend refuses it otherwise).
    if (kind === 'handover' && !canTakeBack(current.items, piecesOf([{ ...h, qty: 1 }]))) return null;
    return {
      path: correctionPath(kind, current.productCode, h.id, 'cutting'),
      summary: `${t(ACTION_LABEL[h.action] ?? h.action)} · ${`${h.part ? partLabel(h.part) : h.item ? t(h.item) : ''} ${h.size ?? ''}`.trim()} · ${formatDateTime(h.at)}`,
      label: fabricOnly ? 'Meters' : h.part === 'Kali' ? 'Sets' : 'Pieces',
      decimals: fabricOnly,
      valueKey: fabricOnly ? 'meters' : 'qty',
      current: fabricOnly ? h.meters! : h.qty!,
      ...(h.action === 'REJECT' ? { reason: h.reason } : {}),
    };
  };
  const senders = sendersOf(current?.incoming ?? []);
  const targets = current?.canSendTo ?? null;
  /** Closes the form, says what was saved and loads the new numbers. A department name follows the language. */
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
        note={(p) => tm(t, cuttingNote(p)) ?? ''}
      />

      {/* Selected product */}
      <div className="min-w-0">
        {!code && products.data ? (
          <Card>
            <EmptyState icon={<PackageSearch size={20} strokeWidth={1.8} />} title={t('No products yet')} message={t('Products appear here once {dept} sends them.', { dept: t('Raw material') })} />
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
              <Loader className="relative h-full" />
            </div>
          )
        ) : (
          <>
            <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <ProductImage src={row?.imageUrl ?? null} code={current.productCode} size="md" />
                <div>
                  <h2 className="text-title text-ink">{current.productCode}</h2>
                  <p className="flex flex-wrap items-center gap-2 text-caption text-ink-muted">
                    {row && t('Product added {date}', { date: formatShortDate(row.receivedAt.slice(0, 10)) })}
                    {current.lining.hasTopLining && <Badge tone="fabric">{t('Top has lining')}</Badge>}
                    {current.lining.hasBottomLining && <Badge tone="fabric">{t('Bottom has lining')}</Badge>}
                    {current.kaliPerTop > 0 && <Badge tone="production">{t('Kali ({n})', { n: current.kaliPerTop })}</Badge>}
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
                    {/* First step in Cutting: accept what the store sent. Highlighted while something is waiting. */}
                    <Button
                      variant={waitingFabric ? 'primary' : 'secondary'}
                      onClick={() => open('receive')}
                      disabled={!waitingFabric}
                      title={waitingFabric ? undefined : t('Everything sent to Cutting has been received.')}
                    >
                      <PackageCheck aria-hidden size={16} strokeWidth={1.8} />
                      {t('Receive material')}
                    </Button>
                    <Button
                      onClick={() => open('send')}
                      disabled={setsToSend === 0}
                      title={setsToSend === 0 ? t('No full set is ready. Only full sets leave Cutting.') : undefined}
                    >
                      <Send aria-hidden size={16} strokeWidth={1.8} />
                      {t(targets ? 'Send full sets' : 'Send to Stitching')}
                    </Button>
                    <Button variant={waitingFabric ? 'secondary' : 'primary'} onClick={() => open('cut')} disabled={!hasFabric}>
                      <Scissors aria-hidden size={16} strokeWidth={1.8} />
                      {t('Record cutting')}
                    </Button>
                  </>
                )}
              </div>
            </div>

            {!hasFabric && (
              <p role="status" className="mb-4 rounded-md bg-warning-50 px-4 py-3 text-label text-ink">
                {sentButNotReceived
                  ? t('Raw material has been sent to Cutting but not received yet. Use Receive material before cutting.')
                  : t('No raw material has been sent to Cutting for this product yet. The Raw material department sends it.')}
              </p>
            )}

            <section aria-label={t('Cutting totals')} className="mb-6 grid grid-cols-2 gap-4 xl:grid-cols-4">
              <StatCard
                tone="production"
                label={t('Full sets')}
                value={formatNumber(current.fullSets.complete)}
                unit={t('sets')}
                note={items.map((i) => `1 ${t(i)}`).join(' + ')}
              />
              <StatCard tone="warn" label={t('Ready to send')} value={formatNumber(current.fullSets.ready)} unit={t('sets')} note={t('Complete, not sent yet')} />
              <StatCard
                tone="ok"
                label={t(targets ? 'Sent on' : 'Sent to Stitching')}
                value={formatNumber(current.fullSets.sent)}
                unit={t('sets')}
                note={t('Handed over by Cutting')}
              />
              <StatCard tone="bad" label={t('Rejected')} value={formatNumber(current.rejected)} unit={t('pcs')} note={t('Every rejection has a reason')} />
            </section>

            <CuttingMaterialCard fabrics={fabrics} balances={balances} />
            <FabricEstimateCard estimates={current.estimates} />

            <Card className="mb-6">
              <CardHeader
                title={t('Parts cut')}
                subtitle={tn(t, current.fullSets.complete, '{n} full set', '{n} full sets', { n: formatNumber(current.fullSets.complete) })}
              />
              {activeItems.length === 0 ? (
                <EmptyState
                  icon={<Scissors size={20} strokeWidth={1.8} />}
                  title={t('Nothing cut yet')}
                  message={canEdit && hasFabric ? t('Use Record cutting after each cutting session.') : t('Numbers appear here once Cutting records pieces.')}
                />
              ) : (
                <div className="flex flex-col gap-4 px-4 pb-5 pt-3 sm:px-6">
                  {activeItems.map((i) => (
                    <ItemSizes key={i.item} item={i} kaliPerTop={current.kaliPerTop} />
                  ))}
                </div>
              )}
            </Card>

            <ReturnedPiecesCard
              senders={senders}
              waiting={current.returned}
              canEdit={canEdit}
              onReceive={() => open('back-receive')}
              onSend={targets && targets.length > 0 ? () => open('back-send') : undefined}
              onReject={() => open('back-reject')}
            />
            <RejectedPiecesCard
              key={`rejected-${current.productCode}`}
              productCode={current.productCode}
              path="cutting"
              entries={rejections.data ?? null}
              error={rejections.error && !rejections.data ? rejections.error : null}
              canEdit={canEdit}
              onSaved={saved}
            />

            {showLog && (
            <Card>
              <CardHeader title={t('Recent cutting entries')} subtitle={t('Latest first')} />
              {log.error ? (
                <p role="alert" className="px-4 pb-5 pt-2 text-body text-danger sm:px-6">{log.error}</p>
              ) : history.length === 0 ? (
                <p className="px-4 pb-5 pt-2 text-body text-ink-muted sm:px-6">{t('No entries yet.')}</p>
              ) : (
                <ul ref={logRef} className="divide-y divide-border overflow-y-auto" style={logHeight ? { maxHeight: logHeight } : undefined}>
                  {shownHistory.map((entryRow) => {
                    if (entryRow.kind === 'handover') {
                      const { id, entries } = entryRow;
                      const pieces = piecesOf(entries);
                      const [first] = entries;
                      const canUndo = canEdit && current !== null && id !== cutOffId && canCancelHandover(current.items, log.data ?? [], id);
                      const lineEdit = canEdit && !canUndo && entries.length === 1 && pieces.length > 0 ? editFor(first) : null;
                      return (
                        <li key={id} className="flex flex-wrap items-start justify-between gap-2 px-4 py-3 sm:px-6">
                          <div className="min-w-0">
                            <p className="flex flex-wrap items-center gap-2 text-label text-ink">
                              <Badge tone={pieces.length > 0 ? 'ok' : 'muted'}>{pieces.length > 0 ? (stageCodeOf(first.toStage) ? t('Sent to {dept}', { dept: t(STAGE_NAME[stageCodeOf(first.toStage)!]) }) : t('Sent to Stitching')) : t('Handover cancelled')}</Badge>
                              <span className="tabular">
                                {items
                                  .map((i) => ({ i, qty: pieces.filter((x) => x.item === i).reduce((n, x) => n + x.qty, 0) }))
                                  .filter((x) => x.qty > 0)
                                  .map((x) => `${t(x.i)} ${formatNumber(x.qty)}`)
                                  .join(' · ')}
                              </span>
                            </p>
                            <p className="tabular mt-0.5 text-caption text-ink-muted">
                              {pieces.filter((x) => x.size).map((x) => `${t(x.item)} ${x.size} ${formatNumber(x.qty)}`).join(' · ')}
                            </p>
                          </div>
                          <div className="flex items-center gap-2">
                            <p className="text-caption text-ink-muted">
                              {formatDateTime(first.at)} · {first.by}
                            </p>
                            {lineEdit && (
                              <IconButton label={t('Edit this entry')} onClick={() => openEdit(lineEdit)}>
                                <Pencil size={16} strokeWidth={1.8} />
                              </IconButton>
                            )}
                            {canUndo && (
                              <IconButton
                                label={t('Cancel handover')}
                                variant="danger"
                                onClick={() => setUndo((u) => ({ id, entries: entries.filter((x) => (x.qty ?? 0) > 0), open: true, key: u.key + 1 }))}
                              >
                                <Undo2 size={16} strokeWidth={1.8} />
                              </IconButton>
                            )}
                          </div>
                        </li>
                      );
                    }
                    const h = entryRow.entry;
                    const editTarget = canEdit ? editFor(h) : null;
                    return (
                    <li key={h.id} className="flex flex-wrap items-start justify-between gap-2 px-4 py-3 sm:px-6">
                      <div className="min-w-0">
                        <p className="flex flex-wrap items-center gap-2 text-label text-ink">
                          <Badge tone={ACTION_TONE[h.action as keyof typeof ACTION_TONE] ?? 'muted'}>
                            {t(ACTION_LABEL[h.action] ?? h.action)}
                          </Badge>
                          {h.part ? partLabel(h.part) : h.item ? t(h.item) : null} {h.size}
                          {h.qty != null &&
                            (h.part === 'Kali' ? (
                              <span className="tabular">· {tn(t, h.qty, '{n} set', '{n} sets', { n: formatNumber(h.qty) })}</span>
                            ) : (
                              <span className="tabular">· {tn(t, h.qty, '{n} piece', '{n} pieces', { n: formatNumber(h.qty) })}</span>
                            ))}
                          {h.meters != null && h.meters > 0 && (
                            <span className="tabular text-ink-muted">· {t('{m} fabric', { m: formatMeters(h.meters) })}</span>
                          )}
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
                          <IconButton label={t('Edit this entry')} onClick={() => openEdit(editTarget)}>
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
                <RecordCuttingDrawer
                  key={`cut-${drawer.key}`}
                  open={drawer.kind === 'cut'}
                  productCode={current.productCode}
                  fabrics={received}
                  estimates={current.estimates}
                  notReceived={notReceived}
                  kaliPerTop={current.kaliPerTop}
                  items={items}
                  parts={parts}
                  sizes={current.sizes}
                  onClose={close}
                  onSaved={({ cut, rejected }) => {
                    close();
                    const vars = { code: current.productCode, cut: formatNumber(cut), rejected: formatNumber(rejected) };
                    toast(() =>
                      rejected > 0
                        ? tNow('{code}: {cut} cut, {rejected} rejected', vars)
                        : tNow('{code}: {cut} pieces cut', vars),
                    );
                    reloadAll();
                  }}
                />
                <CancelHandoverDrawer
                  key={`undo-${undo.key}`}
                  open={undo.open}
                  productCode={current.productCode}
                  handoverId={undo.id}
                  entries={undo.entries}
                  onClose={closeUndo}
                  onCancelled={() => {
                    closeUndo();
                    toast(() => tNow('{code}: handover cancelled, the pieces are back in Cutting', { code: current.productCode }));
                    reloadAll();
                  }}
                />
                <ReceiveAtCuttingDrawer
                  key={`receive-${drawer.key}`}
                  open={drawer.kind === 'receive'}
                  productCode={current.productCode}
                  fabrics={fabrics}
                  balances={balances}
                  receipts={current.receipts}
                  onClose={close}
                  onSaved={(lines) => {
                    close();
                    const vars = { code: current.productCode, n: lines };
                    toast(() =>
                      lines === 1 ? tNow('{code}: {n} fabric received in Cutting', vars) : tNow('{code}: {n} fabrics received in Cutting', vars),
                    );
                    reloadAll();
                  }}
                />
                <SendSetsDrawer
                  key={`send-${drawer.key}`}
                  open={drawer.kind === 'send'}
                  productCode={current.productCode}
                  items={current.items}
                  targets={targets}
                  onClose={close}
                  onSaved={(sets, to) => saved('{code}: {n} full sets sent to {dept}', { n: formatNumber(sets), dept: STAGE_NAME[to] })}
                />
                <ReceiveDrawer
                  key={`back-receive-${drawer.key}`}
                  open={drawer.kind === 'back-receive'}
                  productCode={current.productCode}
                  path="cutting"
                  senders={senders}
                  usualSender="Stitching"
                  nameSender
                  onClose={close}
                  onSaved={(n) => saved('{code}: {n} pieces received', { n: formatNumber(n) })}
                />
                <MoveDrawer
                  key={`back-send-${drawer.key}`}
                  open={drawer.kind === 'back-send'}
                  productCode={current.productCode}
                  path="cutting"
                  targets={targets ?? []}
                  suggested="STITCHING"
                  finished={[]}
                  untouched={current.returned}
                  onClose={close}
                  onSaved={(n, to) => saved('{code}: {n} pieces sent to {dept}', { n: formatNumber(n), dept: STAGE_NAME[to] })}
                />
                <RejectPiecesDrawer
                  key={`back-reject-${drawer.key}`}
                  open={drawer.kind === 'back-reject'}
                  path="cutting"
                  productCode={current.productCode}
                  lines={current.returned}
                  onClose={close}
                  onSaved={(n) => saved('{code}: {n} pieces rejected', { n: formatNumber(n) })}
                />
              </>
            )}
          </>
        )}
      </div>
    </div>
  );
};
