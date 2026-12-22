import { FABRICS, ITEMS, LINING_OF, PARTS } from './constants';
import { fabricKey } from './fabric';
import type { Bundle, CuttingPart, CuttingRequest, Fabric, Item, Part, QtyEntry, Size, StageRow } from './types';

/**
 * Rules for the Cutting screen. They mirror the backend (usp_RecordCutting, usp_RefreshCutSets,
 * usp_TransferPieces) so mistakes show next to the field before anything is sent.
 * Cutting has no sizes: it records parts, and only complete sets go to Stitching.
 * Messages are English keys with optional values; the screen translates them with t().
 */
export interface Msg {
  key: string;
  vars?: Record<string, string | number>;
}
const msg = (key: string, vars?: Msg['vars']): Msg => ({ key, vars });

/** One line of pieces: an item and, from Stitching on, a size (null = no size yet). */
export type LineKey = string;
export const lineKey = (item: Item, size?: Size | null): LineKey => `${item}|${size ?? ''}`;

const n = (v: unknown) => Number(v) || 0;
const MAX = 1_000_000;
const WHOLE = /^\d+$/;
const METERS = /^\d+(\.\d{1,2})?$/;

/* ---------------- parts of a style ---------------- */

export interface Lining {
  topHasLining: boolean;
  bottomHasLining: boolean;
  /** The Top has Kali (cut in single pieces, `kaliPerTop` per Top). */
  hasKali?: boolean;
}

/** True if the style cuts this part (lining parts only with lining for that item, Kali only with Kali). */
export const partNeeded = (part: Part, lining: Lining): boolean => {
  const p = PARTS.find((x) => x.part === part);
  if (!p) return false;
  if (part === 'Kali') return Boolean(lining.hasKali);
  if (!p.lining) return true;
  return p.item === 'Top' ? lining.topHasLining : lining.bottomHasLining;
};

/** The parts this style cuts, in screen order: only for its own components (`components`, default all three). */
export const partsFor = (lining: Lining, item?: Item, components: Item[] = ITEMS): Part[] =>
  PARTS.filter((p) => (!item || p.item === item) && components.includes(p.item) && partNeeded(p.part, lining)).map((p) => p.part);

/* ---------------- numbers on screen ---------------- */

export interface PartLine {
  part: Part;
  lining: boolean;
  /** Counts towards a complete set for this style. */
  required: boolean;
  /** Single pieces. */
  cut: number;
  rejected: number;
  /** Kali only: pieces per set, whole sets and pieces left over. Other parts: one piece per set. */
  kali?: { perSet: number; sets: number; leftover: number };
}

/** How many sets a part line gives: Kali in whole sets of `perSet`, any other part one per piece. */
export const lineSets = (l: PartLine): number => (l.kali ? l.kali.sets : l.cut);

export interface ItemCut {
  item: Item;
  parts: PartLine[];
  /** Complete sets: the smallest count among the parts it needs. */
  sets: number;
  /** Sent to Stitching. */
  sent: number;
  /** Complete, not sent yet. */
  ready: number;
  /** Sent but Stitching has not received them yet. */
  notReceived: number;
  rejected: number;
  /** Parts holding the sets back (fewest cut while another part has more). */
  short: Part[];
  /** Fabric used from this item's bundle. */
  usedMeters: number;
}

export interface CuttingSummary {
  items: ItemCut[];
  totals: { sets: number; ready: number; sent: number; notReceived: number; rejected: number };
}

/**
 * Parts and sets per item. `parts` comes from the backend (with `required` for this style);
 * when it is missing, the parts are worked out from the style's lining.
 */
