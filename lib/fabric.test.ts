import { describe, expect, it } from 'vitest';
import { emptyReceiveForm, fabricRows, receiveFieldOrder, validateReceive, type ReceiveFormValues } from './fabric';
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
});

describe('validateReceive', () => {
  it('needs a product and at least one bundle', () => {
    const r = validateReceive(emptyReceiveForm(''));
    expect(r.errors).toEqual({ productCode: 'Choose a product', form: 'Enter the meters for at least one bundle' });
  });

  it('sends only the bundles that were filled in', () => {
    const r = validateReceive(
      form((f) => {
        f.bundles.Top.meters = '120.5';
        f.bundles.Dupatta = { meters: '80', bundleNumber: ' B-9 ' };
      }),
    );
    expect(r.data).toEqual({
      productCode: 'K-1',
      bundles: [
        { item: 'Top', meters: 120.5 },
        { item: 'Dupatta', meters: 80, bundleNumber: 'B-9' },
      ],
    });
  });

  it('checks the meters and the bundle number', () => {
    const r = validateReceive(
      form((f) => {
        f.bundles.Top.meters = '0';
        f.bundles.Bottom = { meters: '12.345', bundleNumber: '' };
        f.bundles.Dupatta = { meters: '', bundleNumber: 'B-1' };
      }),
    );
    expect(r.errors?.bundles).toEqual({
      Top: { meters: 'Enter meters as a number more than 0 (up to 2 decimals)' },
      Bottom: { meters: 'Enter meters as a number more than 0 (up to 2 decimals)' },
      Dupatta: { meters: 'Enter the meters received' },
    });
    expect(receiveFieldOrder(r.errors!)).toBe('receive-Top-meters');
  });

  it('never sends rejected meters', () => {
    const r = validateReceive(form((f) => (f.bundles.Top.meters = '5')));
    expect(r.data?.bundles).toEqual([{ item: 'Top', meters: 5 }]);
  });
});
