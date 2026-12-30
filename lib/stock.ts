import { FABRICS } from './constants';
import { msg, type Msg } from './cutting';
import { hasWidth, readWidth, type FabricWidth } from './garment';
import type { Fabric, Unit } from './types';

/**
 * Stock of fabric (Admin and Account manager). Leftover fabric goes in from the raw material store, or when cutting
 * of a fabric is finished; purchased fabric goes in on its own, without a product. From there it can be given to a
 * product, which gets it as a normal delivery.
 * The backend keeps the balances and refuses what breaks them; the checks here only show a mistake sooner.
 */
export type LeftoverSource = 'RAW_MATERIAL' | 'CUTTING';
/** DIRECT: purchased, not left over from a product. */
export type StockSource = LeftoverSource | 'DIRECT';
export const STOCK_SOURCES: StockSource[] = ['RAW_MATERIAL', 'CUTTING', 'DIRECT'];
export const SOURCE_LABEL: Record<StockSource, string> = { RAW_MATERIAL: 'Raw material store', CUTTING: 'After cutting', DIRECT: 'Purchased' };

/** One time fabric was put in stock. */
export interface StockEntry {
  stockEntryId: number;
  /** null for purchased fabric. */
  productCode: string | null;
  productName: string | null;
  item: Fabric;
  source: StockSource;
  unit: Unit;
  quantity: number;
  /** Given to other products. */
  given: number;
  available: number;
  /** Top only. */
  width: FabricWidth | null;
  note: string | null;
  /** The day it counts from (YYYY-MM-DD). Missing from an older backend: the day it was added. */
  date: string;
  addedBy: string | null;
}

export interface StockTotal {
  item: Fabric;
  unit: Unit;
  available: number;
}

/** A page of GET /stock. */
export interface StockPage {
  total: number;
  /** Of every entry that matches the filters, not only of this page. */
  totals: StockTotal[];
  entries: StockEntry[];
}

export interface StockFilters {
  search: string;
  item: Fabric | '';
  source: StockSource | '';
  /** Also entries that were given away completely. */
  withUsed: boolean;
}

/** What can still go to stock from one fabric of a product. */
export interface StockFabric {
  item: Fabric;
  /** null: nothing of it was received yet. */
  unit: Unit | null;
  width: FabricWidth | null;
  inStore: number;
  cutting: {
    finished: boolean;
    received: number;
    /** Sent to Cutting, not received there. Must be 0 before cutting can be finished. */
    onTheWay: number;
    used: number | null;
    /** Meters: all of it goes to stock. null for pieces: someone has to count them. */
    leftover: number | null;
    movedToStock: number;
    canFinish: boolean;
  };
}

/** Stock given to a product. */
export interface StockGift {
  id: string;
  item: Fabric;
  /** The other product: who got it, or who it came from. null: it was purchased. */
  product: string | null;
  /** null when the backend does not say (an older one, which cannot cancel). */
  canCancel: boolean | null;
  quantity: number;
  unit: Unit;
  note: string | null;
  at: string;
  by: string | null;
}

/** GET /stock/:productCode */
export interface ProductStock {
  productCode: string;
  productName: string | null;
  /** Fabrics that have stock now. */
  materials: (StockTotal & { width: FabricWidth | null })[];
  fabrics: StockFabric[];
  given: StockGift[];
  /** Stock this product got. */
  received: StockGift[];
}

/** GET /stock/entries/:stockEntryId */
export interface StockEntryDetail {
  entry: StockEntry;
  given: StockGift[];
}

/* ---------------- reading the backend's answers ---------------- */

type Obj = Record<string, unknown>;
const isObj = (v: unknown): v is Obj => typeof v === 'object' && v !== null && !Array.isArray(v);
const isFabric = (v: unknown): v is Fabric => typeof v === 'string' && (FABRICS as string[]).includes(v);
const isUnit = (v: unknown): v is Unit => v === 'METERS' || v === 'PIECES';
const isSource = (v: unknown): v is StockSource => (STOCK_SOURCES as unknown[]).includes(v);
const num = (v: unknown): number => Number(v) || 0;
const text = (v: unknown): string | null => (typeof v === 'string' && v !== '' ? v : null);
const byFabric = (a: { item: Fabric }, b: { item: Fabric }) => FABRICS.indexOf(a.item) - FABRICS.indexOf(b.item);

