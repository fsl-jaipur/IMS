import { itemHasSize } from './constants';
import { msg, WHOLE, type ItemCut, type Msg } from './cutting';
import type { HistoryEntry, Item, QtyEntry, Size } from './types';

/**
 * Cutting → Stitching: only full sets go (1 Top + 1 Bottom of the same size + 1 Dupatta; only the product's own
 * items). The manager enters sets; this works out the pieces, counting what is already in Stitching, so nothing
 * ever goes without its match.
 */
export interface SetRow {
  /** null = sets already in Stitching that wait only for their Dupatta (or a product that is only a Dupatta). */
  size: Size | null;
  /** Most sets that can go on this row. */
  max: number;
}
export interface SetPlan {
  rows: SetRow[];
  /** Full sets that can go now, all rows together. Less than the rows' sum when there are fewer Dupattas. */
  total: number;
  /** Every row filled up to `total`. */
  fill: SetSendValues;
  /** Pieces that stay in Cutting after all full sets are sent, because their match is not cut yet. */
  left: { item: Item; qty: number }[];
}

/** What is typed, per row. */
export type SetSendValues = Record<string, string>;
export interface SetSendErrors {
  rows?: Record<string, Msg>;
  form?: Msg;
}
export const setRowKey = (size: Size | null): string => size ?? 'dupatta';

const sum = (xs: number[]): number => xs.reduce((a, b) => a + b, 0);

/** Where the product stands: sets per size (cut and already sent) and its Dupattas. */
const stateOf = (items: ItemCut[]) => {
  const sized = items.filter((i) => itemHasSize(i.item));
  const dupatta = items.find((i) => !itemHasSize(i.item)) ?? null;
  const at = (i: ItemCut, size: Size | null) => i.sizes.find((s) => s.size === size);
  const sizes = [...new Set(sized.flatMap((i) => i.sizes.map((s) => s.size)))].map((size) => ({
    size,
    /** Sets of this size already in Stitching (without the Dupatta). */
    sent: Math.min(...sized.map((i) => at(i, size)?.sent ?? 0)),
    /** Sets of this size once everything complete is sent. */
    possible: Math.min(...sized.map((i) => (at(i, size)?.sent ?? 0) + (at(i, size)?.ready ?? 0))),
  }));
  const sentSets = sum(sizes.map((s) => s.sent));
  return {
    sized,
    dupatta,
    sizes,
    sentOf: (i: ItemCut, size: Size) => at(i, size)?.sent ?? 0,
    /** Sets in Stitching without a Dupatta. */
    waiting: dupatta ? Math.max(0, sentSets - dupatta.sent) : 0,
    /** Dupattas in Stitching without a set (a product that is only a Dupatta has none: each one is a set). */
    spare: dupatta && sized.length > 0 ? Math.max(0, dupatta.sent - sentSets) : 0,
  };
};

/** Sets that the Dupattas allow; no limit when the product has none. */
const dupattaLimit = (s: ReturnType<typeof stateOf>): number => (s.dupatta ? s.dupatta.ready + s.spare : Infinity);

/** The pieces that a number of sets per row needs. */
const piecesFor = (items: ItemCut[], counts: Record<string, number>): QtyEntry[] => {
  const s = stateOf(items);
  const entries: QtyEntry[] = [];
  for (const i of s.sized) {
    for (const { size, sent } of s.sizes) {
      const sets = size === null ? 0 : (counts[setRowKey(size)] ?? 0);
      // A piece that is already in Stitching without its match is used first.
      const qty = size === null || sets === 0 ? 0 : sent + sets - s.sentOf(i, size);
      if (size !== null && qty > 0) entries.push({ item: i.item, size, qty });
    }
  }
  const dupattas = s.dupatta ? sum(Object.values(counts)) - s.spare : 0;
  if (s.dupatta && dupattas > 0) entries.push({ item: s.dupatta.item, qty: dupattas });
  return entries;
};

export const planSets = (items: ItemCut[]): SetPlan => {
  const s = stateOf(items);
  const limit = dupattaLimit(s);
  // Pieces from before sizes were recorded (size null) cannot be sent: Stitching needs a size.
  const rows: SetRow[] = s.sizes.flatMap(({ size, sent, possible }) => (size !== null && possible > sent ? [{ size, max: possible - sent }] : []));
  if (s.dupatta) {
    const only = s.sized.length === 0 ? s.dupatta.ready : Math.min(s.waiting, s.dupatta.ready);
    if (only > 0) rows.unshift({ size: null, max: only });
  }
  const fill: SetSendValues = {};
  let room = limit;
  for (const r of rows) {
    const take = Math.min(r.max, room);
    if (take > 0) fill[setRowKey(r.size)] = String(take);
    room -= take;
  }
  const counts = Object.fromEntries(Object.entries(fill).map(([k, v]) => [k, Number(v)]));
  const going = piecesFor(items, counts);
  const left = items.flatMap((i) => {
    const qty = sum(i.sizes.filter((x) => x.size !== null || !itemHasSize(i.item)).map((x) => x.ready)) - sum(going.filter((e) => e.item === i.item).map((e) => e.qty));
    return qty > 0 ? [{ item: i.item, qty }] : [];
  });
  return { rows, total: sum(Object.values(counts)), fill, left };
};

