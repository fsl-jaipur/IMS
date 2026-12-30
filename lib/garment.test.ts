import { describe, expect, it } from 'vitest';
import { readCutting } from './cutting';
import { emptyReceiveForm, validateReceive } from './fabric';
import { categoryOptions, cuttingPlan, estimateProblem, piecesFrom, readCategories, readEstimates, validateCategory, type CategoryForm } from './garment';

const cat = (over: object = {}) => ({ categoryId: '1', item: 'Top', code: 'ANARKALI', name: 'Anarkali', sortOrder: 1, isActive: true, largeWidthMeters: 2.5, smallWidthMeters: '3.000', productCount: 2, ...over });
const bottomCat = (over: object = {}) => ({ categoryId: 7, item: 'Bottom', code: 'PALAZZO', name: 'Palazzo', sortOrder: 3, isActive: true, metersPerPiece: 1.3, productCount: 0, ...over });
// The backend's own example: 100 m of large width Anarkali, 60 m used; the Bottom comes in pieces.
const top = {
  item: 'Top', unit: 'METERS', status: 'OK', message: null, fabricWidth: 'LARGE', category: { code: 'ANARKALI', name: 'Anarkali' },
  totalReceivedMeters: 100, rejectedOnReceiptMeters: 0, consumedMeters: 60, remainingMeters: 40, receivedByCuttingMeters: 100,
  averageConsumptionPerPiece: 2.5, estimatedConsumedPieces: 24, estimatedConsumedPiecesExact: 24, estimatedRemainingPieces: 16,
  remainingFabricAfterEstimatedProduction: 0, actualCompletePieces: 23,
};
const bottom = { item: 'Bottom', unit: 'PIECES', status: 'NOT_APPLICABLE', message: 'x', actualCompletePieces: 40 };

describe('garment categories', () => {
  it('reads the list, with a missing average as "not set", never 0', () => {
    const list = readCategories({ categories: [bottomCat(), bottomCat({ categoryId: 8, name: 'Dhoti', sortOrder: 4, metersPerPiece: null }), cat({ categoryId: 4, name: 'Short', sortOrder: 4, largeWidthMeters: null }), cat()] });
    expect(list?.map((c) => [c.name, c.large, c.small, c.fixed])).toEqual([['Anarkali', 2.5, 3, null], ['Short', null, 3, null], ['Palazzo', null, null, 1.3], ['Dhoti', null, null, null]]);
    expect(readCategories([cat()])).toHaveLength(1);
    expect(readCategories({})).toBeNull();
    // An average that is missing from the answer is not the same as one that is not set.
    expect(readCategories([{ code: 'A', name: 'A', item: 'Top', categoryId: 1 }])).toBeNull();
    expect(readCategories([cat({ item: 'Bottom' })])).toBeNull();
  });
  it('offers a product the active ones of its item, and the one it already has', () => {
    const list = readCategories([cat(), cat({ categoryId: 2, code: 'OLD', name: 'Old', isActive: false }), bottomCat()])!;
    expect(categoryOptions(list, 'Top', '').map((c) => c.code)).toEqual(['ANARKALI']);
    expect(categoryOptions(list, 'Top', 'OLD').map((c) => c.code)).toEqual(['ANARKALI', 'OLD']);
  });
  it('checks a category like the backend', () => {
    const v: CategoryForm = { item: 'Top', name: '  Short   Kurti ', large: '1.6', small: '', fixed: 'x', isActive: true };
    const others = readCategories([cat()])!;
    expect(validateCategory(v, others).body).toEqual({ item: 'Top', name: 'Short Kurti', isActive: true, averages: { largeWidthMeters: 1.6, smallWidthMeters: null } });
    // A Bottom has one value; what was typed for a Top is left out.
    expect(validateCategory({ ...v, item: 'Bottom', name: 'Dhoti Pant', large: 'x', fixed: '1.45' }, others).body?.averages).toEqual({ metersPerPiece: 1.45 });
    expect(validateCategory({ ...v, item: 'Bottom', name: 'Dhoti Pant', fixed: '0' }, others).errors?.fixed).toBeDefined();
    expect(validateCategory({ ...v, name: 'anarkali' }, others).errors?.name?.key).toBe('This category already exists');
    expect(validateCategory({ ...v, item: 'Bottom', name: 'anarkali', fixed: '' }, others).errors).toBeUndefined();
    for (const bad of ['0', '-1', '1.2345', 'x', '51']) expect(validateCategory({ ...v, large: bad }, others).errors?.large).toBeDefined();
    expect(Object.keys(validateCategory({ ...v, item: '', name: '' }, others).errors!)).toEqual(['item', 'name']);
  });
});

