import { FABRICS, ITEMS } from './constants';
import { hasCategory, type FabricWidth } from './garment';
import type { Bundle, CuttingFabricBalance, Fabric, Item, RawMaterialFabric, RawMaterialRow, RawMaterialStatus, ReceiveBundle, Unit } from './types';

/* ---------------- fabric per product (GET /raw-material/products) ---------------- */

export type FabricStatus = 'Not received' | 'Partly received' | 'Fully received';
export const FABRIC_STATUSES: FabricStatus[] = ['Not received', 'Partly received', 'Fully received'];

/** The backend's status, as the screen names it (based on the product's own Top, Bottom and Dupatta). */
export const RAW_STATUS_LABEL: Record<RawMaterialStatus, FabricStatus> = {
  PENDING: 'Not received',
  PARTLY_RECEIVED: 'Partly received',
  FULLY_RECEIVED: 'Fully received',
};

export interface FabricRow {
  productCode: string;
  imageUrl: string | null;
  /** What was received of each component, in the bundle's unit (or not received / not in the product). */
  cells: Record<Item, RawMaterialFabric>;
  /** The product's own components. */
  items: Item[];
  status: FabricStatus;
}

/** One row per product from the raw material overview. */
export const rawMaterialRows = (rows: RawMaterialRow[]): FabricRow[] =>
  rows.map((r) => {
    const cells: Record<Item, RawMaterialFabric> = { Top: r.top, Bottom: r.bottom, Dupatta: r.dupatta };
    return {
      productCode: r.productCode,
      imageUrl: r.imageUrl,
      cells,
      items: ITEMS.filter((i) => cells[i].state !== 'NOT_IN_PRODUCT'),
      status: RAW_STATUS_LABEL[r.status] ?? 'Not received',
    };
  });

/** Field id part for a fabric ("Top Lining" → Top-Lining). */
export const fabricKey = (f: Fabric): string => f.replace(/\s+/g, '-');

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
  /** Top and Bottom fabric in meters: for the estimate in Cutting. '' = not chosen. */
  width?: FabricWidth | '';
}

export interface ReceiveFormValues {
  productCode: string;
  bundles: Record<Fabric, BundleInput>;
}

export type BundleErrors = Partial<Record<'quantity' | 'bundleNumber', string>>;

export interface ReceiveFormErrors {
  productCode?: string;
  /** Shown above the bundles when nothing was entered. */
  form?: string;
  bundles?: Partial<Record<Fabric, BundleErrors>>;
}

const emptyBundle = (): BundleInput => ({ unit: DEFAULT_UNIT, quantity: '', bundleNumber: '', width: '' });

export const emptyReceiveForm = (productCode = ''): ReceiveFormValues => ({
  productCode,
  bundles: Object.fromEntries(FABRICS.map((f) => [f, emptyBundle()])) as Record<Fabric, BundleInput>,
});

export const MAX_QUANTITY = 1_000_000;
const METERS = /^\d+(\.\d{1,2})?$/;
const PIECES = /^\d+$/;
/** Pieces are whole numbers; meters may have 2 decimals. */
const inPieces = (u: Unit) => u === UNIT.pieces;

const isBlank = (b: BundleInput) => !b.quantity.trim() && !b.bundleNumber.trim() && !b.width;

/**
 * Checks the form the same way the backend does, so mistakes show next to the field.
 * Only `items` (the fabrics this product takes, lining included) are read. Messages are English keys; the screen translates them.
 */
