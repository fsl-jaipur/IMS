import { describe, expect, it } from 'vitest';
import {
  cuttingFieldOrder,
  cuttingSummary,
  emptyCuttingForm,
  lineKey,
  bundlesAtCutting,
  partsFor,
  validateCutting,
  validateQtyLines,
  validateSend,
  type CuttingFormValues,
} from './cutting';
import type { CuttingPart, StageRow } from './types';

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
const part = (p: CuttingPart['part'], item: CuttingPart['item'], cut: number, o: Partial<CuttingPart> = {}): CuttingPart => ({
  item,
  part: p,
  isLining: p.includes('lining'),
  required: !p.includes('lining'),
  cut,
  rejected: 0,
  ...o,
});

const bundles = { Top: { remainingMeters: 40 }, Bottom: { remainingMeters: 100 } };
const noLining = { topHasLining: false, bottomHasLining: false };
const topLining = { topHasLining: true, bottomHasLining: false };
const form = (patch: (f: CuttingFormValues) => void) => {
  const f = emptyCuttingForm();
  patch(f);
  return f;
};

describe('partsFor', () => {
  it('adds lining only when the style has it', () => {
    expect(partsFor(noLining)).toEqual(['Front', 'Back', 'Sleeves', 'Bottom', 'Dupatta']);
    expect(partsFor(topLining, 'Top')).toEqual(['Front', 'Back', 'Sleeves', 'Top lining']);
    expect(partsFor({ topHasLining: false, bottomHasLining: true }, 'Bottom')).toEqual(['Bottom', 'Bottom lining']);
    // Only the product's own components.
    expect(partsFor(topLining, undefined, ['Top', 'Dupatta'])).toEqual(['Front', 'Back', 'Sleeves', 'Top lining', 'Dupatta']);
  });
});

describe('cuttingSummary', () => {
  it('counts complete sets from the smallest part and shows which part holds them back', () => {
    const s = cuttingSummary(
      [
        row('CUTTING', 'Top', null, { received: 153, processed: 151, rejected: 2, transferred: 100, materialUsedMeters: 42.5 }),
        row('STITCHING', 'Top', null, { received: 90 }),
      ],
      [part('Front', 'Top', 156, { rejected: 2 }), part('Back', 'Top', 160), part('Sleeves', 'Top', 151), part('Top lining', 'Top', 0, { required: false })],
      noLining,
    );
    const top = s.items.find((i) => i.item === 'Top')!;
    expect(top).toMatchObject({ sets: 151, sent: 100, ready: 51, notReceived: 10, rejected: 2, short: ['Sleeves'], usedMeters: 42.5 });
    // lining is left out when the style has none and nothing was cut
    expect(top.parts.map((p) => p.part)).toEqual(['Front', 'Back', 'Sleeves']);
    expect(s.totals).toEqual({ sets: 151, ready: 51, sent: 100, notReceived: 10, rejected: 2 });
  });

  it('works out sets from the parts when the cutting row is missing', () => {
    const s = cuttingSummary([], [], topLining);
    expect(s.items[0].parts.map((p) => p.part)).toEqual(['Front', 'Back', 'Sleeves', 'Top lining']);
    expect(s.items[0]).toMatchObject({ sets: 0, short: [] });
  });
});

describe('bundlesAtCutting', () => {
  const b = (item: 'Top' | 'Bottom' | 'Dupatta', sentToCutting?: number) =>
    ({ item, bundleNumber: null, receivedMeters: 100, rejectedMeters: 0, rejectionReason: null, usedMeters: 0, remainingMeters: 100, receivedAt: '', sentToCutting });

  it('keeps only bundles the store has sent to Cutting, for the product\'s own components', () => {
    const got = bundlesAtCutting([b('Top', 40), b('Bottom', 0), b('Dupatta', 10)], ['Top', 'Bottom']);
    expect(Object.keys(got)).toEqual(['Top']);
  });

  it('treats a received bundle as enough when the backend reports no sends', () => {
    expect(Object.keys(bundlesAtCutting([b('Top')]))).toEqual(['Top']);
  });
});

describe('Bottom and Bottom lining', () => {
  const both = { topHasLining: false, bottomHasLining: true };
  const parts = partsFor(both);

  it('sends Bottom and its lining as separate entries', () => {
    const r = validateCutting(
      form((f) => {
        f.cut.Bottom = '40';
        f.cut['Bottom lining'] = '38';
        f.rejects = [{ id: 1, part: 'Bottom', qty: '2', reason: 'Torn' }];
      }),
      bundles,
      parts,
    );
    expect(r.body?.parts).toEqual([
      { part: 'Bottom', cutQty: 40, rejectedQty: 2, reason: 'Torn' },
      { part: 'Bottom lining', cutQty: 38, rejectedQty: 0 },
    ]);
  });
});

