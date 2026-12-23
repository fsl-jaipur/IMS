import { WHOLE, msg, type Msg } from './cutting';
import type { Size } from './types';

/**
 * Finishing forms sets from finished pieces, and packs bundles from sets.
 * A set = 1 Top + 1 Bottom of one size + 1 Dupatta (the items the product has).
 * A bundle = 1 set of every size the product comes in, ready for sale.
 */

/** A row of `sizes` in GET /finishing/:productCode/sets */
export interface SetSize {
  size: Size;
  finishedTop: number;
  finishedBottom: number;
  setsPossible: number;
  setsFormed: number;
  inBundles: number;
  /** Formed, not in a bundle yet. */
  leftoverSets: number;
}

export interface FinishingSets {
  sizes: SetSize[];
  /** null when the product has no Dupatta. */
  dupatta: { finished: number; available: number } | null;
  bundles: { ready: number; canPackNow: number };
}

const FIELDS = ['finishedTop', 'finishedBottom', 'setsPossible', 'setsFormed', 'inBundles', 'leftoverSets'] as const;
type Obj = Record<string, unknown>;
const isObj = (v: unknown): v is Obj => typeof v === 'object' && v !== null && !Array.isArray(v);
const isCount = (v: unknown): boolean => v != null && v !== '' && Number.isFinite(Number(v));

/** Returns null when the answer does not look as expected, so the screen says so instead of showing zeros. */
export const readFinishingSets = (raw: unknown): FinishingSets | null => {
  if (!isObj(raw) || !Array.isArray(raw.sizes) || !isObj(raw.bundles)) return null;
  const { bundles, dupatta } = raw;
  if (!isCount(bundles.ready) || !isCount(bundles.canPackNow)) return null;
  if (dupatta != null && !(isObj(dupatta) && isCount(dupatta.finished) && isCount(dupatta.available))) return null;
  const rows = raw.sizes as unknown[];
  if (!rows.every((r) => isObj(r) && typeof r.size === 'string' && FIELDS.every((f) => isCount(r[f])))) return null;
  return {
    sizes: (rows as Obj[]).map((r) => ({ size: r.size as Size, ...(Object.fromEntries(FIELDS.map((f) => [f, Number(r[f])])) as Omit<SetSize, 'size'>) })),
    dupatta: isObj(dupatta) ? { finished: Number(dupatta.finished), available: Number(dupatta.available) } : null,
    bundles: { ready: Number(bundles.ready), canPackNow: Number(bundles.canPackNow) },
  };
};

export type SetValues = Partial<Record<Size, string>>;
export type SetErrors = { sizes?: Partial<Record<Size, Msg>>; form?: Msg };

/** Sets to form per size: never more than possible, and all sizes together not more than the free Dupattas. */
export const validateSets = (
  v: SetValues,
  d: FinishingSets,
): { errors: SetErrors; entries?: undefined } | { errors?: undefined; entries: { size: Size; quantity: number }[] } => {
  const errors: Partial<Record<Size, Msg>> = {};
  const entries: { size: Size; quantity: number }[] = [];
  for (const { size, setsPossible } of d.sizes) {
    const raw = (v[size] ?? '').trim();
    if (!raw) continue;
    if (!WHOLE.test(raw)) errors[size] = msg('Use whole numbers (0 or more)');
    else if (Number(raw) > setsPossible) errors[size] = msg('Only {n} sets can be formed', { n: setsPossible });
    else if (Number(raw) > 0) entries.push({ size, quantity: Number(raw) });
  }
  if (Object.keys(errors).length) return { errors: { sizes: errors } };
  if (entries.length === 0) return { errors: { form: msg('Enter the sets to form') } };
  if (d.dupatta && entries.reduce((t, e) => t + e.quantity, 0) > d.dupatta.available)
    return { errors: { form: msg('Only {n} finished Dupattas are free. Every set needs one.', { n: d.dupatta.available }) } };
  return { entries };
};

/** The backend packs at most this many bundles in one go. */
const MAX_BUNDLES = 1000;

export const validateBundles = (raw: string, canPackNow: number): { error: Msg; count?: undefined } | { error?: undefined; count: number } => {
  const v = raw.trim();
  if (!v) return { error: msg('Enter the bundles to pack') };
  if (!WHOLE.test(v) || Number(v) <= 0) return { error: msg('Use whole numbers, more than 0') };
  const max = Math.min(canPackNow, MAX_BUNDLES);
  return Number(v) > max ? { error: msg('Only {n} bundles can be packed now', { n: max }) } : { count: Number(v) };
};
