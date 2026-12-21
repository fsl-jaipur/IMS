import { MAX, WHOLE, msg, type Msg } from './cutting';

/**
 * Corrections: every recorded entry has a PATCH that takes the NEW value (not the difference);
 * 0 cancels the entry. The backend refuses a change that would break the numbers, with a message.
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
  | 'transfer';

const enc = encodeURIComponent;

/** The PATCH path for one entry. `stagePath` is cutting | stitching | job-work | finishing. */
export const correctionPath = (kind: CorrectionKind, productCode: string, id: number, stagePath = ''): string => {
  const code = enc(productCode);
  switch (kind) {
    case 'raw-material':
      return `/products/${code}/raw-materials/${id}`;
    case 'send-to-cutting':
      return `/products/${code}/send-to-cutting/${id}`;
    case 'cutting':
      return `/production/${code}/cutting/${id}`;
    case 'outsource':
      return `/production/${code}/job-work/outsource/${id}`;
    case 'complete':
      return `/production/${code}/finishing/complete/${id}`;
    case 'assignment':
      return `/production/${code}/${stagePath}/assignments/${id}`;
    default:
      return `/production/${code}/${stagePath}/${kind}/${id}`;
  }
};

/** Which history entries can be corrected from the log, and through which PATCH. */
export const historyCorrection = (action: string, stagePath: string): CorrectionKind | null => {
  if (stagePath === 'cutting') {
    // Cut pieces, fabric used and cutting rejects are all parts of a cutting entry.
    if (action === 'CUT' || action === 'REJECT') return 'cutting';
    if (action === 'TRANSFER') return 'transfer';
    return null;
  }
  if (action === 'RECEIVE') return 'receive';
  if (action === 'REJECT') return 'reject';
  if (action === 'TRANSFER') return 'transfer';
  // Packed in Finishing. (Finished pieces in Stitching / Job Work are corrected on the worker's row.)
  if (action === 'COMPLETE' && stagePath === 'finishing') return 'complete';
  return null;
};

const METERS = /^\d+(\.\d{1,2})?$/;

/** The new value: whole pieces, or meters with up to 2 decimals. 0 is allowed (cancels the entry). */
export const checkCorrection = (raw: string, decimals: boolean): { value: number; error?: undefined } | { error: Msg; value?: undefined } => {
  const v = raw.trim();
  if (!v) return { error: msg('Enter the new value (0 cancels the entry)') };
  if (decimals ? !METERS.test(v) : !WHOLE.test(v)) return { error: msg(decimals ? 'Use meters, up to 2 decimals' : 'Use whole pieces (0 or more)') };
  if (Number(v) > MAX) return { error: msg('That is too many pieces') };
  return { value: Number(v) };
};

/**
 * A raw material delivery in GET /production/:productCode/history (its id is the :entryId of
 * PATCH /products/:code/raw-materials/:entryId). The backend's exact stage and action names for it are
 * not in the handoff doc, so this accepts the likely spellings; sends to Cutting are listed elsewhere.
 */
export const isDeliveryEntry = (h: { stage: string; action: string }): boolean => {
  const action = h.action.toUpperCase();
  if (action === 'SEND_TO_CUTTING') return false;
  return /raw[\s_-]*material/i.test(h.stage) || /RAW|DELIVER/.test(action);
};
