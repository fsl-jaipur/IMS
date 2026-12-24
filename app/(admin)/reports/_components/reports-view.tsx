'use client';

import { CloudOff, FileSpreadsheet, FileText, Inbox, RefreshCw } from 'lucide-react';
import { useEffect, useState } from 'react';
import { PageHeader } from '@/components/admin/page-header';
import { RequireRole } from '@/components/admin/require-role';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { EmptyState } from '@/components/ui/empty-state';
import { IconButton } from '@/components/ui/icon-button';
import { Loader } from '@/components/ui/loader';
import { StatCard } from '@/components/ui/stat-card';
import { useApiData } from '@/hooks/use-api-data';
import { api, errorMessage } from '@/lib/api';
import { cn } from '@/lib/cn';
import { formatTime, toIsoDate } from '@/lib/format';
import { useT } from '@/lib/i18n';
import { customRangeError, isEmptyReport, itemsFor, queryFromLink, queryToLink, reportParams, type ReportQuery } from '@/lib/reports';
import { toast } from '@/lib/toast-store';
import type { ReportInfo, Tone } from '@/lib/types';
import { PeriodPicker } from './period-picker';
import { ReportFilters } from './report-filters';
import { ReportList } from './report-list';
import { ReportSectionCard, cellText } from './report-section';

const toneOf = (label: string): Tone => (/reject/i.test(label) ? 'bad' : /pending|open|waiting|low/i.test(label) ? 'warn' : /fabric|meter/i.test(label) ? 'fabric' : 'production');

/** Admin only. Ten reports made by the backend, for a week, month, year or any dates; as tables, Excel or PDF. */
export const ReportsView = () => {
  return (
    <RequireRole roles={['ADMIN']} title="Reports">
      <Reports />
    </RequireRole>
  );
};

const Reports = () => {
  const t = useT();
  const list = useApiData(() => api.reportList(), []);
  const [query, setQuery] = useState<ReportQuery | null>(null);
  useEffect(() => {
    if (list.data) setQuery((q) => q ?? queryFromLink(window.location.search, list.data!, toIsoDate(new Date())));
  }, [list.data]);
  const info = list.data?.find((r) => r.key === query?.key);

  return (
    <>
      <PageHeader title={t('Reports')} subtitle={t('Choose a report and the dates. Download it as Excel or PDF.')} />
      {list.error && !list.data ? (
        <Card>
          <EmptyState
            icon={<CloudOff size={20} strokeWidth={1.8} />}
            title={t('Could not load the reports')}
            message={list.error}
            action={<Button onClick={() => void list.reload()}>{t('Try again')}</Button>}
          />
        </Card>
      ) : list.data && list.data.length === 0 ? (
        <Card>
          <EmptyState icon={<Inbox size={20} strokeWidth={1.8} />} title={t('No reports yet')} message={t('The backend has no reports to show.')} />
        </Card>
      ) : !list.data || !query || !info ? (
        <Loader variant="page" />
      ) : (
        <div className="grid gap-4 lg:grid-cols-[240px_minmax(0,1fr)] lg:gap-6">
          <ReportList
            reports={list.data}
            selected={query.key}
            onSelect={(key) => {
              // The dates stay, and the filters the next report also takes.
              const item = query.filters.item && itemsFor(key).includes(query.filters.item) ? query.filters.item : undefined;
              const { item: _old, ...rest } = query.filters;
              setQuery({ ...query, key, filters: item ? { ...rest, item } : rest });
            }}
          />
          <Report info={info} query={query} onChange={(change) => setQuery({ ...query, ...change })} />
        </div>
      )}
    </>
  );
};

interface ReportProps {
  info: ReportInfo;
  query: ReportQuery;
  onChange: (change: Partial<ReportQuery>) => void;
}

