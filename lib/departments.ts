import { ITEMS, itemHasSize } from './constants';
import { MAX, WHOLE, lineKey, msg, type LineKey, type Msg } from './cutting';
import type { DepartmentDetail, DeptRow, EmployeeType, Item, RejectEntry, Size, StageCode } from './types';

/**
 * Rules for the Stitching, Job Work and Finishing screens. They mirror the stored procedures
 * (usp_ReceivePieces, usp_AssignPieces, usp_UpdateAssignment, usp_RejectPieces, usp_CompletePieces,
 * usp_TransferPieces) so mistakes show next to the field before anything is sent.
 *
 * Pieces arrive with the size they were cut in and keep it in every department. A Dupatta has no size.
 */

export type DeptCode = 'STITCHING' | 'JOB_WORK' | 'FINISHING';

export interface DeptConfig {
  code: DeptCode;
  /** The department's own API: /stitching/:productCode/... */
  path: 'stitching' | 'job-work' | 'finishing';
  prev: StageCode;
  /** Next department, or null for Finishing (pieces end up packed). */
  next: StageCode | null;
  /** Stitching and Job Work give pieces to workers; Finishing records them directly. */
  usesWorkers: boolean;
  workerType?: EmployeeType;
  /** Stitching needs a tailor on every assignment; Job Work may leave the worker empty. */
  workerRequired?: boolean;
}

export const DEPARTMENTS: Record<DeptCode, DeptConfig> = {
  STITCHING: {
    code: 'STITCHING',
    path: 'stitching',
    prev: 'CUTTING',
    next: 'JOB_WORK',
    usesWorkers: true,
    workerType: 'TAILOR',
    workerRequired: true,
  },
  JOB_WORK: { code: 'JOB_WORK', path: 'job-work', prev: 'STITCHING', next: 'FINISHING', usesWorkers: true, workerType: 'JOB_WORKER', workerRequired: false },
  FINISHING: { code: 'FINISHING', path: 'finishing', prev: 'JOB_WORK', next: null, usesWorkers: false },
};

/* ---------------- numbers on screen ---------------- */

export interface DeptLine {
  item: Item;
  /** null = no size (Dupatta). */
  size: Size | null;
  key: LineKey;
  /** Sent by the previous department, not received here yet. */
  toReceive: number;
  /** Came into this department. */
  received: number;
  /** Received, not given to a worker and not rejected (Stitching, Job Work). */
  notAssigned: number;
  /** Still open on workers' assignments (Stitching, Job Work). */
  withWorkers: number;
  /** Received, not finished and not rejected (Finishing). */
  waiting: number;
  /** Finished here (Finishing: finished and packed). */
  done: number;
  rejected: number;
  /** Rejected here before, good again. */
  renewed: number;
  sent: number;
  /** Finished, not sent on yet (Stitching, Job Work). */
  ready: number;
}

export type DeptTotals = Pick<DeptLine, 'toReceive' | 'received' | 'notAssigned' | 'withWorkers' | 'waiting' | 'done' | 'rejected' | 'sent' | 'ready'>;

export interface DeptSummary {
  lines: DeptLine[];
  totals: DeptTotals;
}

const n = (v: unknown) => Number(v) || 0;

/** Screen order: item, then no size (Dupatta), then sizes in their set order (unknown sizes last). */
export const sortLines = <T extends { item: Item; size: Size | null }>(lines: T[], sizes: Size[]): T[] => {
  const pos = (s: Size | null) => (s == null ? -1 : sizes.includes(s) ? sizes.indexOf(s) : sizes.length);
  return [...lines].sort(
    (a, b) => ITEMS.indexOf(a.item) - ITEMS.indexOf(b.item) || pos(a.size) - pos(b.size) || String(a.size).localeCompare(String(b.size)),
  );
};

