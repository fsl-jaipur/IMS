import { describe, expect, it } from 'vitest';
import type { ItemCut } from './cutting';
import { canCancelHandover, canTakeBack, groupHandovers, piecesOf, planSets, validateSetSend } from './send-sets';
import type { HistoryEntry, Item, Size } from './types';

/** [size, sent, ready] per size. */
const cut = (item: Item, rows: [Size | null, number, number][]): ItemCut => ({
  item, parts: [], rejected: 0, sets: 0, sent: 0, ready: 0,
  sizes: rows.map(([size, sent, ready]) => ({ size, cut: {}, extra: {}, sets: sent + ready, sent, ready })),
});
const dupatta = (sent: number, ready: number): ItemCut => ({ ...cut('Dupatta', [[null, sent, ready]]), sent, ready });

describe('nothing sent yet', () => {
  // LC1613 before its first send: 142 Tops, 143 Bottoms, 100 Dupattas.
  const items = [
    cut('Top', [['M', 0, 28], ['L', 0, 27], ['XL', 0, 29], ['XXL', 0, 29], ['3XL', 0, 29]]),
    cut('Bottom', [['M', 0, 27], ['L', 0, 29], ['XL', 0, 29], ['XXL', 0, 29], ['3XL', 0, 29]]),
    dupatta(0, 100),
  ];
  it('offers full sets per size, and no more than the Dupattas allow', () => {
    const p = planSets(items);
    expect(p.rows).toEqual([['M', 27], ['L', 27], ['XL', 29], ['XXL', 29], ['3XL', 29]].map(([size, max]) => ({ size, max })));
    expect(p.total).toBe(100);
    expect(p.fill).toEqual({ M: '27', L: '27', XL: '29', XXL: '17' });
    expect(p.left).toEqual([{ item: 'Top', qty: 42 }, { item: 'Bottom', qty: 43 }]);
  });
  it('sends one Top, one Bottom and one Dupatta for every set', () => {
    expect(validateSetSend({ M: '27', L: '3' }, items)).toEqual({
      sets: 30,
      entries: [
        { item: 'Top', size: 'M', qty: 27 }, { item: 'Top', size: 'L', qty: 3 },
        { item: 'Bottom', size: 'M', qty: 27 }, { item: 'Bottom', size: 'L', qty: 3 },
        { item: 'Dupatta', qty: 30 },
      ],
    });
  });
  it('refuses more than there is, in a size or in Dupattas', () => {
    expect(validateSetSend({ M: '28' }, items).errors).toEqual({ rows: { M: { key: 'Only {n} full sets are ready here', vars: { n: 27 } } } });
    expect(validateSetSend({ M: '27', L: '27', XL: '29', XXL: '18' }, items).errors?.form?.vars).toEqual({ n: 100 });
    expect(validateSetSend({ M: '1.5' }, items).errors?.rows?.M.key).toBe('Use whole numbers (0 or more)');
    expect(validateSetSend({ M: '0' }, items).errors).toEqual({ form: { key: 'Enter the full sets to send' } });
  });
});

describe('pieces already in Stitching without their match', () => {
  // LC1613 now: Tops and Bottoms went, 41 of them without a Dupatta. 1 Top (M) and 100 Dupattas are in Cutting.
  const items = [
    cut('Top', [['M', 28, 1], ['L', 27, 0], ['XL', 29, 0], ['XXL', 29, 0], ['3XL', 29, 0]]),
    cut('Bottom', [['M', 27, 0], ['L', 29, 0], ['XL', 29, 0], ['XXL', 29, 0], ['3XL', 29, 0]]),
    dupatta(100, 100),
  ];
  it('offers only the 41 Dupattas those sets need', () => {
    expect(planSets(items)).toEqual({
      rows: [{ size: null, max: 41 }], total: 41, fill: { dupatta: '41' },
      left: [{ item: 'Top', qty: 1 }, { item: 'Dupatta', qty: 59 }],
    });
    expect(validateSetSend({ dupatta: '41' }, items)).toEqual({ sets: 41, entries: [{ item: 'Dupatta', qty: 41 }] });
    expect(validateSetSend({ dupatta: '42' }, items).errors?.rows?.dupatta.vars).toEqual({ n: 41 });
  });
  it('uses a piece that is waiting in Stitching before sending another', () => {
    // 1 Top M is there without a Bottom, and 2 Dupattas are there without a set.
    const p = [cut('Top', [['M', 1, 4]]), cut('Bottom', [['M', 0, 3]]), dupatta(2, 5)];
    expect(planSets(p).total).toBe(3);
    expect(validateSetSend({ M: '3' }, p).entries).toEqual([{ item: 'Top', size: 'M', qty: 2 }, { item: 'Bottom', size: 'M', qty: 3 }, { item: 'Dupatta', qty: 1 }]);
  });
});

