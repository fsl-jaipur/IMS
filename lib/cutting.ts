import { FABRICS, ITEMS, LINING_OF, PARTS, itemHasSize } from './constants';
import { fabricKey } from './fabric';
import { readEstimates, type FabricEstimate } from './garment';
import { readSendTo } from './moves';
import type { CuttingFabricBalance, CuttingPart, CuttingReceipt, CuttingRequest, Fabric, Incoming, Item, Part, QtyEntry, Size, StageCode } from './types';

/**
 * Rules for the Cutting screen. They mirror the backend (usp_RecordCutting, usp_RefreshCutSets,
 * usp_TransferPieces) so mistakes show next to the field before anything is sent.
 * Top and Bottom parts are cut per size (a Dupatta has none), and only complete sets of a size go to Stitching.
 * Messages are English keys with optional values; the screen translates them with t().
 */
export interface Msg {
  key: string;
  vars?: Record<string, string | number>;
}
const msg = (key: string, vars?: Msg['vars']): Msg => ({ key, vars });

/** One line of pieces: an item and its size (null = Dupatta). */
export type LineKey = string;
export const lineKey = (item: Item, size?: Size | null): LineKey => `${item}|${size ?? ''}`;

const n = (v: unknown) => Number(v) || 0;
const MAX = 1_000_000;
const WHOLE = /^\d+$/;
const METERS = /^\d+(\.\d{1,2})?$/;

/* ---------------- parts of a style ---------------- */

export interface Lining {
  hasTopLining: boolean;
  hasBottomLining: boolean;
  /** The Top has Kali (entered in sets: 1 set = `kaliPerTop` pieces = one Top). */
  hasKali?: boolean;
}

/** True if the style cuts this part (lining parts only with lining for that item, Kali only with Kali). */
export const partNeeded = (part: Part, lining: Lining): boolean => {
  const p = PARTS.find((x) => x.part === part);
  if (!p) return false;
  if (part === 'Kali') return Boolean(lining.hasKali);
  if (!p.lining) return true;
  return p.item === 'Top' ? lining.hasTopLining : lining.hasBottomLining;
};

/** The parts this style cuts, in screen order: only for its own components (`components`, default all three). */
export const partsFor = (lining: Lining, item?: Item, components: Item[] = ITEMS): Part[] =>
  PARTS.filter((p) => (!item || p.item === item) && components.includes(p.item) && partNeeded(p.part, lining)).map((p) => p.part);

/* ---------------- GET /cutting/:productCode ---------------- */

export interface PartLine {
  part: Part;
  /** Counts towards a complete set for this style. */
  required: boolean;
  /** Single pieces, all sizes together. */
  cut: number;
  rejected: number;
}

/** One item in one size (size null = Dupatta, or entries from before sizes were recorded in Cutting). */
export interface SizeCut {
  size: Size | null;
  /** Good pieces of each part (Kali: in sets, one set per Top). */
  cut: Partial<Record<Part, number>>;
  /** Pieces left over that do not make a set yet. */
  extra: Partial<Record<Part, number>>;
  /** Complete pieces of this item: every part cut in the same size. */
  sets: number;
  /** Sent to Stitching. */
  sent: number;
  /** Complete, not sent yet. */
  ready: number;
}

export interface ItemCut {
  item: Item;
  parts: PartLine[];
  sizes: SizeCut[];
  sets: number;
  sent: number;
  ready: number;
  rejected: number;
}

export interface CuttingDetail {
  productCode: string;
  /** The sizes the product comes in, in order. */
  sizes: Size[];
  lining: Lining;
  /** Kali pieces one Top needs; 0 without Kali. */
  kaliPerTop: number;
  /** Only the product's own items. */
  items: ItemCut[];
  /** Full sets, from the backend: 1 Top + 1 Bottom of the same size + 1 Dupatta (only the product's own items). Never the items added up. */
  fullSets: { complete: number; ready: number; sent: number };
  rejected: number;
  /** What the store sent, and what Cutting has received of it. */
  fabric: CuttingFabricBalance[];
  receipts: CuttingReceipt[];
  /** Departments the pieces may go to. null = an older backend: only Stitching. */
  canSendTo: StageCode[] | null;
  /** Pieces other departments sent back to Cutting, not received yet. */
  incoming: Incoming[];
  /** Pieces that came back and wait here. They count per piece, not as cut parts. */
  returned: { item: Item; size: Size | null; max: number }[];
  /** Pieces the fabric used stands for and the rest can make, for Top and Bottom fabric in meters. */
  estimates: FabricEstimate[];
}

