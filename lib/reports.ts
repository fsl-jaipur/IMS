import { STAGES } from './constants';
import type { Msg } from './cutting';
import type { HistoryEntry, Rejection, Tone } from './types';

/**
 * Rules for the Reports screen: department filters, totals and labels.
 * Messages are English keys; the screen translates them with t().
 */

/** Departments as the backend names them in rejections and history (`stage`). */
export const REPORT_DEPARTMENTS: string[] = ['Raw material', ...STAGES.map((s) => s.name)];

export type DeptFilter = 'All' | string;

export const byDepartment = <R extends { stage: string }>(rows: R[], dept: DeptFilter): R[] =>
  dept === 'All' ? rows : rows.filter((r) => r.stage === dept);

/** How many rows each department chip has. Rows from a department this app does not know count only in All. */
export const departmentCounts = (rows: { stage: string }[]): Record<DeptFilter, number> => {
  const counts: Record<DeptFilter, number> = { All: rows.length };
  for (const d of REPORT_DEPARTMENTS) counts[d] = 0;
  for (const r of rows) if (r.stage in counts && r.stage !== 'All') counts[r.stage] += 1;
  return counts;
};

export interface RejectionTotals {
  pieces: number;
  meters: number;
  entries: number;
}

export const rejectionTotals = (rows: Rejection[]): RejectionTotals => ({
  pieces: rows.reduce((s, r) => s + (Number(r.pieces) || 0), 0),
  meters: Math.round(rows.reduce((s, r) => s + (Number(r.meters) || 0), 0) * 100) / 100,
  entries: rows.length,
});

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

/** A From date after the To date is refused before asking the backend. */
export const dateRangeError = (from: string, to: string): Msg | undefined =>
  from && to && from > to ? { key: 'The “From” date is after the “To” date.' } : undefined;

/** Label and colour of a history action. Finishing's COMPLETE means packed. */
export const historyAction = (h: Pick<HistoryEntry, 'action' | 'stage'>): { label: string; tone: Tone } => {
  switch (h.action) {
    case 'RAW_MATERIAL':
      return { label: 'Fabric received', tone: 'fabric' };
    case 'SEND_TO_CUTTING':
      return { label: 'Sent to Cutting', tone: 'fabric' };
    case 'CUTTING_RECEIVE':
      return { label: 'Material received', tone: 'fabric' };
    case 'CUT':
      return { label: 'Cut', tone: 'production' };
    case 'RECEIVE':
      return { label: 'Received', tone: 'fabric' };
    case 'ASSIGN':
      return { label: 'Given to worker', tone: 'production' };
    case 'COMPLETE':
      return h.stage === 'Finishing' ? { label: 'Packed', tone: 'ok' } : { label: 'Finished', tone: 'ok' };
    case 'REJECT':
      return { label: 'Rejected', tone: 'bad' };
    case 'TRANSFER':
      return { label: 'Sent on', tone: 'ok' };
    default:
      return { label: h.action, tone: 'muted' };
  }
};

/** History entries that match a free-text search (item, part, size, worker, reason or who recorded it). */
export const searchHistory = (rows: HistoryEntry[], query: string): HistoryEntry[] => {
  const q = query.trim().toLowerCase();
  if (!q) return rows;
  return rows.filter((h) =>
    [h.item, h.part, h.size, h.worker, h.reason, h.by].some((v) => typeof v === 'string' && v.toLowerCase().includes(q)),
  );
};

const csvCell = (v: unknown): string => {
  const s = v == null ? '' : String(v);
  return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
};

/** Rejections as CSV (English headers), for opening in Excel. */
export const rejectionsCsv = (rows: Rejection[]): string =>
  [
    ['Date', 'Product', 'Department', 'Item', 'Size', 'Pieces', 'Meters', 'Reason', 'Worker', 'Recorded by'],
    // Cutting rejections name the part too ("Top · Front").
    ...rows.map((r) => [r.at, r.productCode, r.stage, r.part ? `${r.item} · ${r.part}` : r.item, r.size, r.pieces, r.meters, r.reason, r.worker, r.by]),
  ]
    .map((line) => line.map(csvCell).join(','))
    .join('\r\n');