/** Every row read, or null when one has another shape: better a message than numbers that are not true. */
const readAll = <T>(rows: unknown, read: (row: Obj) => T | null): T[] | null => {
  if (!Array.isArray(rows)) return null;
  const out: T[] = [];
  for (const r of rows as unknown[]) {
    const x = isObj(r) ? read(r) : null;
    if (x === null) return null;
    out.push(x);
  }
  return out;
};

const readEntry = (r: Obj): StockEntry | null =>
  !isFabric(r.materialType) || !isSource(r.source) || (typeof r.productCode !== 'string' && r.source !== 'DIRECT') || !isUnit(r.unit) || !num(r.stockEntryId) || r.availableQuantity == null
    ? null
    : {
        stockEntryId: num(r.stockEntryId),
        productCode: text(r.productCode),
        productName: text(r.productName),
        item: r.materialType,
        source: r.source,
        unit: r.unit,
        quantity: num(r.quantity),
        given: num(r.allocatedQuantity),
        available: num(r.availableQuantity),
        width: readWidth(r.fabricWidth),
        note: text(r.note),
        date: String(r.entryDate ?? r.addedAt ?? '').slice(0, 10),
        addedBy: text(r.addedBy),
      };

const readTotal = (r: Obj): StockTotal | null =>
  isFabric(r.materialType) && isUnit(r.unit) ? { item: r.materialType, unit: r.unit, available: num(r.availableQuantity) } : null;

export const readStockPage = (raw: unknown): StockPage | null => {
  if (!isObj(raw)) return null;
  const entries = readAll(raw.entries, readEntry);
  const totals = readAll(raw.totals, readTotal);
  return entries && totals ? { total: num(raw.total), totals: totals.sort(byFabric), entries } : null;
};

const readFabric = (r: Obj): StockFabric | null => {
  if (!isFabric(r.materialType) || !isObj(r.cutting)) return null;
  const c = r.cutting;
  return {
    item: r.materialType,
    unit: isUnit(r.unit) ? r.unit : null,
    width: readWidth(r.fabricWidth),
    inStore: num(r.availableInStore),
    cutting: {
      finished: Boolean(c.finished),
      received: num(c.receivedByCutting),
      onTheWay: num(c.notYetReceivedByCutting),
      used: c.usedMeters == null ? null : num(c.usedMeters),
      leftover: c.leftover == null ? null : num(c.leftover),
      movedToStock: num(c.movedToStock),
      canFinish: Boolean(c.canFinish),
    },
  };
};

const readGift = (product: 'targetProductCode' | 'sourceProductCode') => (r: Obj): StockGift | null =>
  (typeof r[product] === 'string' || product === 'sourceProductCode') && isFabric(r.materialType) && isUnit(r.unit)
    ? {
        id: String(r.allocationId),
        item: r.materialType,
        product: text(r[product]),
        canCancel: typeof r.canCancel === 'boolean' ? r.canCancel : null,
        quantity: num(r.quantity),
        unit: r.unit,
        note: text(r.note),
        at: String(r.allocatedAt ?? ''),
        by: text(r.allocatedBy),
      }
    : null;

const readGifts = (rows: unknown, product: 'targetProductCode' | 'sourceProductCode'): StockGift[] | null =>
  readAll(rows ?? [], readGift(product))?.sort((a, b) => b.at.localeCompare(a.at)) ?? null;

/** The entry may come on its own or inside `stockEntry`; its gifts are next to it or in it. */
export const readStockEntry = (raw: unknown): StockEntryDetail | null => {
  if (!isObj(raw)) return null;
  const row = isObj(raw.stockEntry) ? raw.stockEntry : raw;
  const entry = readEntry(row);
  const given = readGifts(raw.allocations ?? row.allocations, 'targetProductCode');
  return entry && given ? { entry, given } : null;
};

export const readProductStock = (raw: unknown): ProductStock | null => {
  if (!isObj(raw) || typeof raw.productCode !== 'string') return null;
  const materials = readAll(raw.materials, (r) => {
    const total = readTotal(r);
    return total && { ...total, width: readWidth(r.fabricWidth) };
  });
  const fabrics = readAll(raw.sources, readFabric);
  const given = readGifts(raw.allocations, 'targetProductCode');
  const received = readGifts(raw.receivedFromStock, 'sourceProductCode');
  if (!materials || !fabrics || !given || !received) return null;
  return {
    productCode: raw.productCode,
    productName: text(raw.productName),
    materials: materials.filter((m) => m.available > 0).sort(byFabric),
    fabrics: fabrics.sort(byFabric),
    given,
    received,
  };
};

