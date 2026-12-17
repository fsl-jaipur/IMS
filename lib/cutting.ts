import { ITEMS, SIZES } from './constants';
import type { Bundle, CuttingEntry, Item, QtyEntry, Size, StageRow } from './types';

/**
 * Rules for the Cutting screen. They mirror the backend (usp_RecordCutting, usp_TransferPieces)
 * so mistakes show next to the field before anything is sent.
 * Messages are English keys with optional values; the screen translates them with t().
 */
export interface Msg {
  key: string;
  vars?: Record<string, string | number>;
}
const msg = (key: string, vars?: Msg['vars']): Msg => ({ key, vars });

export type LineKey = `${Item}-${Size}`;
export const lineKey = (item: Item, size: Size): LineKey => `${item}-${size}`;
export const LINES: { item: Item; size: Size; key: LineKey }[] = ITEMS.flatMap((item) =>
  SIZES.map((size) => ({ item, size, key: lineKey(item, size) })),
);

/* ---------------- numbers on screen ---------------- */

export interface CutLine {
  item: Item;
  size: Size;
  /** Good pieces cut. */
  cut: number;
  rejected: number;
  /** Sent to Stitching. */
  sent: number;
  /** Cut but not sent yet. */
  ready: number;
  /** Sent but Stitching has not received them yet. */
  notReceived: number;
}

export interface CuttingSummary {
  lines: CutLine[];
  totals: { cut: number; rejected: number; sent: number; ready: number; notReceived: number };
  /** Fabric used per item, from the cutting entries. */
  usedMeters: Partial<Record<Item, number>>;
}

const n = (v: unknown) => Number(v) || 0;

export const cuttingSummary = (stages: StageRow[]): CuttingSummary => {
  const cutting = new Map(stages.filter((r) => r.stage === 'CUTTING').map((r) => [lineKey(r.item, r.size), r]));
  const stitching = new Map(stages.filter((r) => r.stage === 'STITCHING').map((r) => [lineKey(r.item, r.size), r]));
  const usedMeters: Partial<Record<Item, number>> = {};

  const lines = LINES.map(({ item, size, key }) => {
    const c = cutting.get(key);
    const sent = n(c?.transferred);
    if (c?.materialUsedMeters) usedMeters[item] = Math.round(((usedMeters[item] ?? 0) + n(c.materialUsedMeters)) * 100) / 100;
    return {
      item,
      size,
      cut: n(c?.processed),
      rejected: n(c?.rejected),
      sent,
      ready: Math.max(0, n(c?.processed) - sent),
      notReceived: Math.max(0, sent - n(stitching.get(key)?.received)),
    };
  });

  const total = (k: keyof Omit<CutLine, 'item' | 'size'>) => lines.reduce((t, l) => t + l[k], 0);
  return {
    lines,
    totals: { cut: total('cut'), rejected: total('rejected'), sent: total('sent'), ready: total('ready'), notReceived: total('notReceived') },
    usedMeters,
  };
};

/** Fabric bundles of the product by item (only received ones). */
export const bundlesByItem = (bundles: Bundle[]): Partial<Record<Item, Bundle>> =>
  Object.fromEntries(bundles.map((b) => [b.item, b])) as Partial<Record<Item, Bundle>>;

/* ---------------- record cutting ---------------- */

export interface RejectLine {
  id: number;
  item: Item | '';
  size: Size | '';
  qty: string;
  reason: string;
}

export interface CuttingFormValues {
  cut: Record<LineKey, string>;
  /** Fabric used per item (meters), optional. */
  meters: Record<Item, string>;
  rejects: RejectLine[];
}

export interface CuttingFormErrors {
  cut?: Partial<Record<LineKey, Msg>>;
  meters?: Partial<Record<Item, Msg>>;
  /** An item with pieces but no fabric received. */
  items?: Partial<Record<Item, Msg>>;
  rejects?: Record<number, Partial<Record<'item' | 'size' | 'qty' | 'reason', Msg>>>;
  form?: Msg;
}

export const emptyCuttingForm = (): CuttingFormValues => ({
  cut: Object.fromEntries(LINES.map((l) => [l.key, ''])) as Record<LineKey, string>,
  meters: { Top: '', Bottom: '', Dupatta: '' },
  rejects: [],
});

const MAX = 1_000_000;
const WHOLE = /^\d+$/;
const METERS = /^\d+(\.\d{1,2})?$/;

