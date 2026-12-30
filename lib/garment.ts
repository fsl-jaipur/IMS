import { msg, type Msg } from './cutting';

/**
 * Garment categories (Anarkali, Palazzo, …) with the average meters one piece takes: per fabric width for a Top,
 * one fixed value for a Bottom, whose fabric always has the same width.
 * Cutting shows from them how many pieces the fabric used stands for, and how many more the rest can make.
 * The backend does the sums for the estimate. Only the Record cutting form divides by the average itself, because it
 * asks about the meters Cutting has (`cuttingPlan`) or that are being typed (`piecesFrom`).
 */
export type FabricWidth = 'LARGE' | 'SMALL';
export const WIDTHS: FabricWidth[] = ['LARGE', 'SMALL'];
export const WIDTH_LABEL: Record<FabricWidth, string> = { LARGE: 'Large width', SMALL: 'Small width' };
export const readWidth = (v: unknown): FabricWidth | null => (v === 'LARGE' || v === 'SMALL' ? v : null);

/** Only Top and Bottom have categories; Dupatta and lining fabric get no estimate. */
export type CategoryItem = 'Top' | 'Bottom';
export const CATEGORY_ITEMS: CategoryItem[] = ['Top', 'Bottom'];
export const hasCategory = (item: string): item is CategoryItem => (CATEGORY_ITEMS as string[]).includes(item);
/** Large or small width is only for Top fabric in meters. The backend refuses it on any other. */
export const hasWidth = (item: string): item is 'Top' => item === 'Top';

/** On a product: its category, null until someone chooses one. */
export interface ProductCategory {
  code: string;
  name: string;
}
/** A row of GET /garment-categories. */
export interface GarmentCategory extends ProductCategory {
  categoryId: number;
  item: CategoryItem;
  sortOrder: number;
  isActive: boolean;
  /** Average meters per piece; null = not set. Top: per width. */
  large: number | null;
  small: number | null;
  /** Bottom: one value. */
  fixed: number | null;
  /** Products that use it; null when the backend does not say. */
  productCount: number | null;
}

type Obj = Record<string, unknown>;
const isObj = (v: unknown): v is Obj => typeof v === 'object' && v !== null && !Array.isArray(v);
const numberOrNull = (v: unknown): number | null => (v === null || v === undefined || v === '' || !Number.isFinite(Number(v)) ? null : Number(v));

/** null when the answer has another shape: better a message than a list with values missing. */
export const readCategories = (raw: unknown): GarmentCategory[] | null => {
  const rows = Array.isArray(raw) ? raw : isObj(raw) ? (raw.categories ?? raw.garmentCategories) : null;
  if (!Array.isArray(rows)) return null;
  const out: GarmentCategory[] = [];
  for (const r of rows as unknown[]) {
    if (!isObj(r) || typeof r.code !== 'string' || typeof r.name !== 'string' || typeof r.item !== 'string' || !hasCategory(r.item)) return null;
    const categoryId = numberOrNull(r.categoryId);
    const complete = hasWidth(r.item) ? 'largeWidthMeters' in r && 'smallWidthMeters' in r : 'metersPerPiece' in r;
    if (categoryId === null || !complete) return null;
    out.push({
      categoryId,
      item: r.item,
      code: r.code,
      name: r.name,
      sortOrder: numberOrNull(r.sortOrder) ?? 0,
      isActive: r.isActive === undefined ? true : Boolean(r.isActive),
      large: hasWidth(r.item) ? numberOrNull(r.largeWidthMeters) : null,
      small: hasWidth(r.item) ? numberOrNull(r.smallWidthMeters) : null,
      fixed: hasWidth(r.item) ? null : numberOrNull(r.metersPerPiece),
      productCount: numberOrNull(r.productCount),
    });
  }
  return out.sort((a, b) => CATEGORY_ITEMS.indexOf(a.item) - CATEGORY_ITEMS.indexOf(b.item) || a.sortOrder - b.sortOrder || a.name.localeCompare(b.name));
};

