'use client';

import { ChevronLeft, ChevronRight } from 'lucide-react';
import { Chip } from '@/components/ui/chip';
import { Input } from '@/components/ui/field';
import { IconButton } from '@/components/ui/icon-button';
import { formatMonth, formatReportDate, toIsoDate } from '@/lib/format';
import { useT } from '@/lib/i18n';
import { PERIODS, customRangeError, periodRange, shiftPeriod, type ReportQuery } from '@/lib/reports';

interface PeriodPickerProps {
  query: ReportQuery;
  onChange: (change: Partial<ReportQuery>) => void;
}

/** Week, month or year with arrows to go back and forward, or any two dates. */
export const PeriodPicker = ({ query, onChange }: PeriodPickerProps) => {
  const t = useT();
  const today = toIsoDate(new Date());
  const { period, date } = query;
  const range = period === 'custom' ? null : periodRange(period, date);
  const rangeError = period === 'custom' ? customRangeError(query.from, query.to) : undefined;
  const label = !range
    ? ''
    : period === 'year'
      ? range.from.slice(0, 4)
      : period === 'month'
        ? formatMonth(range.from)
        : `${formatReportDate(range.from, false)} – ${formatReportDate(range.to, false)}`;

  return (
    <div className="flex flex-wrap items-center gap-x-6 gap-y-3">
      <div role="group" aria-label={t('Period')} className="flex flex-wrap gap-2">
        {PERIODS.map((p) => (
          <Chip
            key={p.id}
            pressed={period === p.id}
            onToggle={() =>
              // Custom dates start from the period on screen.
              onChange(p.id === 'custom' && range ? { period: p.id, from: range.from, to: range.to > today ? today : range.to } : { period: p.id })
            }
          >
            {t(p.label)}
          </Chip>
        ))}
      </div>

      {period !== 'custom' && range ? (
        <div className="flex items-center gap-1">
          <IconButton label={t('Earlier')} onClick={() => onChange({ date: shiftPeriod(period, date, -1) })}>
            <ChevronLeft size={18} strokeWidth={1.8} />
          </IconButton>
          <span aria-live="polite" className="tabular min-w-32 text-center text-label text-ink">
            {label}
          </span>
          <IconButton label={t('Later')} disabled={range.to >= today} onClick={() => onChange({ date: shiftPeriod(period, date, 1) })}>
            <ChevronRight size={18} strokeWidth={1.8} />
          </IconButton>
        </div>
      ) : (
        <div className="flex flex-wrap items-center gap-2">
          <label htmlFor="report-from" className="text-label text-ink">
            {t('From')}
          </label>
          <Input
            id="report-from"
            type="date"
            className="!w-40"
            max={today}
            value={query.from}
            invalid={!!rangeError}
            aria-describedby={rangeError ? 'report-range-error' : undefined}
            onChange={(e) => onChange({ from: e.target.value })}
          />
          <label htmlFor="report-to" className="text-label text-ink">
            {t('To')}
          </label>
          <Input
            id="report-to"
            type="date"
            className="!w-40"
            max={today}
            value={query.to}
            invalid={!!rangeError}
            aria-describedby={rangeError ? 'report-range-error' : undefined}
            onChange={(e) => onChange({ to: e.target.value })}
          />
          {rangeError && (
            <p id="report-range-error" role="alert" className="w-full text-caption text-danger">
              {t(rangeError.key)}
            </p>
          )}
        </div>
      )}
    </div>
  );
};