type Obj = Record<string, unknown>;
const isObj = (v: unknown): v is Obj => typeof v === 'object' && v !== null && !Array.isArray(v);
const isNumber = (v: unknown): boolean => (typeof v === 'number' || (typeof v === 'string' && v.trim() !== '')) && Number.isFinite(Number(v));

/** { Front: 10, 'Top lining': 8 } with only this item's parts and real numbers, else null. */
const readParts = (raw: unknown, item: Item): Partial<Record<Part, number>> | null => {
  if (!isObj(raw)) return null;
  const known = PARTS.filter((p) => p.item === item).map((p) => p.part as string);
  if (Object.entries(raw).some(([part, value]) => !known.includes(part) || !isNumber(value))) return null;
  return Object.fromEntries(Object.entries(raw).map(([part, value]) => [part, Number(value)]));
};

const readSize = (raw: unknown, item: Item): SizeCut | null => {
  if (!isObj(raw) || !(raw.size === null || typeof raw.size === 'string')) return null;
  const cut = readParts(raw.cut, item);
  const extra = readParts(raw.extra, item);
  if (!cut || !extra || ![raw.complete, raw.sentToStitching, raw.readyToSend].every(isNumber)) return null;
  return { size: raw.size, cut, extra, sets: Number(raw.complete), sent: Number(raw.sentToStitching), ready: Number(raw.readyToSend) };
};

/** Pieces sent back to Cutting, received and not yet sent on or rejected: per item and size, from the department's `summary`. */
const readReturned = (summary: unknown): { item: Item; size: Size | null; max: number }[] =>
  (Array.isArray(summary) ? (summary as Obj[]) : [])
    .map((r) => ({ item: r.item as Item, size: (r.size as Size | null) ?? null, max: n(r.returnedReceived) - n(r.returnedRejected) - n(r.sentWithoutWork) }))
    .filter((r) => ITEMS.includes(r.item) && r.max > 0);

/**
 * Reads the Cutting department's answer. Returns null when it does not look as expected, so the
 * screen says so instead of showing zeros.
 */
export const readCutting = (raw: unknown): CuttingDetail | null => {
  if (!isObj(raw) || typeof raw.productCode !== 'string' || !Array.isArray(raw.sizes) || !Array.isArray(raw.parts)) return null;
  const partRows = raw.parts as CuttingPart[];
  const items: ItemCut[] = [];
  for (const [key, item] of [['top', 'Top'], ['bottom', 'Bottom'], ['dupatta', 'Dupatta']] as const) {
    const group = raw[key];
    if (group == null) continue; // not in this product
    if (!isObj(group)) return null;
    let sizes: (SizeCut | null)[];
    if (item === 'Dupatta') {
      // One shared count, no sizes.
      if (![group.cut, group.sentToStitching, group.readyToSend].every(isNumber)) return null;
      const cut = Number(group.cut);
      sizes = [{ size: null, cut: { Dupatta: cut }, extra: {}, sets: cut, sent: Number(group.sentToStitching), ready: Number(group.readyToSend) }];
    } else {
      if (!Array.isArray(group.sizes)) return null;
      sizes = group.sizes.map((s: unknown) => readSize(s, item));
    }
    if (sizes.some((s) => s === null)) return null;
    const rows = sizes as SizeCut[];
    const parts = PARTS.filter((p) => p.item === item).flatMap((p): PartLine[] => {
      const row = partRows.find((x) => x.part === p.part);
      return row ? [{ part: p.part, required: Boolean(row.required), cut: n(row.cut), rejected: n(row.rejected) }] : [];
    });
    const sum = (k: 'sets' | 'sent' | 'ready') => rows.reduce((t, x) => t + x[k], 0);
    items.push({ item, parts, sizes: rows, sets: sum('sets'), sent: sum('sent'), ready: sum('ready'), rejected: parts.reduce((t, x) => t + x.rejected, 0) });
  }
  const full = raw.fullSets;
  if (!isObj(full) || ![full.complete, full.readyToSend, full.sentToStitching].every(isNumber)) return null;
  const lining = isObj(raw.lining) ? raw.lining : {};
  const kaliPerTop = isObj(raw.kali) ? n(raw.kali.perTop) : 0;
  const fabric = isObj(raw.fabric) ? raw.fabric : {};
  return {
    productCode: raw.productCode,
    sizes: raw.sizes as Size[],
    lining: { hasTopLining: Boolean(lining.hasTopLining), hasBottomLining: Boolean(lining.hasBottomLining), hasKali: kaliPerTop > 0 },
    kaliPerTop,
    items,
    fullSets: { complete: Number(full.complete), ready: Number(full.readyToSend), sent: Number(full.sentToStitching) },
    rejected: items.reduce((t, i) => t + i.rejected, 0),
    fabric: ((fabric.fabric ?? []) as CuttingFabricBalance[]).map((f) => ({ ...f, sent: n(f.sent), received: n(f.received), notYetReceived: n(f.notYetReceived) })),
    canSendTo: readSendTo(raw.canSendTo, 'CUTTING'),
    incoming: Array.isArray(raw.incoming) ? (raw.incoming as Incoming[]) : [],
    returned: readReturned(raw.summary),
    estimates: readEstimates(raw.fabricEstimates),
    receipts: ((fabric.receipts ?? []) as CuttingReceipt[]).map((x) => ({ ...x, id: Number(x.id), quantity: n(x.quantity) })),
  };
};

