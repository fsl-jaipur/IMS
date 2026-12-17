import { describe, expect, it } from 'vitest';
import {
  cuttingFieldOrder,
  cuttingSummary,
  emptyCuttingForm,
  validateCutting,
  validateSend,
  type CuttingFormValues,
} from './cutting';
import type { StageRow } from './types';

const row = (stage: StageRow['stage'], item: StageRow['item'], size: StageRow['size'], o: Partial<StageRow>): StageRow => ({
  stage,
  stageName: stage,
  item,
  size,
  received: 0,
  assigned: 0,
  processed: 0,
  rejected: 0,
  transferred: 0,
  inDepartment: 0,
  notYetDone: 0,
  doneNotSent: 0,
  packedReady: 0,
  ...o,
});

const bundles = { Top: { remainingMeters: 40 }, Bottom: { remainingMeters: 100 } };
const form = (patch: (f: CuttingFormValues) => void) => {
  const f = emptyCuttingForm();
  patch(f);
  return f;
};

describe('cuttingSummary', () => {
  it('works out cut, ready, sent and not yet received per item and size', () => {
    const s = cuttingSummary([
      row('CUTTING', 'Top', 'M', { received: 105, processed: 100, rejected: 5, transferred: 60, materialUsedMeters: 30 }),
      row('CUTTING', 'Top', 'XL', { received: 40, processed: 40, materialUsedMeters: 12.5 }),
      row('STITCHING', 'Top', 'M', { received: 50 }),
    ]);
    const topM = s.lines.find((l) => l.item === 'Top' && l.size === 'M')!;
    expect(topM).toEqual({ item: 'Top', size: 'M', cut: 100, rejected: 5, sent: 60, ready: 40, notReceived: 10 });
    expect(s.totals).toEqual({ cut: 140, rejected: 5, sent: 60, ready: 80, notReceived: 10 });
    expect(s.usedMeters).toEqual({ Top: 42.5 });
    expect(s.lines).toHaveLength(12);
  });
});

describe('validateCutting', () => {
  it('needs at least one number', () => {
    expect(validateCutting(emptyCuttingForm(), bundles).errors).toEqual({ form: { key: 'Enter the pieces cut or rejected' } });
  });

  it('merges cut and rejected pieces of the same item and size into one line', () => {
    const r = validateCutting(
      form((f) => {
        f.cut['Top-M'] = '100';
        f.cut['Top-XL'] = '20';
        f.cut['Bottom-M'] = '0';
        f.meters.Top = '35.5';
        f.rejects = [
          { id: 1, item: 'Top', size: 'M', qty: '4', reason: ' Wrong cut ' },
          { id: 2, item: 'Bottom', size: 'ML', qty: '2', reason: 'Hole' },
          { id: 3, item: '', size: '', qty: '', reason: '' },
        ];
      }),
      bundles,
    );
    expect(r.entries).toEqual([
      { item: 'Top', size: 'M', cutQty: 100, rejectedQty: 4, reason: 'Wrong cut', materialUsedMeters: 35.5 },
      { item: 'Top', size: 'XL', cutQty: 20, rejectedQty: 0 },
      { item: 'Bottom', size: 'ML', cutQty: 0, rejectedQty: 2, reason: 'Hole' },
    ]);
  });

  it('checks pieces, fabric and rejected lines', () => {
    const v = form((f) => {
      f.cut['Top-M'] = '1.5';
      f.cut['Dupatta-M'] = '10';
      f.meters.Top = '50';
      f.meters.Bottom = '5';
      f.rejects = [
        { id: 7, item: 'Top', size: 'ML', qty: '0', reason: '' },
        { id: 8, item: 'Top', size: 'ML', qty: '2', reason: 'x' },
      ];
    });
    const r = validateCutting(v, bundles);
    expect(r.errors).toEqual({
      cut: { 'Top-M': { key: 'Use whole pieces (0 or more)' } },
      items: { Dupatta: { key: '{item} fabric has not been received yet', vars: { item: 'Dupatta' } } },
      meters: {
        Top: { key: 'Only {m} m of this fabric is left', vars: { m: 40 } },
        Bottom: { key: 'Enter the pieces cut from this fabric' },
      },
      rejects: {
        7: { qty: { key: 'Use whole pieces, more than 0' }, reason: { key: 'Give a reason for the rejected pieces' } },
        8: { size: { key: 'This item and size is already in the list' } },
      },
    });
    expect(cuttingFieldOrder(r.errors!, v)).toBe('cut-Top-M');
  });
});

describe('validateSend', () => {
  it('sends only what is ready', () => {
    expect(validateSend({ 'Top-M': '40', 'Top-ML': '' }, { 'Top-M': 40 }).entries).toEqual([{ item: 'Top', size: 'M', qty: 40 }]);
    expect(validateSend({ 'Top-M': '41' }, { 'Top-M': 40 }).errors).toEqual({
      lines: { 'Top-M': { key: 'Only {n} ready to send', vars: { n: 40 } } },
    });
    expect(validateSend({}, {}).errors).toEqual({ form: { key: 'Enter the pieces to send' } });
  });
});