/** Numbers per item and size, from the department's own answer (GET /:department/:productCode). */
export const deptSummary = (config: DeptConfig, d: Pick<DepartmentDetail, 'summary' | 'incoming' | 'assignments'>, sizes: Size[] = []): DeptSummary => {
  const keyOf = (r: { item: Item; size: Size | null }) => lineKey(r.item, r.size);
  const here = new Map(d.summary.map((r) => [keyOf(r), r]));
  // More than one department can send the same item and size.
  const incoming = new Map<LineKey, { item: Item; size: Size | null; pieces: number }>();
  for (const r of d.incoming) {
    const pieces = (incoming.get(keyOf(r))?.pieces ?? 0) + Math.max(0, n(r.notYetReceived));
    incoming.set(keyOf(r), { item: r.item, size: r.size, pieces });
  }
  const open = new Map<LineKey, number>();
  for (const a of d.assignments) open.set(keyOf(a), (open.get(keyOf(a)) ?? 0) + n(a.openQty));

  // Every line that has pieces here, or that the previous department sent.
  const keys = new Map<LineKey, { item: Item; size: Size | null }>();
  for (const r of [...here.values(), ...incoming.values()]) keys.set(keyOf(r), { item: r.item, size: r.size ?? null });

  const lines = sortLines([...keys.values()], sizes).map(({ item, size }): DeptLine => {
    const key = lineKey(item, size);
    const r = here.get(key);
    const notYetDone = n(r?.notYetDone);
    const withWorkers = config.usesWorkers ? (open.get(key) ?? 0) : 0;
    return {
      item,
      size,
      key,
      toReceive: incoming.get(key)?.pieces ?? 0,
      received: n(r?.received),
      // Not finished or rejected, and not open with any worker.
      notAssigned: config.usesWorkers ? Math.max(0, notYetDone - withWorkers) : 0,
      withWorkers,
      waiting: config.usesWorkers ? 0 : notYetDone,
      done: n(r?.processed),
      rejected: n(r?.rejected),
      renewed: n(r?.renewed),
      sent: n(r?.transferred),
      ready: config.next ? Math.max(0, n(r?.processed) - (n(r?.transferred) - n(r?.sentWithoutWork))) : 0,
    };
  });

  const keysToSum: (keyof DeptTotals)[] = ['toReceive', 'received', 'notAssigned', 'withWorkers', 'waiting', 'done', 'rejected', 'sent', 'ready'];
  const totals = Object.fromEntries(keysToSum.map((k) => [k, lines.reduce((t, l) => t + l[k], 0)])) as DeptTotals;
  return { lines, totals };
};

/**
 * Full sets inside some pieces, as Cutting counts them: 1 Top + 1 Bottom of the same size + 1 Dupatta.
 * `items` = the product's own items; one that has no pieces makes it 0.
 */
export const fullSetsIn = (lines: DeptLine[], items: Item[], pick: (l: DeptLine) => number): number => {
  const at = (item: Item, size: Size | null) => lines.filter((l) => l.item === item && l.size === size).reduce((t, l) => t + pick(l), 0);
  const sized = items.filter(itemHasSize);
  const sizes = [...new Set(lines.filter((l) => itemHasSize(l.item)).map((l) => l.size))];
  const pairs = sizes.reduce((t, size) => t + Math.min(...sized.map((i) => at(i, size))), 0);
  const single = items.filter((i) => !itemHasSize(i)).map((i) => at(i, null));
  return items.length === 0 ? 0 : Math.min(...(sized.length > 0 ? [pairs] : []), ...single);
};

export interface KaliSets {
  received: number;
  here: number;
  done: number;
  sent: number;
}

/** After Cutting, every Top carries its Kali set: the Kali sets of a department are its Tops. */
export const kaliSets = (summary: DeptRow[]): KaliSets => {
  const sum = (pick: (r: DeptRow) => number) => summary.filter((r) => r.item === 'Top').reduce((t, r) => t + pick(r), 0);
  return {
    received: sum((r) => n(r.received) - n(r.sizedOut)),
    here: sum((r) => n(r.inDepartment)),
    done: sum((r) => n(r.processed)),
    sent: sum((r) => n(r.transferred)),
  };
};

/** Pieces that may be rejected without an assignment: not yet given to a worker, or waiting in Finishing. */
export const rejectable = (config: DeptConfig, l: DeptLine): number => (config.usesWorkers ? l.notAssigned : l.waiting);

/** A per-line maximum, for the amount forms. */
export const maxBy = (lines: DeptLine[], pick: (l: DeptLine) => number): Partial<Record<LineKey, number>> =>
  Object.fromEntries(lines.map((l) => [l.key, pick(l)]).filter(([, v]) => (v as number) > 0));

/* ---------------- reject pieces (with reasons) ---------------- */

export interface RejectLine {
  id: number;
  /** Item + size line (see lineKey), '' = not chosen. */
  line: LineKey | '';
  qty: string;
  reason: string;
}
export type RejectLineField = 'line' | 'qty' | 'reason';
export type RejectErrors = { rejects?: Record<number, Partial<Record<RejectLineField, Msg>>>; form?: Msg };

