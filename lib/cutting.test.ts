import { describe, expect, it } from 'vitest';
import {
  cuttingFieldOrder,
  emptyCuttingForm,
  lineKey,
  cutKey,
  partsFor,
  fabricsAtCutting,
  readCutting,
  shortParts,
  validateCutting,
  validateQtyLines,
  type CuttingFormValues, fillCut
} from './cutting';
import type { CuttingPart } from './types';

const part = (p: CuttingPart['part'], item: CuttingPart['item'], cut: number, o: Partial<CuttingPart> = {}): CuttingPart => ({
  item,
  part: p,
  isLining: p.includes('lining'),
  required: !p.includes('lining'),
  cut,
  rejected: 0,
  ...o,
});

const bundles = { Top: { received: 40 }, Bottom: { received: 100 } };
const noLining = { hasTopLining: false, hasBottomLining: false };
const topLining = { hasTopLining: true, hasBottomLining: false };
const SIZES = ['M', 'L'];
const form = (patch: (f: CuttingFormValues) => void) => {
  const f = emptyCuttingForm();
  patch(f);
  return f;
};

describe('partsFor', () => {
  it('adds lining only when the style has it', () => {
    expect(partsFor(noLining)).toEqual(['Front', 'Back', 'Sleeves', 'Bottom', 'Dupatta']);
    expect(partsFor(topLining, 'Top')).toEqual(['Front', 'Back', 'Sleeves', 'Top lining']);
    expect(partsFor({ hasTopLining: false, hasBottomLining: true }, 'Bottom')).toEqual(['Bottom', 'Bottom lining']);
    // Only the product's own components.
    expect(partsFor(topLining, undefined, ['Top', 'Dupatta'])).toEqual(['Front', 'Back', 'Sleeves', 'Top lining', 'Dupatta']);
  });
});

/** Shape of a real answer of GET /cutting/:productCode, shortened. */
const answer = () => ({
  productCode: 'LC1615',
  sizes: ['M', 'L'],
  lining: { hasTopLining: true, hasBottomLining: false },
  kali: { perTop: 10 } as { perTop: number } | null,
  top: {
    parts: ['Front', 'Top lining'],
    perSet: { Front: 1, 'Top lining': 1 },
    sizes: [
      { size: 'M' as string | null, cut: { Front: 10, 'Top lining': 9 } as Record<string, number>, rejected: { Front: 2, 'Top lining': 0 }, extra: { Front: 1, 'Top lining': 0 }, complete: 9, sentToStitching: 5, readyToSend: 4 },
      { size: 'L', cut: { Front: 0, 'Top lining': 0 }, rejected: { Front: 0, 'Top lining': 0 }, extra: { Front: 0, 'Top lining': 0 }, complete: 0, sentToStitching: 0, readyToSend: 0 },
      // Entries from before sizes were recorded in Cutting.
      { size: null, cut: { Front: 3, 'Top lining': 3 }, rejected: { Front: 0, 'Top lining': 0 }, extra: { Front: 0, 'Top lining': 0 }, complete: 3, sentToStitching: 3, readyToSend: 0 },
    ],
    totalComplete: 12,
    totalReadyToSend: 4,
  },
  bottom: null,
  dupatta: { cut: 40, rejected: 1, sentToStitching: 10, readyToSend: 30 },
  parts: [part('Front', 'Top', 13, { rejected: 2 }), part('Top lining', 'Top', 12, { required: true }), part('Dupatta', 'Dupatta', 40, { rejected: 1 })],
  fabric: {
    fabric: [
      { item: 'Top', unit: 'METERS', sent: 100, received: 60, notYetReceived: 40 },
      { item: 'Dupatta', unit: 'PIECES', sent: 50, received: 0, notYetReceived: 50 },
    ],
    receipts: [{ id: '501', item: 'Top', quantity: 60, unit: 'METERS', receivedAt: '2026-12-22T13:05:16.000Z', receivedBy: 'a@b.c' }],
  },
  fullSets: { complete: 9, readyToSend: 4, sentToStitching: 5 },
  summary: [],
});

