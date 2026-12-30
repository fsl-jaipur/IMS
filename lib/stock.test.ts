import { describe, expect, it } from 'vitest';
import { canCancelStock, checkStockQuantity, cuttingLeftover, readProductStock, readStockEntry, readStockPage, stockCode, validatePurchase, type PurchaseForm } from './stock';

// The example from the backend's API page.
const entry = (over: object = {}) => ({
  stockEntryId: '12', productCode: 'LC1613', productName: 'Floral Anarkali Set', materialType: 'Top', source: 'CUTTING', quantity: 14.5,
  allocatedQuantity: 6, availableQuantity: 8.5, unit: 'METERS', fabricWidth: 'LARGE', note: null, addedAt: '2026-12-30T06:30:00.000Z', addedBy: 'accounts@ims.local', ...over,
});
const cutting = (over: object = {}) => ({ finished: false, finishedAt: null, receivedByCutting: 100, notYetReceivedByCutting: 0, usedMeters: 60, leftover: 40, movedToStock: 0, canFinish: true, ...over });
const source = (over: object = {}) => ({ materialType: 'Top', unit: 'METERS', fabricWidth: 'LARGE', availableInStore: 20, movedToStockFromStore: 0, cutting: cutting(), ...over });
const product = (over: object = {}) => ({ productCode: 'LC1613', productName: null, materials: [], allocatableMaterials: [], sources: [source()], entries: [], allocations: [], receivedFromStock: [], ...over });

describe('GET /stock', () => {
  it('reads the entries and the totals, in screen order', () => {
    const p = readStockPage({ page: 1, pageSize: 20, total: 1, entries: [entry()], totals: [{ materialType: 'Dupatta', unit: 'PIECES', availableQuantity: 3 }, { materialType: 'Top', unit: 'METERS', availableQuantity: 8.5 }] });
    expect(p?.entries[0]).toMatchObject({ stockEntryId: 12, item: 'Top', given: 6, available: 8.5, width: 'LARGE' });
    expect(p?.totals.map((x) => x.item)).toEqual(['Top', 'Dupatta']);
  });
  it('refuses an answer it does not know', () => {
    expect(readStockPage({ entries: [entry({ unit: 'KG' })], totals: [] })).toBeNull();
    expect(readStockPage({ entries: [entry({ availableQuantity: undefined })], totals: [] })).toBeNull();
    expect(readStockPage({ entries: [] })).toBeNull();
    expect(readStockPage({ error: 'x' })).toBeNull();
  });
  it('takes purchased fabric without a product, and only that', () => {
    const bought = entry({ source: 'DIRECT', productCode: null, productName: null, entryDate: '2026-12-28' });
    const [e] = readStockPage({ total: 1, entries: [bought], totals: [] })!.entries;
    expect([e.productCode, e.date, stockCode(e)]).toEqual([null, '2026-12-28', 'NEW-12']);
    expect(readStockPage({ entries: [entry({ productCode: null })], totals: [] })).toBeNull();
    // An older backend has no entryDate.
    expect(readStockPage({ entries: [entry()], totals: [] })?.entries[0].date).toBe('2026-12-30');
  });
  it('reads one entry with its gifts, whichever way they are wrapped', () => {
    const allocations = [{ allocationId: 'a', materialType: 'Top', targetProductCode: 'LC1620', quantity: 6, unit: 'METERS', allocatedAt: 'x', canCancel: true }];
    for (const raw of [{ ...entry(), allocations }, { stockEntry: entry(), allocations }, { stockEntry: { ...entry(), allocations } }])
      expect(readStockEntry(raw)?.given).toMatchObject([{ id: 'a', product: 'LC1620', canCancel: true }]);
  });
  it('lets an entry go back only while nothing of it was given away', () => {
    expect([canCancelStock({ given: 0 }), canCancelStock({ given: 0.5 })]).toEqual([true, false]);
  });
});