export const cuttingSummary = (stages: StageRow[], parts: CuttingPart[] = [], lining: Lining = { topHasLining: false, bottomHasLining: false }): CuttingSummary => {
  const cutting = new Map(stages.filter((r) => r.stage === 'CUTTING' && !r.size).map((r) => [r.item, r]));
  const stitching = new Map(stages.filter((r) => r.stage === 'STITCHING' && !r.size).map((r) => [r.item, r]));
  const byPart = new Map(parts.map((p) => [p.part, p]));

  const items = ITEMS.map((item): ItemCut => {
    const lines: PartLine[] = PARTS.filter((p) => p.item === item)
      .map((p) => {
        const got = byPart.get(p.part);
        const kali =
          p.part === 'Kali' && got
            ? (() => {
                const perSet = n(got.perSet);
                const cut = n(got.cut);
                // Whole sets from the backend; worked out when it sends only pieces.
                const sets = got.sets !== undefined ? n(got.sets) : perSet > 0 ? Math.floor(cut / perSet) : 0;
                const leftover = got.leftoverPieces !== undefined ? n(got.leftoverPieces) : perSet > 0 ? cut - sets * perSet : 0;
                return { perSet, sets, leftover };
              })()
            : undefined;
        return {
          part: p.part,
          lining: p.lining,
          required: got ? Boolean(got.required) : partNeeded(p.part, lining),
          cut: n(got?.cut),
          rejected: n(got?.rejected),
          ...(kali ? { kali } : {}),
        };
      })
      .filter((l) => l.required || l.cut > 0 || l.rejected > 0);
    const needed = lines.filter((l) => l.required);
    // A Top set needs one of each part and one Kali set: compare in sets, not pieces.
    const fewest = needed.length ? Math.min(...needed.map(lineSets)) : 0;
    const most = needed.length ? Math.max(...needed.map(lineSets)) : 0;
    const row = cutting.get(item);
    const sets = row ? n(row.processed) : fewest;
    const sent = n(row?.transferred);
    return {
      item,
      parts: lines,
      sets,
      sent,
      ready: Math.max(0, sets - sent),
      notReceived: Math.max(0, sent - n(stitching.get(item)?.received)),
      rejected: lines.reduce((t, l) => t + l.rejected, 0),
      short: most > fewest ? needed.filter((l) => lineSets(l) === fewest).map((l) => l.part) : [],
      usedMeters: Math.round(n(row?.materialUsedMeters) * 100) / 100,
    };
  });

  const total = (k: 'sets' | 'ready' | 'sent' | 'notReceived' | 'rejected') => items.reduce((t, i) => t + i[k], 0);
  return {
    items,
    totals: { sets: total('sets'), ready: total('ready'), sent: total('sent'), notReceived: total('notReceived'), rejected: total('rejected') },
  };
};

/** Fabric bundles of the product by fabric, lining included (only received ones). */
export const bundlesByItem = (bundles: Bundle[]): Partial<Record<Fabric, Bundle>> =>
  Object.fromEntries(bundles.map((b) => [b.item, b])) as Partial<Record<Fabric, Bundle>>;

/**
 * Bundles Cutting can cut from: the store has sent some of it to Cutting.
 * An older backend has no sends (no `sentToCutting`), so there a received bundle is enough.
 */
export const bundlesAtCutting = (bundles: Bundle[], fabrics: Fabric[] = ITEMS): Partial<Record<Fabric, Bundle>> =>
  bundlesByItem(bundles.filter((b) => fabrics.includes(b.item) && (b.sentToCutting === undefined || n(b.sentToCutting) > 0)));

/* ---------------- record cutting ---------------- */

export interface RejectPartLine {
  id: number;
  part: Part | '';
  qty: string;
  reason: string;
}

export interface CuttingFormValues {
  /** Good pieces per part. */
  cut: Partial<Record<Part, string>>;
  /** Fabric used per fabric bundle (meters), lining included; optional. */
  meters: Partial<Record<Fabric, string>>;
  rejects: RejectPartLine[];
}

export type RejectField = 'part' | 'qty' | 'reason';