/** Checks what was typed; gives the pieces to send and how many full sets they make. */
export const validateSetSend = (
  values: SetSendValues,
  items: ItemCut[],
): { errors: SetSendErrors; entries?: undefined; sets?: undefined } | { errors?: undefined; entries: QtyEntry[]; sets: number } => {
  const plan = planSets(items);
  const rows: Record<string, Msg> = {};
  const counts: Record<string, number> = {};
  for (const { size, max } of plan.rows) {
    const key = setRowKey(size);
    const raw = (values[key] ?? '').trim();
    if (!raw) continue;
    if (!WHOLE.test(raw)) rows[key] = msg('Use whole numbers (0 or more)');
    else if (Number(raw) > max) rows[key] = msg('Only {n} full sets are ready here', { n: max });
    else if (Number(raw) > 0) counts[key] = Number(raw);
  }
  if (Object.keys(rows).length) return { errors: { rows } };
  const sets = sum(Object.values(counts));
  if (sets === 0) return { errors: { form: msg('Enter the full sets to send') } };
  if (sets > plan.total) return { errors: { form: msg('Only {n} full sets can go: every set needs a Dupatta', { n: plan.total }) } };
  return { entries: piecesFor(items, counts), sets };
};

/* ---------------- taking sent pieces back ---------------- */

/** Pieces sent without their match, over everything sent to Stitching (the same numbers the backend checks). */
const unmatched = (items: ItemCut[], back: QtyEntry[]): number[] => {
  const sized = items.filter((i) => itemHasSize(i.item));
  const sentOf = (i: ItemCut, size: Size | null) =>
    (i.sizes.find((s) => s.size === size)?.sent ?? 0) - sum(back.filter((b) => b.item === i.item && (b.size ?? null) === size).map((b) => b.qty));
  const sizes = [...new Set(sized.flatMap((i) => i.sizes.map((s) => s.size)))];
  const setsAt = sizes.map((size) => Math.min(...sized.map((i) => sentOf(i, size))));
  const extras = sized.flatMap((i) => sizes.map((size, k) => sentOf(i, size) - setsAt[k]));
  const dupatta = items.find((i) => !itemHasSize(i.item));
  if (!dupatta || sized.length === 0) return extras;
  const missing = sum(setsAt) - sentOf(dupatta, null);
  return [...extras, Math.max(0, missing), Math.max(0, -missing)];
};

/** True when these pieces can come back from Stitching without breaking a full set there. */
export const canTakeBack = (items: ItemCut[], back: QtyEntry[]): boolean => {
  const now = unmatched(items, []);
  return unmatched(items, back).every((v, i) => v <= now[i]);
};

export type LogRow = { kind: 'entry'; entry: HistoryEntry } | { kind: 'handover'; id: string; entries: HistoryEntry[] };

/** The Cutting log with the lines of one handover together. Order stays; a handover sits where its newest line was. */
export const groupHandovers = (history: HistoryEntry[]): LogRow[] => {
  const rows: LogRow[] = [];
  const byId = new Map<string, HistoryEntry[]>();
  for (const entry of history) {
    const id = entry.action === 'TRANSFER' ? entry.handoverId : null;
    if (!id) {
      rows.push({ kind: 'entry', entry });
      continue;
    }
    const own = byId.get(id);
    if (own) own.push(entry);
    else {
      const entries = [entry];
      byId.set(id, entries);
      rows.push({ kind: 'handover', id, entries });
    }
  }
  return rows;
};

/**
 * True when a whole handover can be cancelled: the latest one always (Stitching is then as it was before it), an
 * older one only when no full set breaks. Handovers from before 23 Dec 2026 were saved with one id per line: such
 * a line is only a part of what was sent, so it cannot be cancelled alone.
 */
export const canCancelHandover = (items: ItemCut[], history: HistoryEntry[], id: string): boolean => {
  const sent = history.filter((h) => h.action === 'TRANSFER' && (h.qty ?? 0) > 0);
  const own = sent.filter((h) => h.handoverId === id);
  if (own.length === 0 || sent.some((h) => h.handoverId !== id && h.at === own[0].at)) return false;
  return sent[0].handoverId === id || canTakeBack(items, piecesOf(own));
};

/** The pieces of log lines, as entries. Cancelled lines (0) are left out. */
export const piecesOf = (entries: HistoryEntry[]): QtyEntry[] =>
  entries.flatMap((h) => (h.item && (h.qty ?? 0) > 0 ? [{ item: h.item as Item, ...(h.size ? { size: h.size } : {}), qty: h.qty! }] : []));