describe('GET /stock/:productCode', () => {
  it('keeps the fabrics that have stock, and the newest gift first', () => {
    const gift = (allocationId: string, allocatedAt: string) => ({ allocationId, materialType: 'Top', targetProductCode: 'LC1620', quantity: 6, unit: 'METERS', note: null, allocatedAt, allocatedBy: 'a' });
    const p = readProductStock(product({
      materials: [{ materialType: 'Bottom', unit: 'METERS', availableQuantity: 0 }, { materialType: 'Top', unit: 'METERS', availableQuantity: 8.5, fabricWidth: 'LARGE' }],
      allocations: [gift('a', '2026-12-28T06:00:00Z'), gift('b', '2026-12-30T06:00:00Z')],
    }));
    expect(p?.materials).toEqual([{ item: 'Top', unit: 'METERS', available: 8.5, width: 'LARGE' }]);
    expect(p?.given.map((g) => g.id)).toEqual(['b', 'a']);
    expect(readProductStock(product({ sources: [{ materialType: 'Top' }] }))).toBeNull();
  });
  it('reads what the product got from stock; a purchase has no product', () => {
    const got = (over: object) => ({ allocationId: 'a', materialType: 'Top', sourceProductCode: 'LC1600', quantity: 6, unit: 'METERS', allocatedAt: 'x', ...over });
    const p = readProductStock(product({ receivedFromStock: [got({ canCancel: false }), got({ sourceProductCode: null, source: 'DIRECT', stockEntryId: 12 })] }));
    expect(p?.received.map((g) => [g.product, g.canCancel])).toEqual([['LC1600', false], [null, null]]);
  });
  it('says what can be done with the fabric in Cutting', () => {
    const state = (over: object) => cuttingLeftover(readProductStock(product({ sources: [source({ cutting: cutting(over) })] }))!.fabrics[0]);
    expect(state({})).toBe('READY');
    expect(state({ finished: true, canFinish: false })).toBe('FINISHED');
    expect(state({ notYetReceivedByCutting: 5, canFinish: false })).toBe('WAITING');
    expect(state({ usedMeters: 100, leftover: 0, canFinish: false })).toBe('USED_UP');
    expect(state({ receivedByCutting: 0, usedMeters: 0, leftover: 0, canFinish: false })).toBe('NONE');
  });
  it('takes a fabric that was never received', () => {
    expect(readProductStock(product({ sources: [source({ unit: null, availableInStore: 0 })] }))?.fabrics[0].unit).toBeNull();
  });
});

describe('checkStockQuantity', () => {
  it('uses the unit of the fabric and stops at what there is', () => {
    expect(checkStockQuantity('8.5', 'METERS', 8.5)).toEqual({ value: 8.5 });
    expect(checkStockQuantity('8.51', 'METERS', 8.5).error).toEqual({ key: 'Only {n} available', vars: { n: 8.5 } });
    expect(checkStockQuantity('2.5', 'PIECES', 10).error?.key).toMatch(/whole pieces/);
    expect(checkStockQuantity('', 'METERS', 10).error?.key).toMatch(/meters/);
    expect(checkStockQuantity('0', 'PIECES', 10).error).toBeDefined();
  });
});

describe('validatePurchase', () => {
  const today = '2026-12-30';
  const form = (over: Partial<PurchaseForm> = {}): PurchaseForm => ({ item: 'Top', unit: 'METERS', quantity: '120.5', date: today, width: 'LARGE', note: ' From Surat ', ...over });
  it('sends what the backend takes', () => {
    expect(validatePurchase(form(), today).body).toEqual({ materialType: 'Top', unit: 'METERS', quantity: 120.5, entryDate: today, fabricWidth: 'LARGE', note: 'From Surat' });
  });
  it('sends the width only for a Top in meters', () => {
    expect(validatePurchase(form({ item: 'Bottom' }), today).body).not.toHaveProperty('fabricWidth');
    expect(validatePurchase(form({ unit: 'PIECES', quantity: '20', note: '' }), today).body).toEqual({ materialType: 'Top', unit: 'PIECES', quantity: 20, entryDate: today });
  });
  it('refuses what is missing, half pieces and a future date', () => {
    expect(Object.keys(validatePurchase(form({ item: '', quantity: '', date: '' }), today).errors!)).toEqual(['item', 'quantity', 'date']);
    expect(validatePurchase(form({ unit: 'PIECES' }), today).errors?.quantity).toBeDefined();
    expect(validatePurchase(form({ date: '2026-12-31' }), today).errors?.date?.key).toMatch(/future/);
  });
});
