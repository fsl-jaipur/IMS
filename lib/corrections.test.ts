import { describe, expect, it } from 'vitest';
import { checkCorrection, correctionBody, correctionPath, historyCorrection, isDeliveryEntry, isFromStock } from './corrections';

describe('correctionPath', () => {
  it('builds the PUT for each kind of entry, on the department\'s own API', () => {
    expect(correctionPath('raw-material', 'K-1', 4)).toBe('/raw-material/K-1/entries/4');
    expect(correctionPath('send-to-cutting', 'K-1', 5)).toBe('/raw-material/K-1/send-to-cutting/5');
    expect(correctionPath('cutting', 'K-1', 5)).toBe('/cutting/K-1/entries/5');
    expect(correctionPath('handover', 'K-1', 5, 'cutting')).toBe('/cutting/K-1/handover/5');
    expect(correctionPath('receive', 'K-1', 5, 'stitching')).toBe('/stitching/K-1/receive/5');
    expect(correctionPath('assignment', 'K-1', 9, 'job-work')).toBe('/job-work/K-1/assignments/9');
    expect(correctionPath('outsource', 'K-1', 9)).toBe('/job-work/K-1/outsource/9');
    expect(correctionPath('complete', 'K-1', 5, 'finishing')).toBe('/finishing/K-1/complete/5');
    expect(correctionPath('reject', 'K 1', 5, 'finishing')).toBe('/finishing/K%201/reject/5');
  });
});

describe('correctionBody', () => {
  it('sends the whole new state, also the unchanged fields', () => {
    expect(correctionBody({ valueKey: 'qty', value: 12, employeeId: 3 })).toEqual({ qty: 12, employeeId: 3 });
    expect(correctionBody({ valueKey: 'qty', value: 5, employeeId: null })).toEqual({ qty: 5, employeeId: null });
    expect(correctionBody({ valueKey: 'qty', value: 6, companyName: ' ABC ' })).toEqual({ qty: 6, companyName: 'ABC' });
    expect(correctionBody({ valueKey: 'qty', value: 6, companyName: 'ABC', jobWorkTypeId: 3 })).toEqual({ qty: 6, companyName: 'ABC', jobWorkTypeId: 3 });
    expect(correctionBody({ valueKey: 'quantity', value: 0 })).toEqual({ quantity: 0 });
  });
  it('sends only one of qty and meters, and leaves out an empty reason', () => {
    expect(correctionBody({ valueKey: 'meters', value: 30.5, reason: ' ' })).toEqual({ meters: 30.5 });
    expect(correctionBody({ valueKey: 'qty', value: 2, reason: ' Stain ' })).toEqual({ qty: 2, reason: 'Stain' });
  });
});

describe('historyCorrection', () => {
  it('sends cutting pieces, fabric and rejects through the cutting entry', () => {
    expect(historyCorrection({ action: 'CUT' }, 'cutting')).toBe('cutting');
    expect(historyCorrection({ action: 'REJECT', part: 'Front' }, 'cutting')).toBe('cutting');
    // Pieces that came back to Cutting: received or rejected per piece, no correction route.
    expect(historyCorrection({ action: 'REJECT', part: null }, 'cutting')).toBeNull();
    expect(historyCorrection({ action: 'RECEIVE' }, 'cutting')).toBeNull();
    expect(historyCorrection({ action: 'TRANSFER' }, 'cutting')).toBe('handover');
    expect(historyCorrection({ action: 'SEND_TO_CUTTING' }, 'cutting')).toBeNull();
  });

  it('corrects finished pieces only in Finishing; worker work is corrected on its row', () => {
    expect(historyCorrection({ action: 'COMPLETE' }, 'finishing')).toBe('complete');
    expect(historyCorrection({ action: 'COMPLETE' }, 'stitching')).toBeNull();
    expect(historyCorrection({ action: 'ASSIGN' }, 'job-work')).toBeNull();
    expect(historyCorrection({ action: 'RECEIVE' }, 'job-work')).toBe('receive');
    expect(historyCorrection({ action: 'TRANSFER' }, 'job-work')).toBe('handover');
  });

  it('offers no correction for a rejection recorded with a worker or company', () => {
    expect(historyCorrection({ action: 'REJECT', worker: null }, 'stitching')).toBe('reject');
    expect(historyCorrection({ action: 'REJECT', worker: 'Ramesh' }, 'stitching')).toBeNull();
    expect(historyCorrection({ action: 'REJECT', worker: null, companyName: 'ABC' }, 'job-work')).toBeNull();
    expect(historyCorrection({ action: 'REJECT', worker: null, workType: 'IN_HOUSE' }, 'job-work')).toBeNull();
  });
});

describe('checkCorrection', () => {
  it('takes whole pieces or meters, and 0 to cancel', () => {
    expect(checkCorrection('0', false)).toEqual({ value: 0 });
    expect(checkCorrection('12.5', true)).toEqual({ value: 12.5 });
    expect(checkCorrection('12.5', false).error?.key).toBe('Use whole pieces (0 or more)');
    expect(checkCorrection('', false).error?.key).toBe('Enter the new value (0 cancels the entry)');
  });
  it('refuses 0 for pieces given to a worker or company', () => {
    expect(checkCorrection('0', false, true).error?.key).toBe('Use whole pieces, more than 0');
    expect(checkCorrection('', false, true).error?.key).toBe('Enter the new value');
    expect(checkCorrection('6', false, true)).toEqual({ value: 6 });
  });
});

describe('isFromStock', () => {
  it('knows a delivery from stock by its bundle number', () => {
    expect(['STOCK LC1613', 'STOCK NEW-12', 'B-101', 'STOCKHOLM-1', null, undefined].map((bundleNumber) => isFromStock({ bundleNumber }))).toEqual([true, true, false, false, false, false]);
  });
});

describe('isDeliveryEntry', () => {
  it('keeps deliveries and rejected fabric, not sends to Cutting or stock', () => {
    expect(isDeliveryEntry({ action: 'RAW_MATERIAL' })).toBe(true);
    expect(isDeliveryEntry({ action: 'REJECT' })).toBe(true);
    for (const action of ['SEND_TO_CUTTING', 'STOCK_IN', 'STOCK_OUT', 'STOCK_CANCEL']) expect(isDeliveryEntry({ action })).toBe(false);
  });
});
