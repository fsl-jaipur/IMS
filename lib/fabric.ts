import { ITEMS, LOW_FABRIC_METERS } from './constants';
import type { Bundle, Item, OverviewBundle, ProductProgress, ReceiveBundle, Unit } from './types';

/* ---------------- fabric per product ---------------- */

export type FabricStatus = 'Not received' | 'Partly received' | 'Fully received';
export const FABRIC_STATUSES: FabricStatus[] = ['Not received', 'Partly received', 'Fully received'];

export interface FabricRow {
  productCode: string;
  imageUrl: string | null;
  receivedAt: string;
  bundles: Partial<Record<Item, OverviewBundle>>;
  /** The product's components; a bundle is only expected for these. */
  items: Item[];
  status: FabricStatus;
  /** At least one bundle in use is under LOW_FABRIC_METERS. */
  low: boolean;
  receivedMeters: number;
  rejectedMeters: number;
  usedMeters: number;
  remainingMeters: number;
  /** Latest delivery, for sorting. */
  lastDelivery: string | null;
}

/** Meters that can be cut: received minus rejected. */
export const usableMeters = (b: Pick<OverviewBundle, 'receivedMeters' | 'rejectedMeters'>): number =>
  Math.max(0, b.receivedMeters - b.rejectedMeters);

export const isLow = (b: OverviewBundle): boolean =>
  usableMeters(b) > 0 && b.usedMeters > 0 && b.remainingMeters < LOW_FABRIC_METERS;

const sum = (bundles: OverviewBundle[], key: 'receivedMeters' | 'rejectedMeters' | 'usedMeters' | 'remainingMeters') =>
  Math.round(bundles.reduce((total, b) => total + Number(b[key] || 0), 0) * 100) / 100;

/** One row per product with its Top, Bottom and Dupatta bundles (if received). */
export const fabricRows = (products: ProductProgress[], bundles: OverviewBundle[]): FabricRow[] =>
  products.map((p) => {
    const mine = bundles.filter((b) => b.productCode === p.productCode);
    const byItem: Partial<Record<Item, OverviewBundle>> = {};
    for (const b of mine) byItem[b.item] = b;
    // An older backend sends no components: expect all three.
    const items = p.items && p.items.length > 0 ? ITEMS.filter((i) => p.items!.includes(i)) : ITEMS;
    const count = items.filter((i) => byItem[i]).length;
    const dates = mine.map((b) => b.receivedAt).filter(Boolean).sort();
    return {
      productCode: p.productCode,
      imageUrl: p.imageUrl,
      receivedAt: p.receivedAt,
      bundles: byItem,
      items,
      status: count === 0 ? 'Not received' : count < items.length ? 'Partly received' : 'Fully received',
      low: mine.some(isLow),
      receivedMeters: sum(mine, 'receivedMeters'),
      rejectedMeters: sum(mine, 'rejectedMeters'),
      usedMeters: sum(mine, 'usedMeters'),
      remainingMeters: sum(mine, 'remainingMeters'),
      lastDelivery: dates.at(-1) ?? null,
    };
  });

/* ---------------- one bundle, in its unit ---------------- */

type AnyBundle = Partial<Pick<
  Bundle,
  'unit' | 'receivedQuantity' | 'rejectedQuantity' | 'sentToCutting' | 'availableQuantity' | 'receivedMeters' | 'rejectedMeters' | 'remainingMeters'
>>;

/** Unit codes as the backend spells them. */
const UNIT = { pieces: 'PIECES', meters: 'METERS' } as const satisfies Record<string, Unit>;
/** An older backend only knew meters. */
const DEFAULT_UNIT: Unit = UNIT.meters;
export const bundleUnit = (b: Pick<Bundle, 'unit'>): Unit => b.unit ?? DEFAULT_UNIT;
export const bundleReceived = (b: AnyBundle): number => Number(b.receivedQuantity ?? b.receivedMeters ?? 0);
export const bundleRejected = (b: AnyBundle): number => Number(b.rejectedQuantity ?? b.rejectedMeters ?? 0);
export const bundleSent = (b: AnyBundle): number => Number(b.sentToCutting ?? 0);
/**
 * The most that can still be sent to Cutting: received − rejected − already sent.
 * Uses `availableQuantity` when the backend sends it. Only a bundle with no quantity fields at all
 * (an older backend, meters only) falls back to the meters left after cutting: for a pieces bundle
 * `remainingMeters` is 0 and would hide it.
 */
export const bundleAvailable = (b: AnyBundle): number => {
  if (b.availableQuantity !== undefined && b.availableQuantity !== null) return Number(b.availableQuantity);
  const hasQuantities = b.unit !== undefined || b.receivedQuantity !== undefined || b.sentToCutting !== undefined;
  if (!hasQuantities && b.remainingMeters !== undefined) return Number(b.remainingMeters);
  return Math.max(0, bundleReceived(b) - bundleRejected(b) - bundleSent(b));
};

/* ---------------- receive form ---------------- */

export interface BundleInput {
  unit: Unit;
  quantity: string;
  bundleNumber: string;
}

export interface ReceiveFormValues {
  productCode: string;
  bundles: Record<Item, BundleInput>;
}

export type BundleErrors = Partial<Record<'quantity' | 'bundleNumber', string>>;

