import { describe, expect, it } from 'vitest';
import {
  bundleAvailable,
  bundleUnit,
  emptyReceiveForm,
  rawMaterialRows,
  receiveFieldOrder,
  validateReceive,
  validateCuttingReceive,
  validateSendToCutting,
  type ReceiveFormValues,
} from './fabric';
import type { RawMaterialRow } from './types';

const form = (patch: (f: ReceiveFormValues) => void, code = 'K-1') => {
  const f = emptyReceiveForm(code);
  patch(f);
  return f;
};

describe('rawMaterialRows', () => {
  const cell = (state: RawMaterialRow['top']['state'], quantity = 0, unit: RawMaterialRow['top']['unit'] = 'METERS') => ({ state, quantity, unit });
  it("maps the backend's status and keeps only the product's own components", () => {
    const [row] = rawMaterialRows([
      {
        productCode: 'K-1',
        imageUrl: null,
        top: cell('RECEIVED', 100),
        bottom: cell('NOT_RECEIVED'),
        dupatta: cell('NOT_IN_PRODUCT'),
        status: 'PARTLY_RECEIVED',
      },
    ]);
    expect(row.status).toBe('Partly received');
    expect(row.items).toEqual(['Top', 'Bottom']);
    expect(row.cells.Top.quantity).toBe(100);
  });
  it('names PENDING as not received', () => {
    const [row] = rawMaterialRows([
      { productCode: 'K-2', imageUrl: null, top: cell('NOT_RECEIVED'), bottom: cell('NOT_RECEIVED'), dupatta: cell('NOT_RECEIVED'), status: 'PENDING' },
    ]);
    expect(row.status).toBe('Not received');
  });
});

describe('lining fabric', () => {
  it('receives Top Lining like any other bundle, with its own field id', () => {
    const r = validateReceive(
      form((f) => {
        f.bundles['Top Lining'] = { unit: 'PIECES', quantity: '1.5', bundleNumber: '' };
      }),
      ['Top', 'Top Lining'],
    );
    expect(r.errors?.bundles?.['Top Lining']?.quantity).toBe('Enter whole pieces, more than 0');
    expect(receiveFieldOrder(r.errors!, ['Top', 'Top Lining'])).toBe('receive-Top-Lining-quantity');
  });
  it('sends lining fabric to Cutting', () => {
    expect(validateSendToCutting({ 'Bottom Lining': '20' }, { 'Bottom Lining': { unit: 'METERS', available: 30 } }).data).toEqual([
      { item: 'Bottom Lining', quantity: 20 },
    ]);
  });
});

describe('validateCuttingReceive', () => {
  const balances = {
    Top: { unit: 'METERS' as const, notYetReceived: 95 },
    'Top Lining': { unit: 'PIECES' as const, notYetReceived: 10 },
  };
  it('accepts up to what is not received yet, with the unit', () => {
    expect(validateCuttingReceive({ Top: '95', 'Top Lining': '' }, balances).data).toEqual([{ item: 'Top', quantity: 95, unit: 'METERS' }]);
  });
  it('refuses more than was sent, and part pieces', () => {
    const r = validateCuttingReceive({ Top: '96', 'Top Lining': '2.5' }, balances);
    expect(r.errors?.items?.Top).toEqual({ key: 'Only {n} not received yet', vars: { n: 95 } });
    expect(r.errors?.items?.['Top Lining']?.key).toBe('Enter whole pieces, more than 0');
  });
  it('needs at least one line', () => {
    expect(validateCuttingReceive({}, balances).errors?.form?.key).toBe('Enter how much arrived for at least one fabric');
  });
});