describe('validateCutting', () => {
  const parts = partsFor(topLining);

  it('needs at least one number', () => {
    expect(validateCutting(emptyCuttingForm(), bundles, parts).errors).toEqual({ form: { key: 'Enter the pieces cut or rejected' } });
  });

  it('merges cut and rejected pieces of the same part into one line, plus fabric used', () => {
    const r = validateCutting(
      form((f) => {
        f.cut.Front = '156';
        f.cut['Top lining'] = '150';
        f.cut.Bottom = '0';
        f.meters.Top = '35.5';
        f.rejects = [
          { id: 1, part: 'Front', qty: '2', reason: ' Fabric hole ' },
          { id: 2, part: 'Bottom', qty: '1', reason: 'Wrong measurement' },
          { id: 3, part: '', qty: '', reason: '' },
        ];
      }),
      bundles,
      parts,
    );
    expect(r.body).toEqual({
      parts: [
        { part: 'Front', cutQty: 156, rejectedQty: 2, reason: 'Fabric hole' },
        { part: 'Top lining', cutQty: 150, rejectedQty: 0 },
        { part: 'Bottom', cutQty: 0, rejectedQty: 1, reason: 'Wrong measurement' },
      ],
      fabric: [{ item: 'Top', meters: 35.5 }],
    });
  });

  it('accepts fabric used on its own', () => {
    expect(validateCutting(form((f) => (f.meters.Bottom = '12')), bundles, parts).body).toEqual({ parts: [], fabric: [{ item: 'Bottom', meters: 12 }] });
  });

  it('checks pieces, fabric and rejected lines', () => {
    const v = form((f) => {
      f.cut.Back = '1.5';
      f.cut.Dupatta = '10';
      f.meters.Top = '50';
      f.rejects = [
        { id: 7, part: 'Sleeves', qty: '0', reason: '' },
        { id: 8, part: 'Sleeves', qty: '2', reason: 'x' },
        { id: 9, part: 'Bottom lining', qty: '1', reason: 'x' },
      ];
    });
    const r = validateCutting(v, bundles, parts);
    expect(r.errors).toEqual({
      cut: { Back: { key: 'Use whole pieces (0 or more)' } },
      items: { Dupatta: { key: '{item} raw material has not been sent to Cutting yet', vars: { item: 'Dupatta' } } },
      meters: { Top: { key: 'Only {m} m of this fabric is left', vars: { m: 40 } } },
      rejects: {
        7: { qty: { key: 'Use whole pieces, more than 0' }, reason: { key: 'Give a reason for the rejected pieces' } },
        8: { part: { key: 'This part is already in the list' } },
        9: { part: { key: 'This style does not cut this part' } },
      },
    });
    expect(cuttingFieldOrder(r.errors!, v, parts)).toBe('cut-Back');
  });
});

describe('lining fabric used in Cutting', () => {
  const parts = partsFor({ topHasLining: true, bottomHasLining: false }, 'Top');
  it('sends meters used for the lining fabric bundle too', () => {
    const r = validateCutting(
      form((f) => {
        f.cut.Front = '10';
        f.meters.Top = '12';
        f.meters['Top Lining'] = '6.5';
      }),
      { Top: { remainingMeters: 50 }, 'Top Lining': { remainingMeters: 20 } },
      parts,
    );
    expect(r.body?.fabric).toEqual([
      { item: 'Top', meters: 12 },
      { item: 'Top Lining', meters: 6.5 },
    ]);
  });
  it('refuses more lining fabric than is left, and focuses its box', () => {
    const v = form((f) => {
      f.meters['Top Lining'] = '25';
    });
    const r = validateCutting(v, { Top: { remainingMeters: 50 }, 'Top Lining': { remainingMeters: 20 } }, parts);
    expect(r.errors?.meters?.['Top Lining']).toEqual({ key: 'Only {m} m of this fabric is left', vars: { m: 20 } });
    expect(cuttingFieldOrder(r.errors!, v, parts)).toBe('meters-Top-Lining');
  });
});

describe('Kali', () => {
  const kali = { topHasLining: false, bottomHasLining: false, hasKali: true };
  it('is a Top part only when the product has Kali', () => {
    expect(partsFor(kali, 'Top')).toEqual(['Front', 'Back', 'Sleeves', 'Kali']);
    expect(partsFor(noLining, 'Top')).toEqual(['Front', 'Back', 'Sleeves']);
  });
  it('counts Top sets in Kali sets, not pieces, and flags Kali when it holds them back', () => {
    const s = cuttingSummary(
      [],
      [
        part('Front', 'Top', 12),
        part('Back', 'Top', 12),
        part('Sleeves', 'Top', 12),
        { item: 'Top', part: 'Kali', isLining: false, required: true, cut: 170, rejected: 0, isKali: true, perSet: 16, sets: 10, leftoverPieces: 10 },
      ],
      kali,
    );
    const top = s.items[0];
    expect(top.sets).toBe(10);
    expect(top.short).toEqual(['Kali']);
    expect(top.parts.find((p) => p.part === 'Kali')?.kali).toEqual({ perSet: 16, sets: 10, leftover: 10 });
  });
  it('works out Kali sets from pieces when the backend sends only pieces', () => {
    const s = cuttingSummary([], [{ item: 'Top', part: 'Kali', isLining: false, required: true, cut: 35, rejected: 0, isKali: true, perSet: 16 }], kali);
    expect(s.items[0].parts.find((p) => p.part === 'Kali')?.kali).toEqual({ perSet: 16, sets: 2, leftover: 3 });
  });
  it('sends Kali as single pieces', () => {
    const r = validateCutting(
      form((f) => {
        f.cut.Kali = '160';
      }),
      bundles,
      partsFor(kali, 'Top'),
    );
    expect(r.body?.parts).toEqual([{ part: 'Kali', cutQty: 160, rejectedQty: 0 }]);
  });
});

describe('validateSend', () => {
  it('sends only complete sets that are ready, with no size', () => {
    const items = [
      { item: 'Top' as const, ready: 40 },
      { item: 'Bottom' as const, ready: 0 },
    ];
    expect(validateSend({ [lineKey('Top')]: '40', [lineKey('Bottom')]: '' }, items).entries).toEqual([{ item: 'Top', qty: 40 }]);
    expect(validateSend({ [lineKey('Top')]: '41' }, items).errors).toEqual({
      lines: { 'Top|': { key: 'Only {n} complete sets are ready', vars: { n: 40 } } },
    });
    expect(validateSend({}, items).errors).toEqual({ form: { key: 'Enter the sets to send' } });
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