describe('products with fewer items', () => {
  it('counts only the items the product has', () => {
    const noDupatta = [cut('Top', [['M', 0, 5]]), cut('Bottom', [['M', 0, 4]])];
    expect(planSets(noDupatta)).toMatchObject({ total: 4, left: [{ item: 'Top', qty: 1 }] });
    expect(validateSetSend({ M: '4' }, noDupatta).entries).toEqual([{ item: 'Top', size: 'M', qty: 4 }, { item: 'Bottom', size: 'M', qty: 4 }]);
    expect(validateSetSend({ dupatta: '6' }, [dupatta(3, 6)])).toEqual({ sets: 6, entries: [{ item: 'Dupatta', qty: 6 }] });
  });
  it('has nothing to send when one item is missing, or for old pieces without a size', () => {
    expect(planSets([cut('Top', [['M', 0, 5]]), cut('Bottom', [['M', 0, 0]]), dupatta(0, 5)])).toMatchObject({ rows: [], total: 0 });
    expect(planSets([cut('Top', [[null, 0, 9]]), cut('Bottom', [[null, 0, 9]]), dupatta(0, 10)])).toMatchObject({ rows: [], total: 0 });
  });
});

describe('taking pieces back from Stitching', () => {
  const items = [cut('Top', [['M', 10, 0], ['L', 5, 0]]), cut('Bottom', [['M', 10, 0], ['L', 7, 0]]), dupatta(15, 0)];
  it('takes back full sets, not parts of them', () => {
    expect(canTakeBack(items, [{ item: 'Top', size: 'M', qty: 4 }, { item: 'Bottom', size: 'M', qty: 4 }, { item: 'Dupatta', qty: 4 }])).toBe(true);
    expect(canTakeBack(items, [{ item: 'Top', size: 'M', qty: 4 }])).toBe(false);
    expect(canTakeBack(items, [{ item: 'Dupatta', qty: 1 }])).toBe(false);
    expect(canTakeBack(items, [{ item: 'Top', size: 'M', qty: 4 }, { item: 'Bottom', size: 'M', qty: 4 }])).toBe(false);
  });
  it('takes back a piece that has no match there', () => {
    expect(canTakeBack(items, [{ item: 'Bottom', size: 'L', qty: 2 }])).toBe(true);
    expect(canTakeBack(items, [{ item: 'Bottom', size: 'L', qty: 3 }])).toBe(false);
  });
});

describe('groupHandovers', () => {
  const h = (id: number, o: Partial<HistoryEntry>): HistoryEntry => ({
    id, action: 'TRANSFER', stage: 'Cutting', item: 'Top', size: 'M', qty: 5, meters: null, reason: null, worker: null, by: 'a', at: '2026-12-23T10:00:00Z', ...o,
  });
  it('puts the lines of one handover together and leaves the rest', () => {
    const log = [h(4, { item: 'Dupatta', size: null, handoverId: 'A' }), h(3, { item: 'Bottom', handoverId: 'A' }), h(2, { handoverId: 'A' }), h(1, { action: 'CUT' }), h(0, { handoverId: 'B' }), h(9, {})];
    const rows = groupHandovers(log);
    expect(rows.map((r) => (r.kind === 'handover' ? r.entries.map((e) => e.id) : r.entry.id))).toEqual([[4, 3, 2], 1, [0], 9]);
  });
  it('cancels the latest handover, older ones only when no set breaks', () => {
    // 5 sets went, then 2 Dupattas that were missing for earlier sets.
    const items = [cut('Top', [['M', 7, 0]]), cut('Bottom', [['M', 7, 0]]), dupatta(7, 0)];
    const at = (t: string) => `2026-12-23T1${t}:00Z`;
    const log = [
      h(9, { item: 'Dupatta', size: null, qty: 2, handoverId: 'C', at: at('2:00') }),
      ...(['Dupatta', 'Bottom', 'Top'] as const).map((item, k) => h(8 - k, { item, size: item === 'Dupatta' ? null : 'M', handoverId: 'B', at: at('1:00') })),
      h(2, { item: 'Bottom', qty: 2, handoverId: 'A2', at: at('0:00') }), h(1, { qty: 2, handoverId: 'A1', at: at('0:00') }),
    ];
    expect(['C', 'B', 'A1', 'A2', 'X'].map((id) => canCancelHandover(items, log, id))).toEqual([true, true, false, false, false]);
    // Without the last line there is still an older one saved per line: never alone.
    expect(canCancelHandover(items, log.slice(4), 'A2')).toBe(false);
    // Cancelled lines do not count as the latest.
    expect(canCancelHandover(items, [h(10, { qty: 0, handoverId: 'D', at: at('3:00') }), ...log], 'C')).toBe(true);
  });
  it('leaves cancelled lines out of the pieces', () => {
    expect(piecesOf([h(1, {}), h(2, { qty: 0 }), h(3, { item: 'Dupatta', size: null })])).toEqual([{ item: 'Top', size: 'M', qty: 5 }, { item: 'Dupatta', qty: 5 }]);
  });
});
