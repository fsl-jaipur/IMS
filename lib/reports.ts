import type { Msg } from './cutting';
import { toIsoDate } from './format';
import type { Rejection, ReportColumn, ReportInfo, ReportPeriod, ReportResult } from './types';

/**
 * Rules for the Reports screen. The backend describes every report (its filters, cards, columns and rows),
 * so a new report or column shows up without a change here.
 */

/* ---------- which report ---------- */

/** Order and headings of the list. A report the app does not know yet goes under "Other". */
const GROUPS: { title: string; keys: string[] }[] = [
  { title: 'Raw material', keys: ['fabric-inward', 'product-raw-material', 'fabric-consumption', 'available-fabric'] },
  { title: 'Production', keys: ['department-production', 'product-production', 'production-pending', 'rejections'] },
  { title: 'Workers and companies', keys: ['worker-performance', 'outsource'] },
];

export const groupReports = (reports: ReportInfo[]): { title: string; reports: ReportInfo[] }[] => {
  const known = new Set(GROUPS.flatMap((g) => g.keys));
  return [
    ...GROUPS.map((g) => ({ title: g.title, reports: g.keys.flatMap((k) => reports.filter((r) => r.key === k)) })),
    { title: 'Other', reports: reports.filter((r) => !known.has(r.key)) },
  ].filter((g) => g.reports.length > 0);
};

/* ---------- period ---------- */

export const PERIODS: { id: ReportPeriod; label: string }[] = [
  { id: 'week', label: 'Week' },
  { id: 'month', label: 'Month' },
  { id: 'year', label: 'Year' },
  { id: 'custom', label: 'Custom dates' },
];

const ISO_DAY = /^\d{4}-\d{2}-\d{2}$/;
export const isIsoDay = (v: string | null | undefined): v is string => {
  if (!v || !ISO_DAY.test(v)) return false;
  return !Number.isNaN(dayOf(v).getTime()) && toIsoDate(dayOf(v)) === v;
};
const dayOf = (iso: string): Date => {
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(y, m - 1, d);
};

/** First and last day of the week (Monday to Sunday), month or year around `day`. */
export const periodRange = (period: Exclude<ReportPeriod, 'custom'>, day: string): { from: string; to: string } => {
  const d = dayOf(day);
  const [y, m] = [d.getFullYear(), d.getMonth()];
  if (period === 'year') return { from: `${y}-01-01`, to: `${y}-12-31` };
  if (period === 'month') return { from: toIsoDate(new Date(y, m, 1)), to: toIsoDate(new Date(y, m + 1, 0)) };
  const monday = d.getDate() - ((d.getDay() + 6) % 7);
  return { from: toIsoDate(new Date(y, m, monday)), to: toIsoDate(new Date(y, m, monday + 6)) };
};

/** A day in the previous (-1) or next (1) week, month or year. */
export const shiftPeriod = (period: Exclude<ReportPeriod, 'custom'>, day: string, by: -1 | 1): string => {
  const { from, to } = periodRange(period, day);
  const edge = dayOf(by < 0 ? from : to);
  return toIsoDate(new Date(edge.getFullYear(), edge.getMonth(), edge.getDate() + by));
};

/** Checked before asking the backend, which refuses more than 10 years. */
export const customRangeError = (from: string, to: string): Msg | undefined => {
  if (!isIsoDay(from) || !isIsoDay(to)) return { key: 'Choose both dates' };
  if (from > to) return { key: 'The “From” date is after the “To” date.' };
  const limit = dayOf(from);
  limit.setFullYear(limit.getFullYear() + 10);
  return dayOf(to) > limit ? { key: 'Choose at most 10 years' } : undefined;
};

/* ---------- filters ---------- */

/** Filter names of GET /reports that this screen can draw. The list calls the department `stage`. */
export const FILTERS = ['productCode', 'department', 'employeeId', 'companyName', 'jobWorkTypeId', 'item', 'size', 'reason'] as const;
export type FilterKey = (typeof FILTERS)[number];
export type FilterValues = Partial<Record<FilterKey, string>>;

export const filtersOf = (report: Pick<ReportInfo, 'filters'>): FilterKey[] => {
  const names = report.filters.map((f) => (f === 'stage' ? 'department' : f));
  return FILTERS.filter((f) => names.includes(f));
};