describe('readCutting', () => {
  it('reads parts, complete sets and what is ready, per size', () => {
    const d = readCutting(answer())!;
    expect(d).toMatchObject({ productCode: 'LC1615', sizes: ['M', 'L'], kaliPerTop: 10, lining: { hasTopLining: true, hasBottomLining: false, hasKali: true } });
    // Only the product's own items: this one has no Bottom.
    expect(d.items.map((i) => i.item)).toEqual(['Top', 'Dupatta']);
    const [top, dupatta] = d.items;
    expect(top.sizes.map((s) => [s.size, s.sets, s.sent, s.ready])).toEqual([['M', 9, 5, 4], ['L', 0, 0, 0], [null, 3, 3, 0]]);
    expect(top.sizes[0]).toMatchObject({ cut: { Front: 10, 'Top lining': 9 }, extra: { Front: 1, 'Top lining': 0 } });
    expect(top).toMatchObject({ sets: 12, sent: 8, ready: 4, rejected: 2 });
    expect(top.parts.map((p) => p.part)).toEqual(['Front', 'Top lining']);
    expect(dupatta).toMatchObject({ sets: 40, sent: 10, ready: 30, rejected: 1, sizes: [{ size: null, sets: 40 }] });
    // Full sets are the backend's own number, not 12 Tops + 40 Dupattas.
    expect(d.fullSets).toEqual({ complete: 9, ready: 4, sent: 5 });
    expect(d.rejected).toBe(3);
  });
  it('reads the fabric received, with numbers for ids', () => {
    const d = readCutting(answer())!;
    expect(d.receipts[0]).toMatchObject({ id: 501, quantity: 60 });
    // Fabric that was only sent cannot be cut yet.
    expect(Object.keys(fabricsAtCutting(d.fabric))).toEqual(['Top']);
  });
  it('has no Kali when the product has none', () => {
    expect(readCutting({ ...answer(), kali: null })).toMatchObject({ kaliPerTop: 0, lining: { hasKali: false } });
  });
  it('refuses an answer it does not understand instead of showing zeros', () => {
    expect(readCutting(null)).toBeNull();
    expect(readCutting({ productCode: 'K-1' })).toBeNull();
    expect(readCutting({ ...answer(), dupatta: { cut: 4 } })).toBeNull();
    expect(readCutting({ ...answer(), fullSets: undefined })).toBeNull();
    const unknownPart = answer();
    unknownPart.top.sizes[0].cut = { Collar: 4 };
    expect(readCutting(unknownPart)).toBeNull();
    const noNumber = { ...answer(), top: { sizes: [{ size: 'M', cut: {}, extra: {}, complete: null }] } };
    expect(readCutting(noNumber)).toBeNull();
  });
});

describe('shortParts', () => {
  it('names the parts holding a size back', () => {
    expect(shortParts({ Front: 10, Back: 9, Sleeves: 12 }, ['Front', 'Back', 'Sleeves'])).toEqual(['Back']);
    expect(shortParts({ Front: 10, Back: 10 }, ['Front', 'Back'])).toEqual([]);
    expect(shortParts({ Front: 5 }, ['Front', 'Back'])).toEqual(['Back']);
  });
  it('compares Kali as it is: it is counted in sets, one per Top', () => {
    expect(shortParts({ Front: 29, Back: 28, Kali: 29 }, ['Front', 'Back', 'Kali'])).toEqual(['Back']);
    expect(shortParts({ Front: 12, Back: 12, Kali: 10 }, ['Front', 'Back', 'Kali'])).toEqual(['Kali']);
  });
});

describe('Bottom and Bottom lining', () => {
  const both = { hasTopLining: false, hasBottomLining: true };
  const parts = partsFor(both);

  it('sends Bottom and its lining as separate entries', () => {
    const r = validateCutting(
      form((f) => {
        f.cut[cutKey('Bottom', 'M')] = '40';
        f.cut[cutKey('Bottom lining', 'M')] = '38';
        f.rejects = [{ id: 1, part: 'Bottom', size: 'M', qty: '2', reason: 'Torn' }];
      }),
      bundles,
      parts,
      SIZES,
    );
    expect(r.body?.parts).toEqual([
      { part: 'Bottom', size: 'M', cutQty: 40, rejectedQty: 2, reason: 'Torn' },
      { part: 'Bottom lining', size: 'M', cutQty: 38, rejectedQty: 0 },
    ]);
  });
});