/** The parts holding a size back: the fewest, while another part has more. Every part counts one per item (Kali is in sets). */
export const shortParts = (cut: Partial<Record<Part, number>>, needed: Part[]): Part[] => {
  const sets = needed.map((p) => n(cut[p]));
  const fewest = Math.min(...sets);
  return needed.length > 0 && Math.max(...sets) > fewest ? needed.filter((_, i) => sets[i] === fewest) : [];
};

/** Fabric Cutting has received, and so can cut from. */
export type CuttingFabrics = Partial<Record<Fabric, Pick<CuttingFabricBalance, 'unit' | 'sent' | 'received' | 'cuttingFinishedAt'>>>;

export const fabricsAtCutting = (fabric: CuttingFabricBalance[]): CuttingFabrics =>
  Object.fromEntries(fabric.filter((f) => f.received > 0).map((f) => [f.item, f]));

/* ---------------- record cutting ---------------- */

/** One box of the form: a part in one size (no size for a Dupatta). */
export type CutKey = string;
export const cutKey = (part: Part, size?: Size | null): CutKey => `${part}|${size ?? ''}`;

export interface RejectPartLine {
  id: number;
  part: Part | '';
  /** '' = not chosen, or a Dupatta. */
  size: Size | '';
  qty: string;
  reason: string;
}

export interface CuttingFormValues {
  /** Good pieces per part and size (see cutKey). */
  cut: Partial<Record<CutKey, string>>;
  /** Fabric used per fabric bundle (meters), lining included; optional. */
  meters: Partial<Record<Fabric, string>>;
  rejects: RejectPartLine[];
}

export type RejectField = 'part' | 'size' | 'qty' | 'reason';

export interface CuttingFormErrors {
  cut?: Partial<Record<CutKey, Msg>>;
  meters?: Partial<Record<Fabric, Msg>>;
  /** An item with pieces but no fabric received. */
  items?: Partial<Record<Item, Msg>>;
  rejects?: Record<number, Partial<Record<RejectField, Msg>>>;
  form?: Msg;
}

export const emptyCuttingForm = (): CuttingFormValues => ({
  cut: {},
  meters: {},
  rejects: [],
});

const itemOf = (part: Part): Item => PARTS.find((p) => p.part === part)!.item;
/** True when this part is counted per size (everything but the Dupatta). */
export const partHasSize = (part: Part): boolean => itemHasSize(itemOf(part));
/** The boxes of a part: one per size, or a single one for the Dupatta. */
export const partSizes = (part: Part, sizes: Size[]): (Size | null)[] => (partHasSize(part) ? sizes : [null]);

/**
 * Checks one cutting session. `parts` = the parts this style cuts (lining only when it has lining),
 * `sizes` = the sizes the product comes in.
 * Returns the request body when everything is right.
 */
