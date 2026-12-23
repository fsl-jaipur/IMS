import { describe, expect, it } from 'vitest';
import { cuttingNote, finishingNote, piecesNote, readProductPage, type CuttingListed, type FinishingListed, type PiecesListed } from './product-lists';

const base = { productCode: 'K-1', imageUrl: null, receivedAt: '2026-12-21T05:00:00.000Z' };
const cutting: CuttingListed = { ...base, fabricNotYetReceived: true, complete: 84, readyToSend: 46, sentToStitching: 38, rejected: 2 };
const pieces: PiecesListed = { ...base, notYetReceived: 10, received: 100, notYetDone: 35, processed: 60, rejected: 5, transferred: 40, doneNotSent: 20 };
const finishing: FinishingListed = {
  ...base, notYetReceived: 6, received: 90, notYetDone: 8, packedReady: 80, rejected: 2, setsFormed: 25, bundlesReady: 4, bundlesCanPackNow: 1,
};
const page = (p: object) => ({ page: 1, pageSize: 100, total: 1, products: [p] });

describe('readProductPage', () => {
  it('reads each department list, also when nothing has reached the department', () => {
    expect(readProductPage('cutting', page(cutting))).toEqual({ total: 1, products: [cutting] });
    expect(readProductPage('job-work', page({ ...pieces, received: '100' }))?.products[0].received).toBe(100);
    expect(readProductPage('finishing', page(finishing))?.products).toEqual([finishing]);
    expect(readProductPage('stitching', { total: 0, products: [] })).toEqual({ total: 0, products: [] });
  });
  it('refuses a list it does not understand instead of showing zeros', () => {
    expect(readProductPage('cutting', null)).toBeNull();
    expect(readProductPage('cutting', { products: [] })).toBeNull();
    expect(readProductPage('cutting', page({ ...cutting, complete: null }))).toBeNull();
    expect(readProductPage('cutting', page({ ...cutting, fabricNotYetReceived: undefined }))).toBeNull();
    // Another department's row.
    expect(readProductPage('stitching', page(finishing))).toBeNull();
  });
});

describe('the line under each product', () => {
  it('says what the department has to do next', () => {
    expect(cuttingNote(cutting)).toEqual({ key: 'Material to receive' });
    expect(cuttingNote({ ...cutting, fabricNotYetReceived: false })).toEqual({ key: '{n} sets ready to send', vars: { n: 46 } });
    expect(cuttingNote({ ...cutting, fabricNotYetReceived: false, readyToSend: 0, sentToStitching: 84 })).toEqual({ key: '{n} sets sent', vars: { n: 84 } });
    expect(cuttingNote({ ...cutting, fabricNotYetReceived: false, readyToSend: 0, complete: 0 })).toEqual({ key: 'No full set yet' });
    expect(piecesNote(pieces).key).toBe('{n} pcs to receive');
    expect(piecesNote({ ...pieces, notYetReceived: 0 })).toEqual({ key: '{n} pcs ready to send', vars: { n: 20 } });
    expect(piecesNote({ ...pieces, notYetReceived: 0, doneNotSent: 0 })).toEqual({ key: '{n} pcs not done yet', vars: { n: 35 } });
    expect(piecesNote({ ...pieces, notYetReceived: 0, doneNotSent: 0, notYetDone: 0 })).toEqual({ key: '{n} pcs sent on', vars: { n: 40 } });
    expect(finishingNote({ ...finishing, notYetReceived: 0, notYetDone: 0 })).toEqual({ key: '{n} pcs packed', vars: { n: 80 } });
  });
});
