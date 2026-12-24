import { describe, expect, it } from 'vitest';
import { formatReportDate } from './format';
import {
  customRangeError,
  fileNameOf,
  filtersOf,
  groupReports,
  isEmptyReport,
  isNumberColumn,
  itemsFor,
  periodRange,
  queryFromLink,
  queryToLink,
  readReport,
  reportParams,
  shiftPeriod,
  topReasons,
  type ReportQuery,
} from './reports';
import type { Rejection, ReportInfo } from './types';

const info = (key: string, filters: string[] = [], snapshot = false): ReportInfo => ({ key, title: key, filters, snapshot });
const REPORTS = [info('outsource', ['companyName', 'productCode']), info('rejections', ['stage', 'productCode', 'reason']), info('fabric-inward', ['productCode', 'item'])];
const query = (over: Partial<ReportQuery> = {}): ReportQuery => ({ key: 'rejections', period: 'month', date: '2026-12-24', from: '2026-12-01', to: '2026-12-24', filters: {}, ...over });

describe('report list', () => {
  it('groups the reports and keeps one it does not know under Other', () => {
    const groups = groupReports([...REPORTS, info('new-report')]);
    expect(groups.map((g) => [g.title, g.reports.map((r) => r.key)])).toEqual([
      ['Raw material', ['fabric-inward']],
      ['Production', ['rejections']],
      ['Workers and companies', ['outsource']],
      ['Other', ['new-report']],
    ]);
  });
  it('offers only the filters a report takes; the department is called stage in the list', () => {
    expect(filtersOf(REPORTS[1])).toEqual(['productCode', 'department', 'reason']);
    expect(filtersOf(info('x', ['somethingNew']))).toEqual([]);
  });
  it('knows linings only in the raw material reports', () => {
    expect(itemsFor('fabric-inward')).toContain('Top Lining');
    expect(itemsFor('rejections')).toEqual(['Top', 'Bottom', 'Dupatta']);
  });
});

describe('period', () => {
  it('uses Monday to Sunday, whole months and whole years', () => {
    expect(periodRange('week', '2026-12-24')).toEqual({ from: '2026-12-21', to: '2026-12-27' });
    expect(periodRange('week', '2026-12-27')).toEqual({ from: '2026-12-21', to: '2026-12-27' });
    expect(periodRange('month', '2028-02-10')).toEqual({ from: '2028-02-01', to: '2028-02-29' });
    expect(periodRange('year', '2026-12-24')).toEqual({ from: '2026-01-01', to: '2026-12-31' });
  });
  it('steps to the period before and after, also from the 31st', () => {
    expect(periodRange('month', shiftPeriod('month', '2026-03-31', -1)).from).toBe('2026-02-01');
    expect(periodRange('month', shiftPeriod('month', '2026-12-31', 1)).from).toBe('2027-01-01');
    expect(periodRange('week', shiftPeriod('week', '2026-12-24', -1)).from).toBe('2026-12-14');
    expect(periodRange('year', shiftPeriod('year', '2026-12-24', -1)).to).toBe('2025-12-31');
  });
  it('checks custom dates before asking the backend', () => {
    expect(customRangeError('2026-12-18', '2026-12-01')?.key).toBe('The “From” date is after the “To” date.');
    expect(customRangeError('', '2026-12-01')?.key).toBe('Choose both dates');
    expect(customRangeError('2026-12-18', '2026-12-18')).toBeUndefined();
    expect(customRangeError('2010-01-01', '2026-12-18')?.key).toBe('Choose at most 10 years');
  });
});

describe('request and link', () => {
  it('sends the date for a period, both dates for a custom one, and only filters the report takes', () => {
    const q = query({ filters: { department: 'STITCHING', companyName: 'ABC', reason: ' stain ' } });
    expect(reportParams(q, REPORTS[1]).toString()).toBe('period=month&date=2026-12-24&department=STITCHING&reason=stain');
    expect(reportParams(query({ period: 'custom' }), REPORTS[1]).toString()).toBe('period=custom&from=2026-12-01&to=2026-12-24');
  });
  it('opens the same report again from its link', () => {
    const q = query({ period: 'week', filters: { productCode: 'LC1615', reason: 'stain' } });
    const link = queryToLink(q, REPORTS[1]);
    expect(queryFromLink(link.split('?')[1], REPORTS, '2026-12-24')).toEqual(q);
  });
  it('falls back to the first report and this month for a broken or old link', () => {
    const q = queryFromLink('tab=history&product=LC1&period=day&date=2026-02-31', REPORTS, '2026-12-24')!;
    expect([q.key, q.period, q.date, q.filters]).toEqual(['fabric-inward', 'month', '2026-12-24', {}]);
    expect(queryFromLink('', [], '2026-12-24')).toBeNull();
  });
});

describe('the answer', () => {
  it('refuses an answer in another shape instead of showing an empty report', () => {
    expect(readReport({ rows: [] })).toBeNull();
    expect(readReport({ sections: [{ key: 'a' }] })).toBeNull();
    expect(readReport({ sections: [{ key: 'a', title: 'A', columns: [], rows: [] }] })?.summary).toEqual([]);
  });
  it('knows an empty report', () => {
    const section = (rows: Record<string, unknown>[]) => ({ key: 'a', title: 'A', columns: [], rows });
    const report = (rows: Record<string, unknown>[]) => readReport({ sections: [section([]), section(rows)] })!;
    expect([isEmptyReport(report([])), isEmptyReport(report([{ a: 1 }]))]).toEqual([true, false]);
  });
  it('puts numbers on the right, dates and text on the left', () => {
    expect(['number', 'meters', 'date', 'datetime', undefined].map((type) => isNumberColumn({ key: 'a', label: 'A', type }))).toEqual([true, true, false, false, false]);
  });
  it('shows Indian time as written, without moving it to another time zone', () => {
    expect(formatReportDate('2026-12-05T23:42:00.000Z', true)).toBe('5 Dec 2026, 23:42');
    expect(formatReportDate('2026-12-05', false)).toBe('5 Dec 2026');
    expect(formatReportDate('soon', true)).toBe('soon');
  });
  it('takes the file name from the backend, or makes one', () => {
    expect(fileNameOf('attachment; filename="rejections Dec 2026.xlsx"', 'x.xlsx')).toBe('rejections Dec 2026.xlsx');
    expect(fileNameOf("attachment; filename*=UTF-8''a%2Fb.pdf", 'x.pdf')).toBe('a-b.pdf');
    expect(fileNameOf(null, 'x.pdf')).toBe('x.pdf');
  });
});

describe('top reasons (dashboard)', () => {
  const rej = (over: Partial<Rejection>): Rejection => ({
    productCode: 'K-1', stage: 'Cutting', item: 'Top', size: 'M', pieces: 1, meters: null, reason: 'Torn', worker: null, by: 'Admin', at: '2026-12-18T10:00:00Z', ...over,
  });
  it('groups reasons without case or extra spaces, most pieces first', () => {
    const top = topReasons([rej({ reason: 'Torn', pieces: 2 }), rej({ reason: ' torn ', pieces: 3 }), rej({ reason: 'Colour   bleed', pieces: 4 }), rej({ reason: '', pieces: 9 })]);
    expect(top).toEqual([
      { reason: 'Torn', pieces: 5, entries: 2 },
      { reason: 'Colour bleed', pieces: 4, entries: 1 },
    ]);
  });
});