describe('validateReceive', () => {
  it('needs a product and at least one bundle', () => {
    const r = validateReceive(emptyReceiveForm(''));
    expect(r.errors).toEqual({ productCode: 'Choose a product', form: 'Enter the quantity for at least one bundle' });
  });

  it('sends only the bundles that were filled in, each with its unit', () => {
    const r = validateReceive(
      form((f) => {
        f.bundles.Top.quantity = '120.5';
        f.bundles.Dupatta = { unit: 'PIECES', quantity: '80', bundleNumber: ' B-9 ' };
      }),
    );
    expect(r.data).toEqual({
      productCode: 'K-1',
      bundles: [
        { item: 'Top', unit: 'METERS', quantity: 120.5 },
        { item: 'Dupatta', unit: 'PIECES', quantity: 80, bundleNumber: 'B-9' },
      ],
    });
  });

  it('checks meters, whole pieces and the bundle number', () => {
    const r = validateReceive(
      form((f) => {
        f.bundles.Top.quantity = '0';
        f.bundles.Bottom = { unit: 'PIECES', quantity: '12.5', bundleNumber: '' };
        f.bundles.Dupatta = { unit: 'METERS', quantity: '', bundleNumber: 'B-1' };
      }),
    );
    expect(r.errors?.bundles).toEqual({
      Top: { quantity: 'Enter meters as a number more than 0 (up to 2 decimals)' },
      Bottom: { quantity: 'Enter whole pieces, more than 0' },
      Dupatta: { quantity: 'Enter the quantity received' },
    });
    expect(receiveFieldOrder(r.errors!)).toBe('receive-Top-quantity');
  });

  it("ignores components the product doesn't have", () => {
    const r = validateReceive(
      form((f) => {
        f.bundles.Top.quantity = '10';
        f.bundles.Dupatta.quantity = 'oops';
      }),
      ['Top', 'Bottom'],
    );
    expect(r.data?.bundles).toEqual([{ item: 'Top', unit: 'METERS', quantity: 10 }]);
  });

  it('focuses the first component the product has when nothing was entered', () => {
    const r = validateReceive(form(() => undefined), ['Bottom']);
    expect(receiveFieldOrder(r.errors!, ['Bottom'])).toBe('receive-Bottom-quantity');
  });
});

describe('bundle quantities', () => {
  it('uses the new quantity fields, and falls back to meters for an older backend', () => {
    expect(bundleAvailable({ unit: 'PIECES', receivedQuantity: 200, rejectedQuantity: 5, sentToCutting: 120, availableQuantity: 75, receivedMeters: 0, rejectedMeters: 0 })).toBe(75);
    expect(bundleAvailable({ receivedQuantity: 100, rejectedQuantity: 10, sentToCutting: 30, receivedMeters: 0, rejectedMeters: 0 })).toBe(60);
    expect(bundleAvailable({ receivedMeters: 100, rejectedMeters: 0, remainingMeters: 40 })).toBe(40);
    expect(bundleUnit({})).toBe('METERS');
    // A pieces bundle has 0 meters left; that must not count as nothing available.
    expect(bundleAvailable({ unit: 'PIECES', receivedQuantity: 10, receivedMeters: 0, rejectedMeters: 0, remainingMeters: 0 })).toBe(10);
  });
});

describe('validateSendToCutting', () => {
  const bundles = { Top: { unit: 'PIECES' as const, available: 120 }, Bottom: { unit: 'METERS' as const, available: 50.5 } };

  it('sends the filled lines', () => {
    expect(validateSendToCutting({ Top: '120', Bottom: '' }, bundles).data).toEqual([{ item: 'Top', quantity: 120 }]);
  });

  it('refuses more than is available, part pieces and empty forms', () => {
    expect(validateSendToCutting({ Top: '121', Bottom: '50.555' }, bundles).errors?.items).toEqual({
      Top: { key: 'Only {n} available', vars: { n: 120 } },
      Bottom: { key: 'Enter meters as a number more than 0 (up to 2 decimals)' },
    });
    expect(validateSendToCutting({ Top: '1.5' }, bundles).errors?.items?.Top?.key).toBe('Enter whole pieces, more than 0');
    expect(validateSendToCutting({}, bundles).errors?.form?.key).toBe('Enter how much to send for at least one component');
  });

  it('skips components with no bundle', () => {
    expect(validateSendToCutting({ Dupatta: '5' }, bundles).errors?.form).toBeDefined();
  });
});
