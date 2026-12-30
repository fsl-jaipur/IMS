import { MAX, WHOLE, msg, type Msg } from './cutting';
import type { HistoryEntry } from './types';

/**
 * Corrections: every recorded entry has a PUT that takes the NEW value (not the difference); 0 cancels the
 * entry. Entry ids come from the department's own history. The backend refuses a change that would break the
 * numbers, with a message. Item, size, part and date never change: cancel the entry and record a new one.
 */
export type CorrectionKind =
  | 'raw-material'
  | 'send-to-cutting'
  | 'cutting'
  | 'receive'
  | 'assignment'
  | 'outsource'
  | 'complete'
  | 'reject'
  | 'handover';

const enc = encodeURIComponent;

/** The PUT path for one entry. `stagePath` is cutting | stitching | job-work | finishing. */
export const correctionPath = (kind: CorrectionKind, productCode: string, id: number, stagePath = ''): string => {
  const code = enc(productCode);
  switch (kind) {
    case 'raw-material':
      return `/raw-material/${code}/entries/${id}`;
    case 'send-to-cutting':
      return `/raw-material/${code}/send-to-cutting/${id}`;
    case 'cutting':
      return `/cutting/${code}/entries/${id}`;
    case 'outsource':
      return `/job-work/${code}/outsource/${id}`;
    case 'assignment':
      return `/${stagePath}/${code}/assignments/${id}`;
    default:
      return `/${stagePath}/${code}/${kind}/${id}`;
  }
};

/** Which history entries can be corrected from the log, and through which PUT. */
export const historyCorrection = (
  h: Pick<HistoryEntry, 'action'> & Partial<Pick<HistoryEntry, 'worker' | 'companyName' | 'workType' | 'part'>>,
  stagePath: string,
): CorrectionKind | null => {
  const { action } = h;
  if (action === 'TRANSFER') return 'handover';
  if (stagePath === 'cutting') {
    // Cut pieces, fabric used and cutting rejects are all parts of a cutting entry.
    if (action === 'CUT') return 'cutting';
    // Pieces that came back to Cutting have no part, and the backend has no correction for them.
    return action === 'REJECT' && h.part ? 'cutting' : null;
  }
  if (action === 'RECEIVE') return 'receive';
  // A rejection recorded with a worker's (or company's) work belongs to that assignment: refused here.
  if (action === 'REJECT') return h.worker || h.companyName || h.workType ? null : 'reject';
  // Finished in Finishing. (Finished pieces in Stitching / Job Work are recorded on the worker's row.)
  if (action === 'COMPLETE' && stagePath === 'finishing') return 'complete';
  return null;
};

/** What the correction form knows when it is saved. */
export interface CorrectionInput {
  valueKey: 'qty' | 'quantity' | 'meters';
  value: number;
  /** Only when the entry has a reason that can be changed. */
  reason?: string;
  /** Outsource. */
  companyName?: string;
  /** Assignment: the worker it stays with (null = Job Work without a named worker). */
  employeeId?: number | null;
  /** Job Work: the type of work, only when it was changed. */
  jobWorkTypeId?: number;
}

/**
 * The PUT body: every required field, also the unchanged ones, and nothing the backend does not know.
 * An empty reason is left out, which keeps the old one.
 */
export const correctionBody = (c: CorrectionInput): Record<string, unknown> => ({
  [c.valueKey]: c.value,
  ...(c.employeeId !== undefined ? { employeeId: c.employeeId } : {}),
  ...(c.companyName !== undefined ? { companyName: c.companyName.trim() } : {}),
  ...(c.jobWorkTypeId !== undefined ? { jobWorkTypeId: c.jobWorkTypeId } : {}),
  ...(c.reason?.trim() ? { reason: c.reason.trim() } : {}),
});

const METERS = /^\d+(\.\d{1,2})?$/;

/**
 * The new value: whole pieces, or meters with up to 2 decimals. 0 cancels the entry, except with `noZero`:
 * pieces given to a worker or company cannot be set to 0.
 */
export const checkCorrection = (raw: string, decimals: boolean, noZero = false): { value: number; error?: undefined } | { error: Msg; value?: undefined } => {
  const v = raw.trim();
  if (!v) return { error: msg(noZero ? 'Enter the new value' : 'Enter the new value (0 cancels the entry)') };
  if (decimals ? !METERS.test(v) : !WHOLE.test(v)) return { error: msg(decimals ? 'Use meters, up to 2 decimals' : 'Use whole pieces (0 or more)') };
  if (noZero && Number(v) === 0) return { error: msg('Use whole pieces, more than 0') };
  if (Number(v) > MAX) return { error: msg('That is too many pieces') };
  return { value: Number(v) };
};

/**
 * Deliveries (and rejected fabric) in the raw material history. Sends to Cutting are listed on their own, and
 * stock (STOCK_IN, STOCK_OUT, STOCK_CANCEL) is on the Stock page: neither is corrected as a delivery.
 */
export const isDeliveryEntry = (h: Pick<HistoryEntry, 'action'>): boolean => h.action !== 'SEND_TO_CUTTING' && !h.action.startsWith('STOCK_');

/** Fabric given from stock: it is taken back on the Stock page, and the backend refuses to correct it as a delivery. */
export const isFromStock = (h: Pick<HistoryEntry, 'bundleNumber'>): boolean => /^STOCK\b/i.test(h.bundleNumber ?? '');