export const validateCutting = (
  v: CuttingFormValues,
  fabrics: Partial<Record<Fabric, Pick<CuttingFabricBalance, 'received'>>>,
  parts: Part[],
  sizes: Size[],
): { errors: CuttingFormErrors; body?: undefined } | { errors?: undefined; body: CuttingRequest } => {
  const errors: CuttingFormErrors = {};
  const set = <K extends 'cut' | 'meters' | 'items'>(group: K, key: string, m: Msg) => {
    errors[group] = { ...(errors[group] as object), [key]: m } as CuttingFormErrors[K];
  };

  // Good pieces per part and size (each lining is its own entry).
  const boxes = parts.flatMap((part) => partSizes(part, sizes).map((size) => ({ part, size, key: cutKey(part, size) })));
  const lines = new Map<CutKey, { part: Part; cutQty: number; rejectedQty: number; reason?: string }>();
  for (const { part, key } of boxes) {
    const raw = (v.cut[key] ?? '').trim();
    if (!raw) continue;
    if (!WHOLE.test(raw)) set('cut', key, msg('Use whole pieces (0 or more)'));
    else if (Number(raw) > MAX) set('cut', key, msg('That is too many pieces'));
    else if (Number(raw) > 0) lines.set(key, { part, cutQty: Number(raw), rejectedQty: 0 });
  }

  // Rejected pieces, each with a reason.
  const rejectErrors: NonNullable<CuttingFormErrors['rejects']> = {};
  const seen = new Set<CutKey>();
  for (const r of v.rejects) {
    if (!r.part && !r.size && !r.qty.trim() && !r.reason.trim()) continue;
    const e: Partial<Record<RejectField, Msg>> = {};
    if (!r.part) e.part = msg('Choose the part');
    else if (!parts.includes(r.part)) e.part = msg('This style does not cut this part');
    const sized = !!r.part && partHasSize(r.part);
    if (sized && (!r.size || !sizes.includes(r.size))) e.size = msg('Choose the size');
    const qty = r.qty.trim();
    if (!qty) e.qty = msg('Enter the rejected pieces');
    else if (!WHOLE.test(qty) || Number(qty) <= 0) e.qty = msg('Use whole pieces, more than 0');
    else if (Number(qty) > MAX) e.qty = msg('That is too many pieces');
    if (!r.reason.trim()) e.reason = msg('Give a reason for the rejected pieces');
    else if (r.reason.trim().length > 500) e.reason = msg('Keep the reason under 500 characters');
    const key = r.part ? cutKey(r.part, sized ? r.size : null) : '';
    if (key && !e.size) {
      if (seen.has(key)) e.part = msg(sized ? 'This part and size is already in the list' : 'This part is already in the list');
      seen.add(key);
    }
    if (Object.keys(e).length) {
      rejectErrors[r.id] = e;
      continue;
    }
    const part = r.part as Part;
    const line = lines.get(key) ?? { part, cutQty: 0, rejectedQty: 0 };
    lines.set(key, { ...line, rejectedQty: Number(qty), reason: r.reason.trim() });
  }
  if (Object.keys(rejectErrors).length) errors.rejects = rejectErrors;

  // Fabric: Cutting must have received it, and cannot use more than that. (The backend also counts what was used before.)
  for (const item of ITEMS) {
    const hasPieces = [...lines.values()].some((l) => itemOf(l.part) === item);
    if (hasPieces && !fabrics[item]) set('items', item, msg('Cutting has not received {item} raw material yet', { item }));
  }
  for (const item of FABRICS) {
    const raw = (v.meters[item] ?? '').trim();
    if (!raw) continue;
    if (!METERS.test(raw) || Number(raw) <= 0) set('meters', item, msg('Enter meters as a number more than 0 (up to 2 decimals)'));
    else if (!fabrics[item]) set('meters', item, msg('Cutting has not received {item} raw material yet', { item }));
    else if (Number(raw) > n(fabrics[item]?.received))
      set('meters', item, msg('Cutting has received only {m} m of this fabric', { m: n(fabrics[item]?.received) }));
  }

  const fabric = FABRICS.filter((item) => (v.meters[item] ?? '').trim() && !errors.meters?.[item]).map((item) => ({
    item,
    meters: Number((v.meters[item] ?? '').trim()),
  }));
  const hasErrors = errors.cut || errors.meters || errors.items || errors.rejects;
  if (!hasErrors && lines.size === 0 && fabric.length === 0) errors.form = msg('Enter the pieces cut or rejected');
  if (hasErrors || errors.form) return { errors };

  const body: CuttingRequest = {
    parts: boxes
      .filter((b) => lines.has(b.key))
      .map(({ part, size, key }) => {
        const l = lines.get(key)!;
        return { part, ...(size ? { size } : {}), cutQty: l.cutQty, rejectedQty: l.rejectedQty, ...(l.rejectedQty > 0 ? { reason: l.reason } : {}) };
      }),
    fabric,
  };
  return { body };
};