export interface CuttingFormErrors {
  cut?: Partial<Record<Part, Msg>>;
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

/**
 * Checks one cutting session. `parts` = the parts this style cuts (lining only when it has lining).
 * Returns the request body when everything is right.
 */
export const validateCutting = (
  v: CuttingFormValues,
  bundles: Partial<Record<Fabric, Pick<Bundle, 'remainingMeters'>>>,
  parts: Part[],
): { errors: CuttingFormErrors; body?: undefined } | { errors?: undefined; body: CuttingRequest } => {
  const errors: CuttingFormErrors = {};
  const set = <K extends 'cut' | 'meters' | 'items'>(group: K, key: string, m: Msg) => {
    errors[group] = { ...(errors[group] as object), [key]: m } as CuttingFormErrors[K];
  };

  // Good pieces per part (each lining is its own entry).
  const lines = new Map<Part, { part: Part; cutQty: number; rejectedQty: number; reason?: string }>();
  for (const part of parts) {
    const raw = (v.cut[part] ?? '').trim();
    if (!raw) continue;
    if (!WHOLE.test(raw)) set('cut', part, msg('Use whole pieces (0 or more)'));
    else if (Number(raw) > MAX) set('cut', part, msg('That is too many pieces'));
    else if (Number(raw) > 0) lines.set(part, { part, cutQty: Number(raw), rejectedQty: 0 });
  }

  // Rejected pieces, each with a reason.
  const rejectErrors: NonNullable<CuttingFormErrors['rejects']> = {};
  const seen = new Set<Part>();
  for (const r of v.rejects) {
    if (!r.part && !r.qty.trim() && !r.reason.trim()) continue;
    const e: Partial<Record<RejectField, Msg>> = {};
    if (!r.part) e.part = msg('Choose the part');
    else if (!parts.includes(r.part)) e.part = msg('This style does not cut this part');
    const qty = r.qty.trim();
    if (!qty) e.qty = msg('Enter the rejected pieces');
    else if (!WHOLE.test(qty) || Number(qty) <= 0) e.qty = msg('Use whole pieces, more than 0');
    else if (Number(qty) > MAX) e.qty = msg('That is too many pieces');
    if (!r.reason.trim()) e.reason = msg('Give a reason for the rejected pieces');
    else if (r.reason.trim().length > 500) e.reason = msg('Keep the reason under 500 characters');
    if (r.part) {
      if (seen.has(r.part)) e.part = msg('This part is already in the list');
      seen.add(r.part);
    }
    if (Object.keys(e).length) {
      rejectErrors[r.id] = e;
      continue;
    }
    const part = r.part as Part;
    const line = lines.get(part) ?? { part, cutQty: 0, rejectedQty: 0 };
    lines.set(part, { ...line, rejectedQty: Number(qty), reason: r.reason.trim() });
  }
  if (Object.keys(rejectErrors).length) errors.rejects = rejectErrors;

  // Fabric: must be received; meters used cannot be more than what is left.
  for (const item of ITEMS) {
    const hasPieces = [...lines.values()].some((l) => itemOf(l.part) === item);
    if (hasPieces && !bundles[item]) set('items', item, msg('{item} raw material has not been sent to Cutting yet', { item }));
  }
  for (const item of FABRICS) {
    const raw = (v.meters[item] ?? '').trim();
    if (!raw) continue;
    if (!METERS.test(raw) || Number(raw) <= 0) set('meters', item, msg('Enter meters as a number more than 0 (up to 2 decimals)'));
    else if (!bundles[item]) set('meters', item, msg('{item} raw material has not been sent to Cutting yet', { item }));
    else if (Number(raw) > n(bundles[item]?.remainingMeters))
      set('meters', item, msg('Only {m} m of this fabric is left', { m: n(bundles[item]?.remainingMeters) }));
  }

  const fabric = FABRICS.filter((item) => (v.meters[item] ?? '').trim() && !errors.meters?.[item]).map((item) => ({
    item,
    meters: Number((v.meters[item] ?? '').trim()),
  }));
  const hasErrors = errors.cut || errors.meters || errors.items || errors.rejects;
  if (!hasErrors && lines.size === 0 && fabric.length === 0) errors.form = msg('Enter the pieces cut or rejected');
  if (hasErrors || errors.form) return { errors };

  const body: CuttingRequest = {
    parts: parts
      .filter((p) => lines.has(p))
      .map((p) => {
        const l = lines.get(p)!;
        return { part: p, cutQty: l.cutQty, rejectedQty: l.rejectedQty, ...(l.rejectedQty > 0 ? { reason: l.reason } : {}) };
      }),
    fabric,
  };
  return { body };
};

/** Screen order of the fields, for focusing the first mistake. */
export const cuttingFieldOrder = (e: CuttingFormErrors, v: CuttingFormValues, parts: Part[]): string | null => {
  for (const item of ITEMS) {
    const own = parts.filter((p) => itemOf(p) === item);
    for (const p of own) if (e.cut?.[p]) return partInputId(p);
    if (e.items?.[item] && own[0]) return partInputId(own[0]);
    if (e.meters?.[item]) return metersInputId(item);
    // Its lining fabric's box comes right after.
    const lining = FABRICS.find((f) => LINING_OF[f] === item);
    if (lining && e.meters?.[lining]) return metersInputId(lining);
  }
  for (const r of v.rejects) {
    const re = e.rejects?.[r.id];
    if (!re) continue;
    for (const k of ['part', 'qty', 'reason'] as const) if (re[k]) return `reject-${r.id}-${k}`;
  }
  return e.form && parts[0] ? partInputId(parts[0]) : null;
};

/** Input id of a fabric's "meters used" box ("Top Lining" → meters-Top-Lining). */
export const metersInputId = (fabric: Fabric): string => `meters-${fabricKey(fabric)}`;

/** Input id of a part's box ("Top lining" → cut-Top-lining). */
export const partInputId = (part: Part): string => `cut-${part.replace(/\s+/g, '-')}`;

/* ---------------- amounts per line (send, receive, pack) ---------------- */

export interface QtyLimit {
  item: Item;
  /** null = no size (Cutting, Stitching before a tailor). */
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

/** Cutting → Stitching: complete sets per item, no size. */
export const validateSend = (v: SendFormValues, items: Pick<ItemCut, 'item' | 'ready'>[]) =>
  validateQtyLines(
    v,
    items.map((i) => ({ item: i.item, size: null, max: i.ready })),
    'Only {n} complete sets are ready',
    'Enter the sets to send',
  );

/** Shared by the department rules. */
export { msg, WHOLE, MAX };