const FABRIC_REPORTS = ['fabric-inward', 'product-raw-material', 'fabric-consumption', 'available-fabric'];
/** Raw material reports also know the linings. */
export const itemsFor = (reportKey: string): string[] =>
  FABRIC_REPORTS.includes(reportKey) ? ['Top', 'Top Lining', 'Bottom', 'Bottom Lining', 'Dupatta'] : ['Top', 'Bottom', 'Dupatta'];

export interface ReportQuery {
  key: string;
  period: ReportPeriod;
  /** Any day inside the week, month or year. */
  date: string;
  from: string;
  to: string;
  filters: FilterValues;
}

/** The query string for GET /reports/{key}: only filters this report takes. */
export const reportParams = (q: ReportQuery, report: ReportInfo): URLSearchParams => {
  const p = new URLSearchParams();
  p.set('period', q.period);
  if (q.period === 'custom') {
    p.set('from', q.from);
    p.set('to', q.to);
  } else p.set('date', q.date);
  for (const f of filtersOf(report)) {
    const v = q.filters[f]?.trim();
    if (v) p.set(f, v);
  }
  return p;
};

/** The page's own link, so a refresh or a shared link opens the same report. */
export const queryToLink = (q: ReportQuery, report: ReportInfo): string => {
  const p = new URLSearchParams({ report: q.key });
  reportParams(q, report).forEach((v, k) => p.set(k, v));
  return `/reports?${p.toString()}`;
};

export const queryFromLink = (search: string, reports: ReportInfo[], today: string): ReportQuery | null => {
  if (reports.length === 0) return null;
  const p = new URLSearchParams(search);
  const first = groupReports(reports)[0].reports[0];
  const report = reports.find((r) => r.key === p.get('report')) ?? first;
  const asked = p.get('period');
  const period = PERIODS.find((x) => x.id === asked)?.id ?? 'month';
  const day = (name: string, fallback: string) => {
    const v = p.get(name);
    return isIsoDay(v) ? v : fallback;
  };
  const filters: FilterValues = {};
  for (const f of filtersOf(report)) {
    const v = p.get(f);
    if (v) filters[f] = v;
  }
  return { key: report.key, period, date: day('date', today), from: day('from', periodRange('month', today).from), to: day('to', today), filters };
};

/* ---------- the answer ---------- */

/** The report, or null when the answer has another shape (shown as an error, never as an empty report). */
export const readReport = (raw: unknown): ReportResult | null => {
  const r = raw as Partial<ReportResult> | null;
  if (!r || typeof r !== 'object' || !Array.isArray(r.sections)) return null;
  if (!r.sections.every((s) => s && Array.isArray(s.columns) && Array.isArray(s.rows))) return null;
  return { ...r, summary: Array.isArray(r.summary) ? r.summary : [] } as ReportResult;
};

const TEXT_TYPES = ['text', 'string', 'date', 'datetime', 'boolean'];
/** Numbers go to the right, everything else to the left. */
export const isNumberColumn = (c: ReportColumn): boolean => !!c.type && !TEXT_TYPES.includes(c.type);

export const isEmptyReport = (r: ReportResult): boolean => r.sections.every((s) => s.rows.length === 0);

/** The file name the backend gives, or one made from the report and its dates. */
export const fileNameOf = (disposition: string | null, fallback: string): string => {
  const star = /filename\*=(?:UTF-8'')?([^;]+)/i.exec(disposition ?? '')?.[1];
  const plain = /filename="?([^";]+)"?/i.exec(disposition ?? '')?.[1];
  let name = plain;
  if (star) {
    try {
      name = decodeURIComponent(star.trim().replace(/^"|"$/g, ''));
    } catch {
      /* a badly encoded name: the plain one is used */
    }
  }
  return name?.trim().replace(/[\\/:*?"<>|]/g, '-') || fallback;
};

/* ---------- dashboard ---------- */

/** Most common reasons first, for "Top reasons". Reasons are compared without case or extra spaces. */
export const topReasons = (rows: Rejection[], limit = 5): { reason: string; pieces: number; entries: number }[] => {
  const map = new Map<string, { reason: string; pieces: number; entries: number }>();
  for (const r of rows) {
    const reason = (r.reason ?? '').trim().replace(/\s+/g, ' ');
    if (!reason) continue;
    const key = reason.toLowerCase();
    const cur = map.get(key) ?? { reason, pieces: 0, entries: 0 };
    cur.pieces += Number(r.pieces) || 0;
    cur.entries += 1;
    map.set(key, cur);
  }
  return [...map.values()].sort((a, b) => b.pieces - a.pieces || b.entries - a.entries).slice(0, limit);
};
