import { describe, expect, it } from 'vitest';
import { checkCorrection, correctionPath, historyCorrection, isDeliveryEntry } from './corrections';

describe('correctionPath', () => {
  it('builds the PATCH for each kind of entry', () => {
    expect(correctionPath('raw-material', 'K-1', 4)).toBe('/products/K-1/raw-materials/4');
    expect(correctionPath('send-to-cutting', 'K-1', 5)).toBe('/products/K-1/send-to-cutting/5');
    expect(correctionPath('cutting', 'K-1', 5)).toBe('/production/K-1/cutting/5');
    expect(correctionPath('receive', 'K-1', 5, 'stitching')).toBe('/production/K-1/stitching/receive/5');
    expect(correctionPath('assignment', 'K-1', 9, 'job-work')).toBe('/production/K-1/job-work/assignments/9');
    expect(correctionPath('outsource', 'K-1', 9)).toBe('/production/K-1/job-work/outsource/9');
    expect(correctionPath('complete', 'K-1', 5)).toBe('/production/K-1/finishing/complete/5');
    expect(correctionPath('reject', 'K 1', 5, 'finishing')).toBe('/production/K%201/finishing/reject/5');
  });
});

describe('historyCorrection', () => {
  it('sends cutting pieces, fabric and rejects through the cutting entry', () => {
    expect(historyCorrection('CUT', 'cutting')).toBe('cutting');
    expect(historyCorrection('REJECT', 'cutting')).toBe('cutting');
    expect(historyCorrection('TRANSFER', 'cutting')).toBe('transfer');
  });

  it('corrects packed pieces only in Finishing; worker work is corrected on its row', () => {
    expect(historyCorrection('COMPLETE', 'finishing')).toBe('complete');
    expect(historyCorrection('COMPLETE', 'stitching')).toBeNull();
    expect(historyCorrection('ASSIGN', 'job-work')).toBeNull();
    expect(historyCorrection('RECEIVE', 'job-work')).toBe('receive');
  });
});

describe('checkCorrection', () => {
  it('takes whole pieces or meters, and 0 to cancel', () => {
    expect(checkCorrection('0', false)).toEqual({ value: 0 });
    expect(checkCorrection('12.5', true)).toEqual({ value: 12.5 });
    expect(checkCorrection('12.5', false).error?.key).toBe('Use whole pieces (0 or more)');
    expect(checkCorrection('', false).error?.key).toBe('Enter the new value (0 cancels the entry)');
  });
});

describe('isDeliveryEntry', () => {
  it('finds raw material deliveries in the history, not sends to Cutting or department entries', () => {
    expect(isDeliveryEntry({ stage: 'Raw material', action: 'RECEIVE' })).toBe(true);
    expect(isDeliveryEntry({ stage: 'RAW_MATERIAL', action: 'RECEIVE' })).toBe(true);
    expect(isDeliveryEntry({ stage: '', action: 'RAW_MATERIAL_RECEIVED' })).toBe(true);
    expect(isDeliveryEntry({ stage: 'Raw material', action: 'SEND_TO_CUTTING' })).toBe(false);
    expect(isDeliveryEntry({ stage: 'Stitching', action: 'RECEIVE' })).toBe(false);
  });
});