const Report = ({ info, query, onChange }: ReportProps) => {
  const t = useT();
  const datesWrong = query.period === 'custom' && !!customRangeError(query.from, query.to);
  const params = reportParams(query, info);
  const asked = `${info.key}?${params.toString()}`;

  const result = useApiData(async () => (datesWrong ? null : { asked, report: await api.runReport(info.key, params) }), [asked, datesWrong]);
  // Another report's numbers are never shown under this one's name; the same report's stay, faded, while it reloads.
  const data = result.data && result.data.asked.startsWith(`${info.key}?`) ? result.data.report : null;
  const stale = result.loading && data !== null;

  const link = queryToLink(query, info);
  useEffect(() => {
    if (!datesWrong) window.history.replaceState(null, '', link);
  }, [link, datesWrong]);

  const [saving, setSaving] = useState<'xlsx' | 'pdf' | null>(null);
  const download = async (format: 'xlsx' | 'pdf') => {
    setSaving(format);
    try {
      const { blob, name } = await api.reportFile(info.key, params, format);
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = name;
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 10_000);
    } catch (e) {
      toast(() => errorMessage(e));
    } finally {
      setSaving(null);
    }
  };

  return (
    <div className="flex min-w-0 flex-col gap-4">
      <Card className="flex flex-col gap-4 p-4 sm:p-6">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0 max-w-2xl">
            <h2 className="flex flex-wrap items-center gap-2 text-title text-ink">
              {t(info.title)}
              {info.snapshot && <Badge tone="fabric">{t('Position right now')}</Badge>}
            </h2>
            {data?.description && <p className="mt-1 text-body text-ink-muted">{t(data.description)}</p>}
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <IconButton label={t('Refresh')} onClick={() => void result.reload()} disabled={datesWrong}>
              <RefreshCw size={16} strokeWidth={1.8} />
            </IconButton>
            <Button onClick={() => void download('xlsx')} loading={saving === 'xlsx'} disabled={datesWrong || saving !== null}>
              {saving !== 'xlsx' && <FileSpreadsheet aria-hidden size={16} strokeWidth={1.8} />}
              {t('Excel')}
            </Button>
            <Button onClick={() => void download('pdf')} loading={saving === 'pdf'} disabled={datesWrong || saving !== null}>
              {saving !== 'pdf' && <FileText aria-hidden size={16} strokeWidth={1.8} />}
              {t('PDF')}
            </Button>
          </div>
        </div>
        <PeriodPicker query={query} onChange={onChange} />
        {info.snapshot && (
          <p className="text-caption text-ink-muted">{t('This report shows what is there right now. The dates change only the “in the period” table.')}</p>
        )}
        <ReportFilters report={info} values={query.filters} onChange={(filters) => onChange({ filters })} />
      </Card>

      {datesWrong ? null : result.error ? (
        <Card>
          <EmptyState
            icon={<CloudOff size={20} strokeWidth={1.8} />}
            title={t('Could not load this report')}
            message={result.error}
            action={<Button onClick={() => void result.reload()}>{t('Try again')}</Button>}
          />
        </Card>
      ) : !data ? (
        <Card>
          <Loader className="py-14" />
        </Card>
      ) : (
        <div aria-busy={stale} className={cn('flex min-w-0 flex-col gap-4 transition-opacity', stale && 'opacity-50')}>
          {data.summary.length > 0 && (
            <section aria-label={t('Totals')} className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
              {data.summary.map((s) => (
                <StatCard key={s.label} compact tone={toneOf(s.label)} label={t(s.label)} value={cellText(t, s.value, {})} unit={s.unit && s.value !== null ? t(s.unit) : undefined} />
              ))}
            </section>
          )}
          {isEmptyReport(data) ? (
            <Card>
              <EmptyState icon={<Inbox size={20} strokeWidth={1.8} />} title={t('Nothing in this report')} message={t('Nothing was recorded for these dates and filters. Try a longer period.')} />
            </Card>
          ) : (
            data.sections.map((s) => <ReportSectionCard key={`${info.key}-${s.key}`} section={s} />)
          )}
          {data.generatedAt && (
            <p className="text-caption text-ink-muted">{t('Made at {time}. Dates and times are Indian time.', { time: formatTime(data.generatedAt) })}</p>
          )}
        </div>
      )}
    </div>
  );
};