describe('validateCutting', () => {
  const parts = partsFor(topLining);

  it('needs at least one number', () => {
    expect(validateCutting(emptyCuttingForm(), bundles, parts, SIZES).errors).toEqual({ form: { key: 'Enter the pieces cut or rejected' } });
  });

  it('merges cut and rejected pieces of the same part into one line, plus fabric used', () => {
    const r = validateCutting(
      form((f) => {
        f.cut[cutKey('Front', 'M')] = '156';
        f.cut[cutKey('Top lining', 'M')] = '150';
        f.cut[cutKey('Bottom', 'M')] = '0';
        f.meters.Top = '35.5';
        f.rejects = [
          { id: 1, part: 'Front', size: 'M', qty: '2', reason: ' Fabric hole ' },
          { id: 2, part: 'Bottom', size: 'M', qty: '1', reason: 'Wrong measurement' },
          { id: 3, part: '', size: '', qty: '', reason: '' },
        ];
      }),
      bundles,
      parts,
      SIZES,
    );
    expect(r.body).toEqual({
      parts: [
        { part: 'Front', size: 'M', cutQty: 156, rejectedQty: 2, reason: 'Fabric hole' },
        { part: 'Top lining', size: 'M', cutQty: 150, rejectedQty: 0 },
        { part: 'Bottom', size: 'M', cutQty: 0, rejectedQty: 1, reason: 'Wrong measurement' },
      ],
      fabric: [{ item: 'Top', meters: 35.5 }],
    });
  });

  it('accepts fabric used on its own', () => {
    expect(validateCutting(form((f) => (f.meters.Bottom = '12')), bundles, parts, SIZES).body).toEqual({ parts: [], fabric: [{ item: 'Bottom', meters: 12 }] });
  });

  it('checks pieces, fabric and rejected lines', () => {
    const v = form((f) => {
      f.cut[cutKey('Back', 'M')] = '1.5';
      f.cut[cutKey('Dupatta')] = '10';
      f.meters.Top = '50';
      f.rejects = [
        { id: 7, part: 'Sleeves', size: 'M', qty: '0', reason: '' },
        { id: 8, part: 'Sleeves', size: 'M', qty: '2', reason: 'x' },
        { id: 9, part: 'Bottom lining', size: 'M', qty: '1', reason: 'x' },
      ];
    });
    const r = validateCutting(v, bundles, parts, SIZES);
    expect(r.errors).toEqual({
      cut: { 'Back|M': { key: 'Use whole pieces (0 or more)' } },
      items: { Dupatta: { key: 'Cutting has not received {item} raw material yet', vars: { item: 'Dupatta' } } },
      meters: { Top: { key: 'Cutting has received only {m} m of this fabric', vars: { m: 40 } } },
      rejects: {
        7: { qty: { key: 'Use whole pieces, more than 0' }, reason: { key: 'Give a reason for the rejected pieces' } },
        8: { part: { key: 'This part and size is already in the list' } },
        9: { part: { key: 'This style does not cut this part' } },
      },
    });
    expect(cuttingFieldOrder(r.errors!, v, parts, SIZES)).toBe('cut-Back-M');
  });
});

describe('lining fabric used in Cutting', () => {
  const parts = partsFor({ hasTopLining: true, hasBottomLining: false }, 'Top');
  it('sends meters used for the lining fabric bundle too', () => {
    const r = validateCutting(
      form((f) => {
        f.cut[cutKey('Front', 'M')] = '10';
        f.meters.Top = '12';
        f.meters['Top Lining'] = '6.5';
      }),
      { Top: { received: 50 }, 'Top Lining': { received: 20 } },
      parts,
      SIZES,
    );
    expect(r.body?.fabric).toEqual([
      { item: 'Top', meters: 12 },
      { item: 'Top Lining', meters: 6.5 },
    ]);
  });
  it('refuses more lining fabric than Cutting received, and focuses its box', () => {
    const v = form((f) => {
      f.meters['Top Lining'] = '25';
    });
    const r = validateCutting(v, { Top: { received: 50 }, 'Top Lining': { received: 20 } }, parts, SIZES);
    expect(r.errors?.meters?.['Top Lining']).toEqual({ key: 'Cutting has received only {m} m of this fabric', vars: { m: 20 } });
    expect(cuttingFieldOrder(r.errors!, v, parts, SIZES)).toBe('meters-Top-Lining');
  });
});

