import { describe, expect, it } from 'vitest';
import {
  bundleAvailable,
  bundleUnit,
  emptyReceiveForm,
  fabricRows,
  receiveFieldOrder,
  validateReceive,
  validateSendToCutting,
  type ReceiveFormValues,
} from './fabric';
import type { OverviewBundle, ProductProgress } from './types';

const product = (code: string): ProductProgress => ({
  productCode: code,
  imageUrl: null,
  receivedAt: '2026-12-01T00:00:00Z',
  cut: 0,
  inStitching: 0,
  inJobWork: 0,
  inFinishing: 0,
  rejected: 0,
  packedReady: 0,
  lastUpdate: null,
});
const bundle = (code: string, item: OverviewBundle['item'], over: Partial<OverviewBundle> = {}): OverviewBundle => ({
  productCode: code,
  item,
  bundleNumber: null,
  receivedMeters: 100,
  rejectedMeters: 0,
  usedMeters: 0,
  remainingMeters: 100,
  receivedAt: '2026-12-02T00:00:00Z',
  ...over,
});

const form = (patch: (f: ReceiveFormValues) => void, code = 'K-1') => {
  const f = emptyReceiveForm(code);
  patch(f);
  return f;
};

describe('fabricRows', () => {
  it('groups bundles per product and works out the status', () => {
    const rows = fabricRows(
      [product('K-1'), product('K-2'), product('K-3')],
      [
        bundle('K-1', 'Top'),
        bundle('K-1', 'Bottom', { receivedMeters: 50.5, rejectedMeters: 0.5, remainingMeters: 50 }),
        bundle('K-1', 'Dupatta'),
        bundle('K-2', 'Top', { usedMeters: 90, remainingMeters: 10 }),
      ],
    );
    expect(rows.map((r) => r.status)).toEqual(['Fully received', 'Partly received', 'Not received']);
    expect(rows[0].receivedMeters).toBe(250.5);
    expect(rows[0].remainingMeters).toBe(250);
    expect(rows[1].low).toBe(true);
    expect(rows[0].low).toBe(false);
    expect(rows[2].bundles).toEqual({});
  });

  it("only expects bundles for the product's own components", () => {
    const [row] = fabricRows([{ ...product('K-4'), items: ['Top', 'Bottom'] }], [bundle('K-4', 'Top'), bundle('K-4', 'Bottom')]);
    expect(row.status).toBe('Fully received');
    expect(row.items).toEqual(['Top', 'Bottom']);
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