export const validateCutting = (
  v: CuttingFormValues,
  bundles: Partial<Record<Item, Pick<Bundle, 'remainingMeters'>>>,
): { errors: CuttingFormErrors; entries?: undefined } | { errors?: undefined; entries: CuttingEntry[] } => {
  const errors: CuttingFormErrors = {};
  const set = <K extends 'cut' | 'meters' | 'items'>(group: K, key: string, m: Msg) => {
    errors[group] = { ...(errors[group] as object), [key]: m } as CuttingFormErrors[K];
  };

  // Good pieces per item + size.
  const lines = new Map<LineKey, { item: Item; size: Size; cutQty: number; rejectedQty: number; reason?: string }>();
  for (const { item, size, key } of LINES) {
    const raw = v.cut[key].trim();
    if (!raw) continue;
    if (!WHOLE.test(raw)) set('cut', key, msg('Use whole pieces (0 or more)'));
    else if (Number(raw) > MAX) set('cut', key, msg('That is too many pieces'));
    else if (Number(raw) > 0) lines.set(key, { item, size, cutQty: Number(raw), rejectedQty: 0 });
  }

  // Rejected pieces, each with a reason.
  const rejectErrors: NonNullable<CuttingFormErrors['rejects']> = {};
  const seen = new Set<LineKey>();
  for (const r of v.rejects) {
    const blank = !r.item && !r.size && !r.qty.trim() && !r.reason.trim();
    if (blank) continue;
    const e: Partial<Record<'item' | 'size' | 'qty' | 'reason', Msg>> = {};
    if (!r.item) e.item = msg('Choose the item');
    if (!r.size) e.size = msg('Choose the size');
    const qty = r.qty.trim();
    if (!qty) e.qty = msg('Enter the rejected pieces');
    else if (!WHOLE.test(qty) || Number(qty) <= 0) e.qty = msg('Use whole pieces, more than 0');
    else if (Number(qty) > MAX) e.qty = msg('That is too many pieces');
    if (!r.reason.trim()) e.reason = msg('Give a reason for the rejected pieces');
    else if (r.reason.trim().length > 500) e.reason = msg('Keep the reason under 500 characters');
    if (r.item && r.size) {
      const key = lineKey(r.item, r.size);
      if (seen.has(key)) e.size = msg('This item and size is already in the list');
      seen.add(key);
    }
    if (Object.keys(e).length) {
      rejectErrors[r.id] = e;
      continue;
    }
    const key = lineKey(r.item as Item, r.size as Size);
    const line = lines.get(key) ?? { item: r.item as Item, size: r.size as Size, cutQty: 0, rejectedQty: 0 };
    lines.set(key, { ...line, rejectedQty: Number(qty), reason: r.reason.trim() });
  }
  if (Object.keys(rejectErrors).length) errors.rejects = rejectErrors;

  // Fabric: must be received; meters used cannot be more than what is left.
  for (const item of ITEMS) {
    const hasPieces = [...lines.values()].some((l) => l.item === item);
    if (hasPieces && !bundles[item]) set('items', item, msg('{item} fabric has not been received yet', { item }));
    const raw = v.meters[item].trim();
    if (!raw) continue;
    if (!METERS.test(raw) || Number(raw) <= 0) set('meters', item, msg('Enter meters as a number more than 0 (up to 2 decimals)'));
    else if (!bundles[item]) set('meters', item, msg('{item} fabric has not been received yet', { item }));
    else if (Number(raw) > n(bundles[item]?.remainingMeters))
      set('meters', item, msg('Only {m} m of this fabric is left', { m: n(bundles[item]?.remainingMeters) }));
    else if (!hasPieces) set('meters', item, msg('Enter the pieces cut from this fabric'));
  }

  const hasErrors = errors.cut || errors.meters || errors.items || errors.rejects;
  if (!hasErrors && lines.size === 0) errors.form = msg('Enter the pieces cut or rejected');
  if (hasErrors || errors.form) return { errors };

  // Fabric used is recorded on the item's first line (the backend adds it to the bundle either way).
  const entries: CuttingEntry[] = [];
  const metersGiven = new Set<Item>();
  for (const { key } of LINES) {
    const l = lines.get(key);
    if (!l) continue;
    const entry: CuttingEntry = { item: l.item, size: l.size, cutQty: l.cutQty, rejectedQty: l.rejectedQty };
    if (l.rejectedQty > 0) entry.reason = l.reason;
    const meters = v.meters[l.item].trim();
    if (meters && !metersGiven.has(l.item)) {
      entry.materialUsedMeters = Number(meters);
      metersGiven.add(l.item);
    }
    entries.push(entry);
  }
  return { entries };
};

/** Screen order of the fields, for focusing the first mistake. */
export const cuttingFieldOrder = (e: CuttingFormErrors, v: CuttingFormValues): string | null => {
  for (const item of ITEMS) {
    for (const size of SIZES) if (e.cut?.[lineKey(item, size)]) return `cut-${item}-${size}`;
    if (e.items?.[item]) return `cut-${item}-${SIZES[0]}`;
    if (e.meters?.[item]) return `meters-${item}`;
  }
  for (const r of v.rejects) {
    const re = e.rejects?.[r.id];
    if (!re) continue;
    for (const k of ['item', 'size', 'qty', 'reason'] as const) if (re[k]) return `reject-${r.id}-${k}`;
  }
  return e.form ? `cut-${ITEMS[0]}-${SIZES[0]}` : null;
};

/* ---------------- send to the next department ---------------- */

export type SendFormValues = Partial<Record<LineKey, string>>;
export type SendFormErrors = { lines?: Partial<Record<LineKey, Msg>>; form?: Msg };

export const validateSend = (
  v: SendFormValues,
  ready: Partial<Record<LineKey, number>>,
): { errors: SendFormErrors; entries?: undefined } | { errors?: undefined; entries: QtyEntry[] } => {
  const errors: Partial<Record<LineKey, Msg>> = {};
  const entries: QtyEntry[] = [];
  for (const { item, size, key } of LINES) {
    const raw = (v[key] ?? '').trim();
    if (!raw) continue;
    const max = ready[key] ?? 0;
    if (!WHOLE.test(raw)) errors[key] = msg('Use whole pieces (0 or more)');
    else if (Number(raw) > max) errors[key] = msg('Only {n} ready to send', { n: max });
    else if (Number(raw) > 0) entries.push({ item, size, qty: Number(raw) });
  }
  if (Object.keys(errors).length) return { errors: { lines: errors } };
  if (entries.length === 0) return { errors: { form: msg('Enter the pieces to send') } };
  return { entries };
};