/* ---------------- rules ---------------- */

/** How purchased fabric is called: the backend writes the same on the delivery ("STOCK NEW-12"). */
export const stockCode = (e: Pick<StockEntry, 'productCode' | 'stockEntryId'>): string => e.productCode ?? `NEW-${e.stockEntryId}`;

/** An entry goes back only while none of it was given away. */
export const canCancelStock = (e: Pick<StockEntry, 'given'>): boolean => e.given === 0;

export type CuttingLeftover =
  /** Cutting has none of this fabric: nothing to show. */
  | 'NONE'
  | 'FINISHED'
  /** Some of it is still on the way to Cutting. */
  | 'WAITING'
  | 'USED_UP'
  | 'READY';

export const cuttingLeftover = ({ cutting: c }: StockFabric): CuttingLeftover => {
  if (c.finished) return 'FINISHED';
  if (c.onTheWay > 0) return 'WAITING';
  if (c.received <= 0) return 'NONE';
  return c.canFinish ? 'READY' : 'USED_UP';
};

const METERS = /^\d+(\.\d{1,2})?$/;
const PIECES = /^\d+$/;

const checkQuantity = (raw: string, unit: Unit): { value: number; error?: undefined } | { error: Msg; value?: undefined } => {
  const v = raw.trim();
  const ok = unit === 'PIECES' ? PIECES.test(v) : METERS.test(v);
  return ok && Number(v) > 0
    ? { value: Number(v) }
    : { error: msg(unit === 'PIECES' ? 'Enter whole pieces, more than 0' : 'Enter meters as a number more than 0 (up to 2 decimals)') };
};

/** A quantity in the fabric's own unit: whole pieces, or meters with up to 2 decimals, not more than there is. */
export const checkStockQuantity = (raw: string, unit: Unit, available: number): ReturnType<typeof checkQuantity> => {
  const q = checkQuantity(raw, unit);
  return q.value !== undefined && q.value > available + 1e-9 ? { error: msg('Only {n} available', { n: available }) } : q;
};

/* ---------------- purchased fabric ---------------- */

export interface PurchaseForm {
  item: Fabric | '';
  unit: Unit;
  quantity: string;
  /** YYYY-MM-DD */
  date: string;
  /** Top in meters; '' = not chosen. */
  width: FabricWidth | '';
  note: string;
}
export type PurchaseErrors = Partial<Record<'item' | 'quantity' | 'date', Msg>>;

/** Body of POST /stock/entries */
export interface PurchaseBody {
  materialType: Fabric;
  unit: Unit;
  quantity: number;
  entryDate: string;
  fabricWidth?: FabricWidth;
  note?: string;
}

const MAX_QUANTITY = 1_000_000;
export const takesWidth = (v: Pick<PurchaseForm, 'item' | 'unit'>): boolean => hasWidth(v.item) && v.unit === 'METERS';

/** `today` as YYYY-MM-DD: a purchase cannot be in the future. */
export const validatePurchase = (v: PurchaseForm, today: string): { errors: PurchaseErrors; body?: undefined } | { errors?: undefined; body: PurchaseBody } => {
  const errors: PurchaseErrors = {};
  const q = checkQuantity(v.quantity, v.unit);
  if (!v.item) errors.item = msg('Choose the fabric');
  if (q.error) errors.quantity = q.error;
  else if (q.value > MAX_QUANTITY) errors.quantity = msg('That is too much for one entry');
  if (!v.date) errors.date = msg('Choose the date');
  else if (v.date > today) errors.date = msg('The date cannot be in the future');
  if (Object.keys(errors).length || !v.item || q.value === undefined) return { errors };
  const note = v.note.trim();
  return {
    body: {
      materialType: v.item,
      unit: v.unit,
      quantity: q.value,
      entryDate: v.date,
      // Chosen for a Top in meters and then changed: the backend refuses it on anything else.
      ...(takesWidth(v) && v.width ? { fabricWidth: v.width } : {}),
      ...(note ? { note } : {}),
    },
  };
};
