import { describe, expect, it } from 'vitest';
import { batchProgress, buildAlerts, completeSets, suggestSku, uncoveredStages } from './logic';
import { createSeed } from './seed';

describe('completeSets', () => {
  it('is the smallest count across sizes', () => {
    expect(completeSets({ S: 30, M: 28, L: 31, XL: 40, XXL: 16 })).toBe(16);
  });

  it('is 0 when a chosen size has no pieces', () => {
    expect(completeSets({ S: 10, M: 10 }, ['S', 'M', 'L'])).toBe(0);
  });

  it('ignores sizes that are not in the set', () => {
    expect(completeSets({ S: 4, M: 6, '3XL': 0 }, ['S', 'M'])).toBe(4);
  });

  it('is 0 for an empty set', () => {
    expect(completeSets({})).toBe(0);
  });
});

describe('batchProgress', () => {
  const { batches } = createSeed();
  const byId = (id: string) => batches.find((b) => b.id === id)!;

  it('is 0 for a batch that is not cut yet', () => {
    expect(batchProgress(byId('B-2412-03'), 4)).toBe(0);
  });

  it('weights later stages and finished sets more', () => {
    expect(batchProgress(byId('B-2412-02'), 5)).toBe(25);
    expect(batchProgress(byId('B-2412-01'), 5)).toBe(65);
  });

  it('is capped at 100', () => {
    const b = { ...byId('B-2411-07'), finishedSets: 500 };
    expect(batchProgress(b, 5)).toBe(100);
  });
});

describe('buildAlerts', () => {
  it('builds blocked, rework, low stock and uncut alerts, most severe first', () => {
    const alerts = buildAlerts(createSeed());
    expect(alerts.map((a) => a.id)).toEqual([
      'blocked-B-2411-07',
      'rework-B-2412-01',
      'low-LC0998',
      'uncut-B-2412-03',
    ]);
    expect(alerts[0].detail).toContain('XXL short by 12 pieces');
  });

  it('returns nothing when all is well', () => {
    expect(buildAlerts({ batches: [], products: [], lots: [] })).toEqual([]);
  });
});

describe('suggestSku', () => {
  const existing = createSeed().products.map((p) => p.sku);

  it('uses the category prefix and the next running number', () => {
    expect(suggestSku('Printed angrakha kurti', 'Kurti', existing)).toBe('KT-PAR-08');
  });

  it('drops generic words and pads from the first word', () => {
    expect(suggestSku('Sharara set', 'Kurta set', existing)).toBe('KS-SHR-02');
  });

  it('starts at 01 in an empty category', () => {
    expect(suggestSku('Bandhani dupatta', 'Dupatta', existing)).toBe('DP-BDN-01');
  });

  it('never returns a SKU that exists', () => {
    expect(suggestSku('Mirror work', 'Kurti', ['KT-MWX-01'])).not.toBe('KT-MWX-01');
  });
});

describe('uncoveredStages', () => {
  it('ignores the Production manager', () => {
    const { managers } = createSeed();
    const withoutRamesh = managers.filter((m) => m.name !== 'Ramesh Kumawat');
    expect(uncoveredStages(managers)).toEqual([]);
    expect(uncoveredStages(withoutRamesh)).toEqual(['Cutting']);
  });
});