describe('fabric estimate', () => {
  it('shows fabric in meters only', () => {
    const [e, ...rest] = readEstimates([top, bottom, { ...top, item: 'Bottom', status: 'NO_FABRIC' }]);
    expect(rest).toEqual([]);
    expect([e.receivedMeters, e.usedMeters, e.leftMeters, e.average, e.piecesUsed, e.piecesLeft, e.spareMeters, e.actualPieces, e.width]).toEqual([100, 60, 40, 2.5, 24, 16, 0, 23, 'LARGE']);
    expect(estimateProblem(e)).toBeNull();
    expect(readEstimates(undefined)).toEqual([]);
  });
  it('says what is missing instead of guessing', () => {
    const problem = (over: object) => estimateProblem(readEstimates([{ ...top, estimatedConsumedPieces: null, estimatedRemainingPieces: null, ...over }])[0])?.key;
    expect(problem({ status: 'CATEGORY_NOT_SET' })).toMatch(/No category/);
    expect(problem({ status: 'WIDTH_NOT_SET' })).toMatch(/width is not set/);
    expect(problem({ status: 'RATE_NOT_SET' })).toMatch(/in this width/);
    expect(problem({ status: 'RATE_NOT_SET', item: 'Bottom' })).not.toMatch(/width/);
    expect(problem({ status: 'OVER_CONSUMED' })).toMatch(/More fabric/);
    expect(problem({ status: 'NEW_ONE', message: 'Ask the store.' })).toBe('Ask the store.');
  });
});

describe('Cutting on the live format', () => {
  const raw = { productCode: 'K-1', sizes: ['M'], parts: [], fullSets: { complete: 0, readyToSend: 0, sentToStitching: 0 } };
  it('finds the pieces that came back in the summary', () => {
    const summary = [
      { item: 'Top', size: 'M', received: 20, processed: 20, returnedReceived: 5, returnedRejected: 1, sentWithoutWork: 2 },
      { item: 'Dupatta', size: null, returnedReceived: 2, returnedRejected: 0, sentWithoutWork: 2 },
      { item: 'Bottom', size: 'M', received: 9, processed: 9 },
    ];
    expect(readCutting({ ...raw, summary })?.returned).toEqual([{ item: 'Top', size: 'M', max: 2 }]);
    expect(readCutting(raw)?.returned).toEqual([]);
  });
  it('carries the estimates', () => expect(readCutting({ ...raw, fabricEstimates: [top, bottom] })?.estimates).toHaveLength(1));
});

describe('width of received fabric', () => {
  it('goes with Top fabric in meters only', () => {
    const f = emptyReceiveForm('K-1');
    f.bundles.Top = { ...f.bundles.Top, quantity: '100', width: 'LARGE' };
    f.bundles.Bottom = { ...f.bundles.Bottom, quantity: '10', width: 'SMALL' };
    f.bundles.Dupatta = { ...f.bundles.Dupatta, quantity: '5', width: 'SMALL' };
    expect(validateReceive(f).data?.bundles).toEqual([
      { item: 'Top', unit: 'METERS', quantity: 100, fabricWidth: 'LARGE' },
      { item: 'Bottom', unit: 'METERS', quantity: 10 },
      { item: 'Dupatta', unit: 'METERS', quantity: 5 },
    ]);
  });
});

describe('pieces from the fabric in Cutting', () => {
  const estimate = (over: object = {}) =>
    readEstimates([{ item: 'Top', status: 'OK', totalReceivedMeters: 220, receivedByCuttingMeters: 190, consumedMeters: 60, remainingMeters: 160, averageConsumptionPerPiece: 2.5, estimatedConsumedPieces: 24, estimatedRemainingPieces: 64, ...over }])[0];
  it('counts whole pieces, without losing one to rounding', () => {
    expect([piecesFrom(190, 2.5), piecesFrom(61, 2.5), piecesFrom(7.2, 2.4), piecesFrom(1, 2.5)]).toEqual([76, 24, 3, 0]);
  });
  it('uses what Cutting received, not what is still in the store', () => {
    expect(cuttingPlan(estimate(), 190)).toEqual({ average: 2.5, pieces: 76, usedMeters: 60, leftMeters: 130, piecesLeft: 52 });
  });
  it('leaves out what went to stock, and never goes below 0', () => {
    expect(cuttingPlan(estimate({ remainingMeters: 0 }), 190)).toMatchObject({ leftMeters: 0, piecesLeft: 0 });
    expect(cuttingPlan(estimate({ consumedMeters: 200 }), 190)).toMatchObject({ leftMeters: 0, piecesLeft: 0 });
  });
  it('says nothing without an average', () => {
    expect(cuttingPlan(estimate({ status: 'RATE_NOT_SET', averageConsumptionPerPiece: null, estimatedConsumedPieces: null }), 190)).toBeNull();
  });
});
