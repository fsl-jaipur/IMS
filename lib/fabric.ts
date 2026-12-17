import { ITEMS, LOW_FABRIC_METERS } from './constants';
import type { Item, OverviewBundle, ProductProgress, ReceiveBundle } from './types';

/* ---------------- fabric per product ---------------- */

export type FabricStatus = 'Not received' | 'Partly received' | 'Fully received';
export const FABRIC_STATUSES: FabricStatus[] = ['Not received', 'Partly received', 'Fully received'];

export interface FabricRow {
  productCode: string;
  imageUrl: string | null;
  receivedAt: string;
  bundles: Partial<Record<Item, OverviewBundle>>;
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
    const count = ITEMS.filter((i) => byItem[i]).length;
    const dates = mine.map((b) => b.receivedAt).filter(Boolean).sort();
    return {
      productCode: p.productCode,
      imageUrl: p.imageUrl,
      receivedAt: p.receivedAt,
      bundles: byItem,
      status: count === 0 ? 'Not received' : count < ITEMS.length ? 'Partly received' : 'Fully received',
      low: mine.some(isLow),
      receivedMeters: sum(mine, 'receivedMeters'),
      rejectedMeters: sum(mine, 'rejectedMeters'),
      usedMeters: sum(mine, 'usedMeters'),
      remainingMeters: sum(mine, 'remainingMeters'),
      lastDelivery: dates.at(-1) ?? null,
    };
  });

/* ---------------- receive form ---------------- */

export interface BundleInput {
  meters: string;
  bundleNumber: string;
}

export interface ReceiveFormValues {
  productCode: string;
  bundles: Record<Item, BundleInput>;
}

export type BundleErrors = Partial<Record<keyof BundleInput, string>>;

export interface ReceiveFormErrors {
  productCode?: string;
  /** Shown above the bundles when nothing was entered. */
  form?: string;
  bundles?: Partial<Record<Item, BundleErrors>>;
}

const emptyBundle = (): BundleInput => ({ meters: '', bundleNumber: '' });

export const emptyReceiveForm = (productCode = ''): ReceiveFormValues => ({
  productCode,
  bundles: { Top: emptyBundle(), Bottom: emptyBundle(), Dupatta: emptyBundle() },
});

export const MAX_METERS = 1_000_000;
const METERS = /^\d+(\.\d{1,2})?$/;

const isBlank = (b: BundleInput) => !b.meters.trim() && !b.bundleNumber.trim();

/**
 * Checks the form the same way the backend does, so mistakes show next to the field.
 * Messages are English keys; the screen translates them.
 */
export const validateReceive = (
  v: ReceiveFormValues,
): { errors: ReceiveFormErrors; data?: undefined } | { errors?: undefined; data: { productCode: string; bundles: ReceiveBundle[] } } => {
  const errors: ReceiveFormErrors = {};
  const bundleErrors: Partial<Record<Item, BundleErrors>> = {};
  const out: ReceiveBundle[] = [];

  if (!v.productCode) errors.productCode = 'Choose a product';

  for (const item of ITEMS) {
    const b = v.bundles[item];
    if (isBlank(b)) continue;
    const e: BundleErrors = {};
    const meters = b.meters.trim();
    const bundleNumber = b.bundleNumber.trim();

    if (!meters) e.meters = 'Enter the meters received';
    else if (!METERS.test(meters) || Number(meters) <= 0) e.meters = 'Enter meters as a number more than 0 (up to 2 decimals)';
    else if (Number(meters) > MAX_METERS) e.meters = 'That is too many meters for one bundle';
    if (bundleNumber.length > 50) e.bundleNumber = 'Keep the bundle number under 50 characters';

    if (Object.keys(e).length) bundleErrors[item] = e;
    else
      out.push({ item, meters: Number(meters), ...(bundleNumber ? { bundleNumber } : {}) });
  }

  if (Object.keys(bundleErrors).length) errors.bundles = bundleErrors;
  else if (out.length === 0) errors.form = 'Enter the meters for at least one bundle';

  if (errors.productCode || errors.bundles || errors.form) return { errors };
  return { data: { productCode: v.productCode, bundles: out } };
};

/** Field ids in the receive drawer, in screen order, for focusing the first mistake. */
export const receiveFieldOrder = (errors: ReceiveFormErrors): string | null => {
  if (errors.productCode) return 'receive-product';
  for (const item of ITEMS) {
    const e = errors.bundles?.[item];
    if (!e) continue;
    for (const key of ['meters', 'bundleNumber'] as const) if (e[key]) return `receive-${item}-${key}`;
  }
  return errors.form ? 'receive-Top-meters' : null;
};