export const readProductCategory = (raw: unknown): ProductCategory | null =>
  isObj(raw) && typeof raw.code === 'string' ? { code: raw.code, name: typeof raw.name === 'string' ? raw.name : raw.code } : null;

/** What a product form offers for an item: the active ones, and the one it already has. */
export const categoryOptions = (all: GarmentCategory[], item: CategoryItem, chosen: string): ProductCategory[] =>
  all.filter((c) => c.item === item && (c.isActive || c.code === chosen));

/* ---------------- add or change a category (Admin) ---------------- */

export interface CategoryForm {
  item: CategoryItem | '';
  name: string;
  /** Top. */
  large: string;
  small: string;
  /** Bottom. */
  fixed: string;
  isActive: boolean;
}
export type CategoryErrors = Partial<Record<'item' | 'name' | 'large' | 'small' | 'fixed', Msg>>;

/** The backend refuses more than 3 decimals and averages over 50 m. */
const MAX_AVERAGE = 50;
const AVERAGE = /^\d+(\.\d{1,3})?$/;
const checkAverage = (raw: string): { value: number | null; error?: Msg } => {
  const v = raw.trim();
  if (!v) return { value: null };
  if (!AVERAGE.test(v) || Number(v) <= 0) return { value: null, error: msg('Enter meters as a number more than 0 (up to 3 decimals)') };
  return Number(v) > MAX_AVERAGE ? { value: null, error: msg('One piece cannot take more than {n} m', { n: MAX_AVERAGE }) } : { value: Number(v) };
};

export interface CategoryBody {
  item: CategoryItem;
  name: string;
  isActive: boolean;
  /** Only the kind that fits the item: the backend refuses the other. null = no value. */
  averages: { largeWidthMeters: number | null; smallWidthMeters: number | null } | { metersPerPiece: number | null };
}

/** `others` = the other categories, to catch the same name on the same item. */
export const validateCategory = (v: CategoryForm, others: GarmentCategory[]): { errors: CategoryErrors; body?: undefined } | { errors?: undefined; body: CategoryBody } => {
  const errors: CategoryErrors = {};
  const name = v.name.trim().replace(/\s+/g, ' ');
  if (!v.item) errors.item = msg('Choose Top or Bottom');
  if (name.length < 2) errors.name = msg('Enter the name (at least 2 letters)');
  else if (name.length > 100) errors.name = msg('Keep the name under 100 characters');
  else if (others.some((c) => c.item === v.item && c.name.toLowerCase() === name.toLowerCase())) errors.name = msg('This category already exists');
  // What was typed for the other item is not sent, so it is not checked either.
  const large = checkAverage(v.item === 'Top' ? v.large : '');
  const small = checkAverage(v.item === 'Top' ? v.small : '');
  const fixed = checkAverage(v.item === 'Bottom' ? v.fixed : '');
  if (large.error) errors.large = large.error;
  if (small.error) errors.small = small.error;
  if (fixed.error) errors.fixed = fixed.error;
  if (Object.keys(errors).length) return { errors };
  const averages = hasWidth(v.item) ? { largeWidthMeters: large.value, smallWidthMeters: small.value } : { metersPerPiece: fixed.value };
  return { body: { item: v.item as CategoryItem, name, isActive: v.isActive, averages } };
};

/* ---------------- the estimate in Cutting ---------------- */

export interface FabricEstimate {
  item: CategoryItem;
  /** OK, or why there is no estimate. */
  status: string;
  /** The backend's own words, for a status this app does not know. */
  message: string | null;
  width: FabricWidth | null;
  category: ProductCategory | null;
  receivedMeters: number | null;
  /** Of that, what reached Cutting. */
  atCuttingMeters: number | null;
  usedMeters: number | null;
  leftMeters: number | null;
  /** Leftover put in stock: not part of `leftMeters` any more. */
  stockMeters: number | null;
  average: number | null;
  piecesUsed: number | null;
  piecesLeft: number | null;
  /** Too little for one more piece. */
  spareMeters: number | null;
  /** Complete pieces really cut. */
  actualPieces: number | null;
}

