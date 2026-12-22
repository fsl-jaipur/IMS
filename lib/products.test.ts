import { describe, expect, it } from 'vitest';
import { productFabrics } from './products';

describe('productFabrics', () => {
  it('uses the fabrics the backend sends, in screen order', () => {
    expect(productFabrics({ fabrics: ['Dupatta', 'Top Lining', 'Top'] })).toEqual(['Top', 'Top Lining', 'Dupatta']);
  });
  it('adds a lining fabric only where that component has lining', () => {
    expect(productFabrics({ items: ['Top', 'Bottom'], topHasLining: false, bottomHasLining: true })).toEqual([
      'Top',
      'Bottom',
      'Bottom Lining',
    ]);
    // Lining switched on but no Bottom: nothing to line.
    expect(productFabrics({ items: ['Top'], bottomHasLining: true })).toEqual(['Top']);
  });
  it('falls back to every component (no lining) on an older backend', () => {
    expect(productFabrics({})).toEqual(['Top', 'Bottom', 'Dupatta']);
  });
});
