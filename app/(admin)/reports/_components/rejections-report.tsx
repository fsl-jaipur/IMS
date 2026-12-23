'use client';

import { CloudOff, Download, RefreshCw, ShieldCheck } from 'lucide-react';
import { useCallback, useMemo, useState } from 'react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardHeader } from '@/components/ui/card';
import { EmptyState } from '@/components/ui/empty-state';
import { Input } from '@/components/ui/field';
import { StatCard } from '@/components/ui/stat-card';
import { Table, TBody, TD, TH, THead, TR } from '@/components/ui/table';
import { useApiData } from '@/hooks/use-api-data';
import { useLiveUpdates } from '@/hooks/use-live-updates';
import { api } from '@/lib/api';
import { formatDateTime, formatMeters, formatNumber, toIsoDate } from '@/lib/format';
import { tn, useT } from '@/lib/i18n';
import {
  byDepartment,
  dateRangeError,
  departmentCounts,
  rejectionTotals,
  rejectionsCsv,
  topReasons,
  type DeptFilter,
} from '@/lib/reports';
import { DepartmentChips, ProductSelect } from './report-filters';
import { Loader } from '@/components/ui/loader';

/** Rows drawn on screen; the CSV always has every row. */
const MAX_ROWS = 300;

interface RejectionsReportProps {
  codes: string[];
  productCode: string | null;
  onProductChange: (code: string | null) => void;
}