/** Fabric counted in pieces, or none received: Cutting then looks as it did before. */
const HIDDEN = ['NOT_APPLICABLE', 'NO_FABRIC'];

/** The estimates to show. An older backend sends none. */
export const readEstimates = (raw: unknown): FabricEstimate[] =>
  (Array.isArray(raw) ? (raw as unknown[]) : []).flatMap((e): FabricEstimate[] => {
    if (!isObj(e) || typeof e.item !== 'string' || !hasCategory(e.item) || typeof e.status !== 'string' || HIDDEN.includes(e.status)) return [];
    return [
      {
        item: e.item,
        status: e.status,
        message: typeof e.message === 'string' ? e.message : null,
        width: hasWidth(e.item) ? readWidth(e.fabricWidth) : null,
        category: readProductCategory(e.category),
        receivedMeters: numberOrNull(e.totalReceivedMeters),
        atCuttingMeters: numberOrNull(e.receivedByCuttingMeters),
        usedMeters: numberOrNull(e.consumedMeters),
        leftMeters: numberOrNull(e.remainingMeters),
        stockMeters: numberOrNull(e.inStockMeters),
        average: numberOrNull(e.averageConsumptionPerPiece),
        piecesUsed: numberOrNull(e.estimatedConsumedPieces),
        piecesLeft: numberOrNull(e.estimatedRemainingPieces),
        spareMeters: numberOrNull(e.remainingFabricAfterEstimatedProduction),
        actualPieces: numberOrNull(e.actualCompletePieces),
      },
    ];
  });

/** Why there is no estimate, and who can fix it. null when there is one. */
export const estimateProblem = (e: FabricEstimate): Msg | null => {
  if (e.status === 'OK' && e.piecesUsed !== null && e.piecesLeft !== null) return null;
  if (e.status === 'CATEGORY_NOT_SET') return msg('No category is chosen for the {item}. Choose it on the Products page.', { item: e.item });
  if (e.status === 'WIDTH_NOT_SET') return msg('The fabric width is not set. The Raw material department sets it with Receive.');
  if (e.status === 'RATE_NOT_SET') {
    const category = e.category?.name ?? e.item;
    return hasWidth(e.item)
      ? msg('No average is set for {category} in this width. An Admin sets it under Garment categories.', { category })
      : msg('No average is set for {category}. An Admin sets it under Garment categories.', { category });
  }
  if (e.status === 'OVER_CONSUMED') return msg('More fabric is recorded as used than was received. Check the fabric used.');
  return msg(e.message ?? 'No estimate can be made for this fabric.');
};

/** Whole pieces that `meters` make. The small extra keeps 7.2 / 2.4 at 3 (it is 2.9999… in JavaScript). */
export const piecesFrom = (meters: number, average: number): number => Math.floor(meters / average + 1e-9);

export interface CuttingPlan {
  average: number;
  /** From all the fabric Cutting received. */
  pieces: number;
  usedMeters: number;
  /** Still with Cutting. */
  leftMeters: number;
  piecesLeft: number;
}

/** About how many pieces the fabric Cutting received makes. null when there is no estimate (`estimateProblem` says why). */
export const cuttingPlan = (e: FabricEstimate, receivedAtCutting: number): CuttingPlan | null => {
  if (estimateProblem(e) || !e.average) return null;
  const usedMeters = e.usedMeters ?? 0;
  // Never more than the backend counts as left: leftover that went to stock is not with Cutting any more.
  const leftMeters = Math.max(0, Math.min(receivedAtCutting - usedMeters, e.leftMeters ?? Infinity));
  return {
    average: e.average,
    pieces: piecesFrom(receivedAtCutting, e.average),
    usedMeters,
    leftMeters: Math.round(leftMeters * 100) / 100,
    piecesLeft: piecesFrom(leftMeters, e.average),
  };
};
