import { describe, expect, it } from 'vitest';
import {
  byDepartment,
  dateRangeError,
  departmentCounts,
  historyAction,
  rejectionTotals,
  rejectionsCsv,
  searchHistory,
  topReasons,
} from './reports';
import type { HistoryEntry, Rejection } from './types';

const rej = (over: Partial<Rejection>): Rejection => ({
  productCode: 'K-1',
  stage: 'Cutting',
  item: 'Top',
  size: 'M',
  pieces: 1,
  meters: null,
  reason: 'Torn',
  worker: null,
  by: 'Admin',
  at: '2026-12-18T10:00:00Z',
  ...over,
});

const hist = (over: Partial<HistoryEntry>): HistoryEntry => ({
  id: 1,
  action: 'CUT',
  stage: 'Cutting',
  item: 'Top',
  size: 'M',
  qty: 10,
  meters: null,
  reason: null,
  worker: null,
  by: 'Asha',
  at: '2026-12-18T10:00:00Z',
  ...over,
});

describe('department filter', () => {
  const rows = [rej({ stage: 'Cutting' }), rej({ stage: 'Stitching' }), rej({ stage: 'Stitching' }), rej({ stage: 'Old dept' })];

  it('keeps every row for All and only that department otherwise', () => {
    expect(byDepartment(rows, 'All')).toHaveLength(4);
    expect(byDepartment(rows, 'Stitching')).toHaveLength(2);
    expect(byDepartment(rows, 'Finishing')).toHaveLength(0);
  });

  it('counts per department; an unknown department counts only in All', () => {
    const c = departmentCounts(rows);
    expect(c.All).toBe(4);
    expect(c.Cutting).toBe(1);
    expect(c.Stitching).toBe(2);
    expect(c['Raw material']).toBe(0);
    expect(c['Old dept']).toBeUndefined();
  });
});

describe('rejection totals', () => {
  it('adds pieces and meters, ignoring nulls', () => {
    const t = rejectionTotals([
      rej({ pieces: 3 }),
      rej({ pieces: null, meters: 1.25, stage: 'Raw material' }),
      rej({ pieces: 2, meters: 0.1 }),
    ]);
    expect(t).toEqual({ pieces: 5, meters: 1.35, entries: 3 });
  });

  it('groups reasons without case or extra spaces, most pieces first', () => {
    const top = topReasons([
      rej({ reason: 'Torn', pieces: 2 }),
      rej({ reason: ' torn ', pieces: 3 }),
      rej({ reason: 'Colour   bleed', pieces: 4 }),
      rej({ reason: '', pieces: 9 }),
    ]);
    expect(top).toEqual([
      { reason: 'Torn', pieces: 5, entries: 2 },
      { reason: 'Colour bleed', pieces: 4, entries: 1 },
    ]);
  });
});

describe('date range', () => {
  it('refuses From after To, allows the same day and open ends', () => {
    expect(dateRangeError('2026-12-18', '2026-12-01')?.key).toBe('The “From” date is after the “To” date.');
    expect(dateRangeError('2026-12-18', '2026-12-18')).toBeUndefined();
    expect(dateRangeError('2026-12-18', '')).toBeUndefined();
    expect(dateRangeError('', '2026-12-18')).toBeUndefined();
  });
});

describe('history', () => {
  it('labels Finishing COMPLETE as packed and other stages as finished', () => {
    expect(historyAction({ action: 'COMPLETE', stage: 'Finishing' }).label).toBe('Packed');
    expect(historyAction({ action: 'COMPLETE', stage: 'Stitching' }).label).toBe('Finished');
    expect(historyAction({ action: 'REJECT', stage: 'Cutting' }).tone).toBe('bad');
    expect(historyAction({ action: 'SOMETHING_NEW', stage: 'Cutting' })).toEqual({ label: 'SOMETHING_NEW', tone: 'muted' });
  });

  it('searches worker, reason, who recorded it, item and size', () => {
    const rows = [hist({ id: 1, worker: 'Ramesh' }), hist({ id: 2, reason: 'Hole', by: 'Sita' }), hist({ id: 3, item: 'Dupatta', size: 'XL' })];
    expect(searchHistory(rows, 'ramesh').map((h) => h.id)).toEqual([1]);
    expect(searchHistory(rows, 'hole').map((h) => h.id)).toEqual([2]);
    expect(searchHistory(rows, 'sita').map((h) => h.id)).toEqual([2]);
    expect(searchHistory(rows, 'dupatta').map((h) => h.id)).toEqual([3]);
    expect(searchHistory(rows, '  ')).toHaveLength(3);
  });
});

describe('CSV', () => {
  it('quotes commas, quotes and new lines', () => {
    const csv = rejectionsCsv([rej({ reason: 'Torn, "badly"\nat hem', pieces: 2 })]);
    const [header, line] = csv.split('\r\n');
    expect(header).toBe('Date,Product,Department,Item,Size,Pieces,Meters,Reason,Worker,Recorded by');
    expect(csv).toContain('"Torn, ""badly""\nat hem"');
    expect(line.startsWith('2026-12-18T10:00:00Z,K-1,Cutting,Top,M,2,,')).toBe(true);
  });
});

describe('Cutting rejections (no size)', () => {
  it('names the part in the CSV and in the search', async () => {
    const { rejectionsCsv, searchHistory } = await import('./reports');
    const csv = rejectionsCsv([
      { productCode: 'K-1', stage: 'Cutting', item: 'Top', size: null, part: 'Sleeves', pieces: 3, meters: null, reason: 'Hole', worker: null, by: 'a', at: '2026-12-18T00:00:00Z' },
    ]);
    expect(csv.split('\r\n')[1]).toContain('Top · Sleeves');
    const h = { id: 1, action: 'CUT', stage: 'Cutting', item: 'Top' as const, size: null, part: 'Sleeves' as const, qty: 3, meters: null, reason: null, worker: null, by: 'a', at: '' };
    expect(searchHistory([h], 'sleeve')).toHaveLength(1);
  });
});