export const RejectionsReport = ({ codes, productCode, onProductChange }: RejectionsReportProps) => {
  const t = useT();
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [dept, setDept] = useState<DeptFilter>('All');
  const today = toIsoDate(new Date());
  const rangeError = dateRangeError(from, to);

  const { data, error, loading, reload } = useApiData(
    () => (rangeError ? Promise.resolve(null) : api.rejections({ productCode, from, to })),
    [productCode, from, to, !!rangeError],
  );
  const live = useLiveUpdates(useCallback(() => void reload(), [reload]));

  const all = useMemo(() => data ?? [], [data]);
  const counts = useMemo(() => departmentCounts(all), [all]);
  const rows = useMemo(() => byDepartment(all, dept), [all, dept]);
  const totals = useMemo(() => rejectionTotals(rows), [rows]);
  const reasons = useMemo(() => topReasons(rows), [rows]);
  const filtered = !!productCode || !!from || !!to || dept !== 'All';

  const clear = () => {
    onProductChange(null);
    setFrom('');
    setTo('');
    setDept('All');
  };

  const download = () => {
    // A byte-order mark so Excel reads Hindi names and reasons correctly.
    const blob = new Blob(['﻿', rejectionsCsv(rows)], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `rejections-${productCode ?? 'all'}-${today}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <>
      <Card className="mb-6 p-4 sm:p-6">
        <div className="flex flex-wrap items-end gap-4">
          <ProductSelect id="rej-product" codes={codes} value={productCode} onChange={onProductChange} allowAll />
          <div className="flex flex-col gap-1.5">
            <label htmlFor="rej-from" className="text-label text-ink">
              {t('From')}
            </label>
            <Input
              id="rej-from"
              type="date"
              className="w-40"
              max={to || today}
              value={from}
              invalid={!!rangeError}
              aria-describedby={rangeError ? 'rej-range-error' : undefined}
              onChange={(e) => setFrom(e.target.value)}
            />
          </div>
          <div className="flex flex-col gap-1.5">
            <label htmlFor="rej-to" className="text-label text-ink">
              {t('To')}
            </label>
            <Input
              id="rej-to"
              type="date"
              className="w-40"
              min={from || undefined}
              max={today}
              value={to}
              invalid={!!rangeError}
              aria-describedby={rangeError ? 'rej-range-error' : undefined}
              onChange={(e) => setTo(e.target.value)}
            />
          </div>
          {filtered && (
            <Button variant="ghost" onClick={clear}>
              {t('Clear filters')}
            </Button>
          )}
          <div className="ml-auto flex items-center gap-2">
            {data && <Badge tone={live ? 'ok' : 'muted'}>{live ? t('Live') : t('Not live')}</Badge>}
            <Button onClick={download} disabled={rows.length === 0}>
              <Download aria-hidden size={16} strokeWidth={1.8} />
              {t('Download CSV')}
            </Button>
          </div>
        </div>
        {rangeError && (
          <p id="rej-range-error" role="alert" className="mt-2 text-caption text-danger">
            {t(rangeError.key)}
          </p>
        )}
        <div className="mt-4">
          <DepartmentChips value={dept} onChange={setDept} counts={counts} />
        </div>
      </Card>

      {rangeError ? null : loading && !data ? (
        <Card>
          <Loader className="py-14" />
        </Card>
      ) : error && !data ? (
        <Card>
          <EmptyState
            icon={<CloudOff size={20} strokeWidth={1.8} />}
            title={t('Could not load rejections')}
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
            icon={<ShieldCheck size={20} strokeWidth={1.8} />}
            title={t('No rejections')}
            message={filtered ? t('Nothing was rejected for these filters.') : t('Nothing has been rejected yet.')}
            action={filtered ? <Button onClick={clear}>{t('Clear filters')}</Button> : undefined}
          />
        </Card>
      ) : (
        <>
          <section aria-label={t('Rejection totals')} className="mb-6 grid grid-cols-1 gap-4 sm:grid-cols-3">
            <StatCard
              tone="bad"
              label={t('Pieces rejected')}
              value={formatNumber(totals.pieces)}
              note={tn(t, totals.entries, '{n} entry', '{n} entries')}
            />
            <StatCard tone="fabric" label={t('Fabric rejected')} value={formatMeters(totals.meters)} note={t('Old raw material entries')} />
            <StatCard
              tone="warn"
              label={t('Top reason')}
              value={reasons[0] ? tn(t, reasons[0].pieces, '{n} piece', '{n} pieces', { n: formatNumber(reasons[0].pieces) }) : '–'}
              note={reasons[0]?.reason}
            />
          </section>

          {reasons.length > 1 && (
            <Card className="mb-6">
              <CardHeader title={t('Top reasons')} subtitle={t('Most pieces first')} />
              <ul className="divide-y divide-border px-4 pb-2 pt-2 sm:px-6">
                {reasons.map((r) => (
                  <li key={r.reason} className="flex items-center justify-between gap-3 py-2.5">
                    <span className="min-w-0 truncate text-body text-ink">{r.reason}</span>
                    <span className="tabular whitespace-nowrap text-label text-ink-muted">
                      {tn(t, r.pieces, '{n} piece', '{n} pieces', { n: formatNumber(r.pieces) })} ·{' '}
                      {tn(t, r.entries, '{n} entry', '{n} entries')}
                    </span>
                  </li>
                ))}
              </ul>
            </Card>
          )}

          <Card>
            <CardHeader
              title={t('All rejections')}
              subtitle={
                rows.length > MAX_ROWS
                  ? t('Showing the latest {shown} of {n}. Download CSV for all of them.', {
                      shown: formatNumber(MAX_ROWS),
                      n: formatNumber(rows.length),
                    })
                  : t('Latest first')
              }
            />
            <Table label={t('All rejections')} className="mt-3">
              <THead>
                <TR>
                  <TH>{t('When')}</TH>
                  <TH>{t('Product')}</TH>
                  <TH>{t('Department')}</TH>
                  <TH>{t('Item')}</TH>
                  <TH className="text-right">{t('Rejected')}</TH>
                  <TH>{t('Reason')}</TH>
                  <TH>{t('Worker')}</TH>
                  <TH>{t('Recorded by')}</TH>
                </TR>
              </THead>
              <TBody>
                {rows.slice(0, MAX_ROWS).map((r, i) => (
                  <TR key={`${r.at}-${r.productCode}-${r.stage}-${r.item}-${r.size}-${i}`}>
                    <TD className="whitespace-nowrap text-ink-muted">{formatDateTime(r.at)}</TD>
                    <TD className="whitespace-nowrap">{r.productCode}</TD>
                    <TD className="whitespace-nowrap">{t(r.stage)}</TD>
                    <TD className="whitespace-nowrap">{r.part ? `${t(r.item ?? '')} · ${t(r.part)} ${r.size ?? ''}` : r.item ? `${t(r.item)} ${r.size ?? ''}` : '–'}</TD>
                    <TD className="tabular whitespace-nowrap text-right">
                      {r.pieces != null
                        ? r.part === 'Kali'
                          ? tn(t, r.pieces, '{n} set', '{n} sets', { n: formatNumber(r.pieces) })
                          : tn(t, r.pieces, '{n} piece', '{n} pieces', { n: formatNumber(r.pieces) })
                        : r.meters != null
                          ? formatMeters(r.meters)
                          : '–'}
                    </TD>
                    <TD className="min-w-48 text-danger">{r.reason}</TD>
                    <TD className="whitespace-nowrap">{r.worker ?? '–'}</TD>
                    <TD className="whitespace-nowrap text-ink-muted">{r.by}</TD>
                  </TR>
                ))}
              </TBody>
            </Table>
          </Card>
          {error && data && (
            <p role="status" className="mt-3 text-caption text-warning">
              {t('Showing the last numbers loaded.')} {error}
            </p>
          )}
        </>
      )}
    </>
  );
};