/** Screen order of the fields, for focusing the first mistake. */
export const cuttingFieldOrder = (e: CuttingFormErrors, v: CuttingFormValues, parts: Part[], sizes: Size[]): string | null => {
  const firstBox = (p: Part) => partInputId(p, partSizes(p, sizes)[0]);
  for (const item of ITEMS) {
    const own = parts.filter((p) => itemOf(p) === item);
    for (const p of own) for (const s of partSizes(p, sizes)) if (e.cut?.[cutKey(p, s)]) return partInputId(p, s);
    if (e.items?.[item] && own[0]) return firstBox(own[0]);
    if (e.meters?.[item]) return metersInputId(item);
    // Its lining fabric's box comes right after.
    const lining = FABRICS.find((f) => LINING_OF[f] === item);
    if (lining && e.meters?.[lining]) return metersInputId(lining);
  }
  for (const r of v.rejects) {
    const re = e.rejects?.[r.id];
    if (!re) continue;
    for (const k of ['part', 'size', 'qty', 'reason'] as const) if (re[k]) return `reject-${r.id}-${k}`;
  }
  return e.form && parts[0] ? firstBox(parts[0]) : null;
};

/** The same number in every box of these parts, one box per size. '' empties them. Boxes of other parts stay as they are. */
export const fillCut = (cut: CuttingFormValues['cut'], parts: Part[], sizes: Size[], value: string): CuttingFormValues['cut'] => ({
  ...cut,
  ...Object.fromEntries(parts.flatMap((p) => partSizes(p, sizes).map((s) => [cutKey(p, s), value]))),
});

/** Input id of a fabric's "meters used" box ("Top Lining" → meters-Top-Lining). */
export const metersInputId = (fabric: Fabric): string => `meters-${fabricKey(fabric)}`;

/** Input id of a part's box in one size ("Top lining", "M" → cut-Top-lining-M). */
export const partInputId = (part: Part, size?: Size | null): string => `cut-${part}${size ? `-${size}` : ''}`.replace(/\s+/g, '-');

/* ---------------- amounts per line (send, receive, pack) ---------------- */

export interface QtyLimit {
  item: Item;
  /** null = no size (Dupatta). */
  size: Size | null;
  /** Most that can be entered on this line. */
  max: number;
}

export type SendFormValues = Partial<Record<LineKey, string>>;
export type SendFormErrors = { lines?: Partial<Record<LineKey, Msg>>; form?: Msg };

/**
 * Checks whole-piece amounts per line against each line's maximum.
 * `overKey` is shown when a line is over its maximum (gets {n}); `emptyKey` when nothing was entered.
 */
export const validateQtyLines = (
  v: SendFormValues,
  lines: QtyLimit[],
  overKey = 'Only {n} ready to send',
  emptyKey = 'Enter the pieces to send',
): { errors: SendFormErrors; entries?: undefined } | { errors?: undefined; entries: QtyEntry[] } => {
  const errors: Partial<Record<LineKey, Msg>> = {};
  const entries: QtyEntry[] = [];
  for (const { item, size, max } of lines) {
    const key = lineKey(item, size);
    const raw = (v[key] ?? '').trim();
    if (!raw) continue;
    if (!WHOLE.test(raw)) errors[key] = msg('Use whole pieces (0 or more)');
    else if (Number(raw) > max) errors[key] = msg(overKey, { n: max });
    else if (Number(raw) > 0) entries.push(size ? { item, size, qty: Number(raw) } : { item, qty: Number(raw) });
  }
  if (Object.keys(errors).length) return { errors: { lines: errors } };
  if (entries.length === 0) return { errors: { form: msg(emptyKey) } };
  return { entries };
};

/** Shared by the department rules. */
export { msg, WHOLE, MAX };