export const validateReceive = (
  v: ReceiveFormValues,
  items: Fabric[] = ITEMS,
): { errors: ReceiveFormErrors; data?: undefined } | { errors?: undefined; data: { productCode: string; bundles: ReceiveBundle[] } } => {
  const errors: ReceiveFormErrors = {};
  const bundleErrors: Partial<Record<Fabric, BundleErrors>> = {};
  const out: ReceiveBundle[] = [];

  if (!v.productCode) errors.productCode = 'Choose a product';

  for (const item of FABRICS.filter((i) => items.includes(i))) {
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
    else
      out.push({
        item,
        unit: b.unit,
        quantity: Number(quantity),
        ...(bundleNumber ? { bundleNumber } : {}),
        ...(b.width && !inPieces(b.unit) && hasCategory(item) ? { fabricWidth: b.width } : {}),
      });
  }

  if (Object.keys(bundleErrors).length) errors.bundles = bundleErrors;
  else if (out.length === 0) errors.form = 'Enter the quantity for at least one bundle';

  if (errors.productCode || errors.bundles || errors.form) return { errors };
  return { data: { productCode: v.productCode, bundles: out } };
};

/** Field ids in the receive drawer, in screen order, for focusing the first mistake. */
export const receiveFieldOrder = (errors: ReceiveFormErrors, items: Fabric[] = ITEMS): string | null => {
  if (errors.productCode) return 'receive-product';
  for (const item of FABRICS) {
    const e = errors.bundles?.[item];
    if (!e) continue;
    for (const key of ['quantity', 'bundleNumber'] as const) if (e[key]) return `receive-${fabricKey(item)}-${key}`;
  }
  const first = FABRICS.find((i) => items.includes(i));
  return errors.form && first ? `receive-${fabricKey(first)}-quantity` : null;
};

/* ---------------- send to Cutting ---------------- */

/** An English message key with its placeholders, translated by the screen. */
export interface Msg {
  key: string;
  vars?: Record<string, string | number>;
}

export interface SendErrors {
  form?: Msg;
  items?: Partial<Record<Fabric, Msg>>;
}

/**
 * Checks "Send to Cutting": a number in the bundle's unit (whole pieces, or meters with up to 2 decimals),
 * not more than is available. Empty lines are skipped; at least one is needed.
 */
export const validateSendToCutting = (
  values: Partial<Record<Fabric, string>>,
  bundles: Partial<Record<Fabric, { unit: Unit; available: number }>>,
): { errors: SendErrors; data?: undefined } | { errors?: undefined; data: { item: Fabric; quantity: number }[] } => {
  const items: Partial<Record<Fabric, Msg>> = {};
  const out: { item: Fabric; quantity: number }[] = [];
  for (const item of FABRICS) {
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

/* ---------------- Cutting receives raw material ---------------- */

/**
 * Checks "Receive material" in Cutting: a number in the bundle's unit, not more than was sent and not received yet.
 * Empty lines are skipped; at least one is needed.
 */
export const validateCuttingReceive = (
  values: Partial<Record<Fabric, string>>,
  balances: Partial<Record<Fabric, Pick<CuttingFabricBalance, 'unit' | 'notYetReceived'>>>,
): { errors: SendErrors; data?: undefined } | { errors?: undefined; data: { item: Fabric; quantity: number; unit: Unit }[] } => {
  const items: Partial<Record<Fabric, Msg>> = {};
  const out: { item: Fabric; quantity: number; unit: Unit }[] = [];
  for (const item of FABRICS) {
    const raw = (values[item] ?? '').trim();
    const b = balances[item];
    if (!raw || !b) continue;
    const ok = inPieces(b.unit) ? PIECES.test(raw) : METERS.test(raw);
    const n = Number(raw);
    if (!ok || n <= 0)
      items[item] = { key: inPieces(b.unit) ? 'Enter whole pieces, more than 0' : 'Enter meters as a number more than 0 (up to 2 decimals)' };
    else if (n > b.notYetReceived + 1e-9) items[item] = { key: 'Only {n} not received yet', vars: { n: b.notYetReceived } };
    else out.push({ item, quantity: n, unit: b.unit });
  }
  if (Object.keys(items).length) return { errors: { items } };
  if (out.length === 0) return { errors: { form: { key: 'Enter how much arrived for at least one fabric' } } };
  return { data: out };
};
