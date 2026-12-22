'use client';

import { StackedBar, Swatch } from '@/components/ui/stacked-bar';
import { FLOW_COLORS } from '@/lib/chart-colors';
import { cn } from '@/lib/cn';
import { noTailorYet, stageOf } from '@/lib/dashboard';
import { formatNumber } from '@/lib/format';
import { useT } from '@/lib/i18n';
import type { Overview, StageCode } from '@/lib/types';

/** One bar for every cut piece, then a panel per department. */
export const FlowOverview = ({ overview }: { overview: Overview }) => {
  const t = useT();
  const o = overview;
  const cutting = stageOf(o, 'CUTTING');
  const transitFrom = (code: StageCode) => o.inTransit.filter((x) => x.fromStage === code).reduce((s, x) => s + x.pieces, 0);
  const onTheWay = o.inTransit.reduce((s, x) => s + x.pieces, 0);
  const rejectedAfter = Math.max(0, o.totals.totalRejected - (cutting?.rejected ?? 0));

  const parts = [
    { key: 'waiting', label: t('Cut, not sent'), value: cutting?.inDepartment ?? 0, color: FLOW_COLORS.waiting, note: t('waiting in cutting') },
    { key: 'inProduction', label: t('In production'), value: o.totals.inProduction, color: FLOW_COLORS.inProduction, note: t('stitching to finishing') },
    { key: 'onTheWay', label: t('On the way'), value: onTheWay, color: FLOW_COLORS.onTheWay, note: t('sent, not yet received') },
    { key: 'packed', label: t('Packed, ready'), value: o.totals.packedReady, color: FLOW_COLORS.packed, note: t('of everything cut') },
    { key: 'rejected', label: t('Rejected after cutting'), value: rejectedAfter, color: FLOW_COLORS.rejected, note: '' },
  ];
  const total = parts.reduce((s, p) => s + p.value, 0);
  const pct = (v: number) => (total > 0 ? Math.round((v / total) * 100) : 0);

  return (
    <section className="min-w-0 rounded-lg border border-border bg-surface-0 shadow-card">
      <div className="px-4 pt-5 sm:px-6">
        <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
          <h2 className="text-heading text-ink">{t('Where the {n} cut pieces are now', { n: formatNumber(total) })}</h2>
          {cutting && (
            <p className="text-caption font-normal text-ink-muted">
              {t('{a} pieces came through cutting, {b} were rejected there', { a: formatNumber(cutting.received), b: formatNumber(cutting.rejected) })}
            </p>
          )}
        </div>

        <StackedBar className="mt-4 h-6" segments={parts} />

        <dl className="mt-4 grid grid-cols-2 gap-x-4 gap-y-4 pb-5 sm:grid-cols-3 lg:grid-cols-5">
          {parts.map((p) => (
            <div key={p.key} className="min-w-0">
              <dt className="flex items-center gap-1.5 text-caption text-ink-muted">
                <Swatch color={p.color} />
                {p.label}
              </dt>
              <dd className="tabular mt-1 text-numeral text-ink">{formatNumber(p.value)}</dd>
              <dd className="text-caption font-normal text-ink-muted">
                {p.key === 'packed'
                  ? t('{p}% of everything cut', { p: pct(p.value) })
                  : p.key === 'rejected'
                    ? t('{n} in all, with cutting', { n: formatNumber(o.totals.totalRejected) })
                    : `${pct(p.value)}% · ${p.note}`}
              </dd>
            </div>
          ))}
        </dl>
      </div>

      <ol className="grid gap-2 border-t border-border p-3 sm:grid-cols-2 sm:gap-3 sm:p-5 xl:grid-cols-4" aria-label={t('Departments')}>
        <Dept
          title={`1. ${t('Cutting')}`}
          here={cutting?.inDepartment ?? 0}
          now={[
            [t('Done, not sent'), cutting?.doneNotSent ?? 0],
            [t('In progress'), cutting?.waitingOrInProgress ?? 0],
          ]}
          totals={[
            [t('Received'), cutting?.received ?? 0],
            [t('Rejected'), cutting?.rejected ?? 0],
            [t('Sent on'), cutting?.sentOn ?? 0],
          ]}
          footer={[t('On the way to stitching'), transitFrom('CUTTING')]}
        />
        <DeptFor code="STITCHING" index={2} o={o} footer={[t('On the way from here'), transitFrom('STITCHING')]}
          now={(s) => [
            [t('No tailor yet'), noTailorYet(o)],
            [t('With tailors'), o.tailors.reduce((sum, w) => sum + w.open, 0)],
            [t('Done, not sent'), s?.doneNotSent ?? 0],
          ]}
        />
        <DeptFor code="JOB_WORK" index={3} o={o} footer={[t('On the way to finishing'), transitFrom('JOB_WORK')]}
          now={(s) => [
            [t('In progress'), s?.waitingOrInProgress ?? 0],
            [t('Done, not sent'), s?.doneNotSent ?? 0],
          ]}
        />
        <DeptFor code="FINISHING" index={4} o={o} footer={[t('Packed, ready'), o.totals.packedReady]} footerTone="ok"
          now={(s) => [[t('In progress'), s?.waitingOrInProgress ?? 0]]}
        />
      </ol>
    </section>
  );
};

