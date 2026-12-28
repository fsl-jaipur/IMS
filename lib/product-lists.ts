import { msg, type Msg } from './cutting';

/**
 * Each department's own product list (GET /cutting | /stitching | /job-work | /finishing /products):
 * only products that have reached the department, newest first, with that department's totals.
 */
export interface ListedProduct {
  productCode: string;
  imageUrl: string | null;
  /** When the product was added. */
  receivedAt: string;
}
export interface CuttingListed extends ListedProduct {
  /** Fabric was sent to Cutting and is not received yet. */
  fabricNotYetReceived: boolean;
  /** Full sets: 1 Top + 1 Bottom of the same size + 1 Dupatta. */
  complete: number;
  readyToSend: number;
  sentToStitching: number;
  /** Pieces. */
  rejected: number;
  /** Pieces other departments sent back: on the way, and waiting here. Missing from an older backend. */
  returnedNotYetReceived?: number;
  returnedWaiting?: number;
}
/** Stitching and Job Work, in pieces. */
export interface PiecesListed extends ListedProduct {
  notYetReceived: number;
  received: number;
  notYetDone: number;
  processed: number;
  rejected: number;
  transferred: number;
  doneNotSent: number;
}
export interface FinishingListed extends ListedProduct {
  notYetReceived: number;
  received: number;
  notYetDone: number;
  packedReady: number;
  rejected: number;
  setsFormed: number;
  bundlesReady: number;
  bundlesCanPackNow: number;
}
export interface DepartmentLists {
  cutting: CuttingListed;
  stitching: PiecesListed;
  'job-work': PiecesListed;
  finishing: FinishingListed;
}
export type ListPath = keyof DepartmentLists;

const PIECES = ['notYetReceived', 'received', 'notYetDone', 'processed', 'rejected', 'transferred', 'doneNotSent'];
const NUMBERS: Record<ListPath, string[]> = {
  cutting: ['complete', 'readyToSend', 'sentToStitching', 'rejected'],
  stitching: PIECES,
  'job-work': PIECES,
  finishing: ['notYetReceived', 'received', 'notYetDone', 'packedReady', 'rejected', 'setsFormed', 'bundlesReady', 'bundlesCanPackNow'],
};

const isNumber = (v: unknown): boolean => v !== null && v !== undefined && v !== '' && Number.isFinite(Number(v));

/** One page of a department's list. null when it is not what this app knows: better a message than wrong zeros. */
export const readProductPage = <P extends ListPath>(path: P, raw: unknown): { total: number; products: DepartmentLists[P][] } | null => {
  const page = raw as { total?: unknown; products?: unknown } | null;
  if (!page || !isNumber(page.total) || !Array.isArray(page.products)) return null;
  const products: DepartmentLists[P][] = [];
  for (const r of page.products as Record<string, unknown>[]) {
    if (typeof r?.productCode !== 'string' || typeof r.receivedAt !== 'string') return null;
    if (!NUMBERS[path].every((k) => isNumber(r[k]))) return null;
    if (path === 'cutting' && typeof r.fabricNotYetReceived !== 'boolean') return null;
    products.push({
      ...r,
      imageUrl: typeof r.imageUrl === 'string' ? r.imageUrl : null,
      ...Object.fromEntries(NUMBERS[path].map((k) => [k, Number(r[k])])),
    } as unknown as DepartmentLists[P]);
  }
  return { total: Number(page.total), products };
};

/** The line under a Product ID: what this department has to do next, else how far it is. */
export const cuttingNote = (p: CuttingListed): Msg => {
  if (p.fabricNotYetReceived) return msg('Material to receive');
  if (Number(p.returnedNotYetReceived) > 0) return msg('{n} pcs to receive', { n: Number(p.returnedNotYetReceived) });
  if (p.readyToSend > 0) return msg('{n} sets ready to send', { n: p.readyToSend });
  if (Number(p.returnedWaiting) > 0) return msg('{n} pcs came back', { n: Number(p.returnedWaiting) });
  return p.complete > 0 ? msg('{n} sets sent', { n: p.sentToStitching }) : msg('No full set yet');
};
export const piecesNote = (p: PiecesListed): Msg => {
  if (p.notYetReceived > 0) return msg('{n} pcs to receive', { n: p.notYetReceived });
  if (p.doneNotSent > 0) return msg('{n} pcs ready to send', { n: p.doneNotSent });
  if (p.notYetDone > 0) return msg('{n} pcs not done yet', { n: p.notYetDone });
  return msg('{n} pcs sent on', { n: p.transferred });
};
export const finishingNote = (p: FinishingListed): Msg => {
  if (p.notYetReceived > 0) return msg('{n} pcs to receive', { n: p.notYetReceived });
  if (p.notYetDone > 0) return msg('{n} pcs not done yet', { n: p.notYetDone });
  return msg('{n} pcs packed', { n: p.packedReady });
};