describe('Kali', () => {
  const kali = { hasTopLining: false, hasBottomLining: false, hasKali: true };
  it('is a Top part only when the product has Kali', () => {
    expect(partsFor(kali, 'Top')).toEqual(['Front', 'Back', 'Sleeves', 'Kali']);
    expect(partsFor(noLining, 'Top')).toEqual(['Front', 'Back', 'Sleeves']);
  });
  it('sends Kali sets exactly as typed', () => {
    const r = validateCutting(
      form((f) => {
        f.cut[cutKey('Kali', 'M')] = '29';
      }),
      bundles,
      partsFor(kali, 'Top'),
      SIZES,
    );
    expect(r.body?.parts).toEqual([{ part: 'Kali', size: 'M', cutQty: 29, rejectedQty: 0 }]);
  });
});

describe('sizes in the cutting form', () => {
  const parts = partsFor(noLining);
  it('sends one line per part and size, in form order, and the Dupatta without a size', () => {
    const r = validateCutting(
      form((f) => {
        f.cut[cutKey('Back', 'M')] = '9';
        f.cut[cutKey('Front', 'L')] = '20';
        f.cut[cutKey('Front', 'M')] = '10';
        f.cut[cutKey('Dupatta')] = '40';
        f.rejects = [
          { id: 1, part: 'Front', size: 'L', qty: '2', reason: 'Torn' },
          { id: 2, part: 'Dupatta', size: '', qty: '1', reason: 'Stain' },
        ];
      }),
      { ...bundles, Dupatta: { received: 10 } },
      parts,
      SIZES,
    );
    expect(r.body?.parts).toEqual([
      { part: 'Front', size: 'M', cutQty: 10, rejectedQty: 0 },
      { part: 'Front', size: 'L', cutQty: 20, rejectedQty: 2, reason: 'Torn' },
      { part: 'Back', size: 'M', cutQty: 9, rejectedQty: 0 },
      { part: 'Dupatta', cutQty: 40, rejectedQty: 1, reason: 'Stain' },
    ]);
  });
  it('needs a size on a rejected line, allows the same part in another size', () => {
    const v = form((f) => {
      f.rejects = [
        { id: 1, part: 'Front', size: '', qty: '1', reason: 'x' },
        { id: 2, part: 'Front', size: 'M', qty: '1', reason: 'x' },
        { id: 3, part: 'Front', size: 'L', qty: '1', reason: 'x' },
      ];
    });
    const r = validateCutting(v, bundles, parts, SIZES);
    expect(r.errors).toEqual({ rejects: { 1: { size: { key: 'Choose the size' } } } });
    expect(cuttingFieldOrder(r.errors!, v, parts, SIZES)).toBe('reject-1-size');
  });
});

describe('validateQtyLines', () => {
  it('keeps the size on sized lines', () => {
    const r = validateQtyLines({ [lineKey('Top', 'M')]: '5', [lineKey('Top', null)]: '2' }, [
      { item: 'Top', size: null, max: 10 },
      { item: 'Top', size: 'M', max: 5 },
    ]);
    expect(r.entries).toEqual([
      { item: 'Top', qty: 2 },
      { item: 'Top', size: 'M', qty: 5 },
    ]);
  });
});

describe('fillCut', () => {
  it('puts one number in every size of the given parts and leaves the others alone', () => {
    const before = { [cutKey('Bottom', 'M')]: '5', [cutKey('Front', 'M')]: '1' };
    const after = fillCut(before, ['Front', 'Kali'], ['M', 'L'], '20');
    expect(after).toEqual({ [cutKey('Bottom', 'M')]: '5', ...Object.fromEntries((['Front', 'Kali'] as const).flatMap((p) => ['M', 'L'].map((s) => [cutKey(p, s), '20']))) });
    expect(fillCut(after, ['Front'], ['M'], '')[cutKey('Front', 'M')]).toBe('');
  });
});