/** `lines` = the lines with pieces that can be rejected, with how many (max). */
export const validateRejectLines = (
  rows: RejectLine[],
  lines: { item: Item; size: Size | null; max: number }[],
): { errors: RejectErrors; entries?: undefined } | { errors?: undefined; entries: RejectEntry[] } => {
  const byKey = new Map(lines.map((l) => [lineKey(l.item, l.size), l]));
  const errors: NonNullable<RejectErrors['rejects']> = {};
  const entries: RejectEntry[] = [];
  const seen = new Set<LineKey>();
  for (const r of rows) {
    if (!r.line && !r.qty.trim() && !r.reason.trim()) continue;
    const e: Partial<Record<RejectLineField, Msg>> = {};
    const target = r.line ? byKey.get(r.line) : undefined;
    if (!r.line) e.line = msg('Choose the item and size');
    else if (!target) e.line = msg('No pieces can be rejected on this line');
    const qty = r.qty.trim();
    if (!qty) e.qty = msg('Enter the rejected pieces');
    else if (!WHOLE.test(qty) || Number(qty) <= 0) e.qty = msg('Use whole pieces, more than 0');
    else if (Number(qty) > MAX) e.qty = msg('That is too many pieces');
    else if (target && Number(qty) > target.max) e.qty = msg('Only {n} can be rejected here', { n: target.max });
    if (!r.reason.trim()) e.reason = msg('Give a reason for the rejected pieces');
    else if (r.reason.trim().length > 500) e.reason = msg('Keep the reason under 500 characters');
    if (r.line) {
      if (seen.has(r.line)) e.line = msg('This item and size is already in the list');
      seen.add(r.line);
    }
    if (Object.keys(e).length) errors[r.id] = e;
    else
      entries.push({
        item: target!.item,
        ...(target!.size ? { size: target!.size } : {}),
        qty: Number(qty),
        reason: r.reason.trim(),
      });
  }
  if (Object.keys(errors).length) return { errors: { rejects: errors } };
  if (entries.length === 0) return { errors: { form: msg('Add at least one line of rejected pieces') } };
  return { entries };
};

/* ---------------- assign pieces to a worker ---------------- */

export interface AssignValues {
  line: LineKey | '';
  /** Employee id as text, '' for none. */
  employeeId: string;
  qty: string;
}
export type AssignErrors = Partial<Record<keyof AssignValues, Msg>>;

/** `lines` = lines with pieces waiting to be given out. The pieces keep their line's size (a Dupatta has none). */
export const validateAssign = (
  v: AssignValues,
  lines: Pick<DeptLine, 'key' | 'item' | 'size' | 'notAssigned'>[],
  workerRequired: boolean,
):
  | { errors: AssignErrors; body?: undefined }
  | { errors?: undefined; body: { item: Item; size?: Size; employeeId?: number; qty: number } } => {
  const errors: AssignErrors = {};
  const line = lines.find((l) => l.key === v.line);
  if (!v.line || !line) errors.line = msg('Choose the item and size');
  if (!v.employeeId && workerRequired) errors.employeeId = msg('Choose a tailor');
  const qty = v.qty.trim();
  const max = line?.notAssigned ?? 0;
  if (!qty) errors.qty = msg('Enter the pieces to give');
  else if (!WHOLE.test(qty) || Number(qty) <= 0) errors.qty = msg('Use whole pieces, more than 0');
  else if (line && Number(qty) > max) errors.qty = msg('Only {n} waiting to be assigned', { n: max });
  if (Object.keys(errors).length) return { errors };
  return {
    body: { item: line!.item, ...(line!.size ? { size: line!.size } : {}), qty: Number(qty), ...(v.employeeId ? { employeeId: Number(v.employeeId) } : {}) },
  };
};

/* ---------------- record a worker's finished / rejected pieces ---------------- */

export interface WorkValues {
  completed: string;
  rejected: string;
  reason: string;
}
export type WorkErrors = Partial<Record<keyof WorkValues | 'form', Msg>>;

export const validateWork = (
  v: WorkValues,
  open: number,
): { errors: WorkErrors; body?: undefined } | { errors?: undefined; body: { completedQty: number; rejectedQty: number; reason?: string } } => {
  const errors: WorkErrors = {};
  const completed = v.completed.trim();
  const rejected = v.rejected.trim();
  if (completed && !WHOLE.test(completed)) errors.completed = msg('Use whole pieces (0 or more)');
  if (rejected && !WHOLE.test(rejected)) errors.rejected = msg('Use whole pieces (0 or more)');
  const c = WHOLE.test(completed) ? Number(completed) : 0;
  const r = WHOLE.test(rejected) ? Number(rejected) : 0;
  if (r > 0 && !v.reason.trim()) errors.reason = msg('Give a reason for the rejected pieces');
  else if (v.reason.trim().length > 500) errors.reason = msg('Keep the reason under 500 characters');
  if (!errors.completed && !errors.rejected) {
    if (c + r === 0) errors.form = msg('Enter finished or rejected pieces');
    else if (c + r > open) errors.form = msg('Only {n} pieces are still open with this worker', { n: open });
  }
  if (Object.keys(errors).length) return { errors };
  return { body: { completedQty: c, rejectedQty: r, ...(r > 0 ? { reason: v.reason.trim() } : {}) } };
};

/* ---------------- add a worker ---------------- */

export const validateWorker = (name: string, code: string): Partial<Record<'name' | 'code', Msg>> => {
  const e: Partial<Record<'name' | 'code', Msg>> = {};
  if (name.trim().length < 2) e.name = msg('Enter the name (at least 2 letters)');
  else if (name.trim().length > 150) e.name = msg('Keep the name under 150 characters');
  if (code.trim().length > 50) e.code = msg('Keep the worker code under 50 characters');
  return e;
};