export interface ReceiveFormErrors {
  productCode?: string;
  /** Shown above the bundles when nothing was entered. */
  form?: string;
  bundles?: Partial<Record<Item, BundleErrors>>;
}

const emptyBundle = (): BundleInput => ({ unit: DEFAULT_UNIT, quantity: '', bundleNumber: '' });

export const emptyReceiveForm = (productCode = ''): ReceiveFormValues => ({
  productCode,
  bundles: { Top: emptyBundle(), Bottom: emptyBundle(), Dupatta: emptyBundle() },
});

export const MAX_QUANTITY = 1_000_000;
const METERS = /^\d+(\.\d{1,2})?$/;
const PIECES = /^\d+$/;
/** Pieces are whole numbers; meters may have 2 decimals. */
const inPieces = (u: Unit) => u === UNIT.pieces;

const isBlank = (b: BundleInput) => !b.quantity.trim() && !b.bundleNumber.trim();

/**
 * Checks the form the same way the backend does, so mistakes show next to the field.
 * Only `items` (the product's own components) are read. Messages are English keys; the screen translates them.
 */
export const validateReceive = (
  v: ReceiveFormValues,
  items: Item[] = ITEMS,
): { errors: ReceiveFormErrors; data?: undefined } | { errors?: undefined; data: { productCode: string; bundles: ReceiveBundle[] } } => {
  const errors: ReceiveFormErrors = {};
  const bundleErrors: Partial<Record<Item, BundleErrors>> = {};
  const out: ReceiveBundle[] = [];

  if (!v.productCode) errors.productCode = 'Choose a product';

  for (const item of ITEMS.filter((i) => items.includes(i))) {
    const b = v.bundles[item];
    if (isBlank(b)) continue;
    const e: BundleErrors = {};
    const quantity = b.quantity.trim();
    const bundleNumber = b.bundleNumber.trim();

    if (!quantity) e.quantity = 'Enter the quantity received';
    else if (inPieces(b.unit) && (!PIECES.test(quantity) || Number(quantity) <= 0))
      e.quantity = 'Enter whole pieces, more than 0';
    else if (!inPieces(b.unit) && (!METERS.test(quantity) || Number(quantity) <= 0))
      e.quantity = 'Enter meters as a number more than 0 (up to 2 decimals)';
    else if (Number(quantity) > MAX_QUANTITY) e.quantity = 'That is too much for one bundle';
    if (bundleNumber.length > 50) e.bundleNumber = 'Keep the bundle number under 50 characters';

    if (Object.keys(e).length) bundleErrors[item] = e;
    else out.push({ item, unit: b.unit, quantity: Number(quantity), ...(bundleNumber ? { bundleNumber } : {}) });
  }

  if (Object.keys(bundleErrors).length) errors.bundles = bundleErrors;
  else if (out.length === 0) errors.form = 'Enter the quantity for at least one bundle';

  if (errors.productCode || errors.bundles || errors.form) return { errors };
  return { data: { productCode: v.productCode, bundles: out } };
};

/** Field ids in the receive drawer, in screen order, for focusing the first mistake. */
export const receiveFieldOrder = (errors: ReceiveFormErrors, items: Item[] = ITEMS): string | null => {
  if (errors.productCode) return 'receive-product';
  for (const item of ITEMS) {
    const e = errors.bundles?.[item];
    if (!e) continue;
    for (const key of ['quantity', 'bundleNumber'] as const) if (e[key]) return `receive-${item}-${key}`;
  }
  const first = ITEMS.find((i) => items.includes(i));
  return errors.form && first ? `receive-${first}-quantity` : null;
};

/* ---------------- send to Cutting ---------------- */

/** An English message key with its placeholders, translated by the screen. */
export interface Msg {
  key: string;
  vars?: Record<string, string | number>;
}

export interface SendErrors {
  form?: Msg;
  items?: Partial<Record<Item, Msg>>;
}

/**
 * Checks "Send to Cutting": a number in the bundle's unit (whole pieces, or meters with up to 2 decimals),
 * not more than is available. Empty lines are skipped; at least one is needed.
 */
export const validateSendToCutting = (
  values: Partial<Record<Item, string>>,
  bundles: Partial<Record<Item, { unit: Unit; available: number }>>,
): { errors: SendErrors; data?: undefined } | { errors?: undefined; data: { item: Item; quantity: number }[] } => {
  const items: Partial<Record<Item, Msg>> = {};
  const out: { item: Item; quantity: number }[] = [];
  for (const item of ITEMS) {
    const raw = (values[item] ?? '').trim();
    const b = bundles[item];
    if (!raw || !b) continue;
    const ok = inPieces(b.unit) ? PIECES.test(raw) : METERS.test(raw);
    const n = Number(raw);
    if (!ok || n <= 0)
      items[item] = { key: inPieces(b.unit) ? 'Enter whole pieces, more than 0' : 'Enter meters as a number more than 0 (up to 2 decimals)' };
    else if (n > b.available + 1e-9) items[item] = { key: 'Only {n} available', vars: { n: b.available } };
    else out.push({ item, quantity: n });
  }
  if (Object.keys(items).length) return { errors: { items } };
  if (out.length === 0) return { errors: { form: { key: 'Enter how much to send for at least one component' } } };
  return { data: out };
};