type Line = [string, number];
type StageRow = ReturnType<typeof stageOf>;

const DeptFor = ({
  code,
  index,
  o,
  now,
  footer,
  footerTone,
}: {
  code: StageCode;
  index: number;
  o: Overview;
  now: (s: StageRow) => Line[];
  footer: Line;
  footerTone?: 'ok';
}) => {
  const t = useT();
  const s = stageOf(o, code);
  const names: Record<StageCode, string> = { CUTTING: 'Cutting', STITCHING: 'Stitching', JOB_WORK: 'Job Work', FINISHING: 'Finishing' };
  return (
    <Dept
      title={`${index}. ${t(names[code])}`}
      here={s?.inDepartment ?? 0}
      now={now(s)}
      totals={[
        [t('Received'), s?.received ?? 0],
        [t('Rejected'), s?.rejected ?? 0],
        [t('Sent on'), s?.sentOn ?? 0],
      ]}
      footer={footer}
      footerTone={footerTone}
    />
  );
};

const Dept = ({ title, here, now, totals, footer, footerTone }: { title: string; here: number; now: Line[]; totals: Line[]; footer: Line; footerTone?: 'ok' }) => {
  const t = useT();
  // Phones: name and pieces on one line, then "now" and totals side by side, so the four boxes stay short.
  // From sm up: stacked, totals pushed to the bottom so the boxes in a row line up.
  return (
    <li className="flex min-w-0 flex-col rounded-md bg-production-50 p-3 sm:p-4">
      <div className="flex items-baseline justify-between gap-2 sm:block">
        <p className="text-label text-production-700">{title}</p>
        <p className="text-production-700 sm:mt-1">
          <span className="tabular text-title sm:text-numeral">{formatNumber(here)}</span>{' '}
          <span className="text-caption font-normal sm:text-label">{t('pieces here')}</span>
        </p>
      </div>
      <div className="mt-2 grid flex-1 grid-cols-2 gap-x-3 sm:mt-3 sm:flex sm:flex-col">
        <dl className="flex flex-col gap-1 text-caption sm:gap-1.5">
          {now.map(([k, v]) => (
            <div key={k} className="flex justify-between gap-2">
              <dt className="font-normal text-ink">{k}</dt>
              <dd className="tabular font-semibold text-ink">{formatNumber(v)}</dd>
            </div>
          ))}
        </dl>
        <div aria-hidden className="hidden min-h-3 flex-1 sm:block" />
        <dl className="flex flex-col gap-1 border-l border-production-200 pl-3 text-caption sm:gap-1.5 sm:border-l-0 sm:border-t sm:pl-0 sm:pt-3">
          {totals.map(([k, v]) => (
            <div key={k} className="flex justify-between gap-2">
              <dt className="font-normal text-ink">{k}</dt>
              <dd className="tabular font-normal text-ink">{formatNumber(v)}</dd>
            </div>
          ))}
          <div className={cn('flex justify-between gap-2 font-semibold', footerTone === 'ok' ? 'text-success' : 'text-production-700')}>
            <dt>{footer[0]}</dt>
            <dd className="tabular">{formatNumber(footer[1])}</dd>
          </div>
        </dl>
      </div>
    </li>
  );
};
