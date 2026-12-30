import { describe, expect, it } from 'vitest';
import { checkKaliPerTop, emptyProductForm, validateProduct } from './product-form';

const image = new File(['x'], 'p.png', { type: 'image/png' });
const base = { ...emptyProductForm(), productCode: 'K-1', image, items: ['Top' as const], sizes: ['M'] };

describe('Kali on a product', () => {
  it('needs a whole number of pieces per Top from 1 to 100', () => {
    expect(checkKaliPerTop('')).toBe('Enter how many Kali pieces go into one Top');
    expect(checkKaliPerTop('0')).toBe('Use a whole number from 1 to 100');
    expect(checkKaliPerTop('101')).toBe('Use a whole number from 1 to 100');
    expect(checkKaliPerTop('2.5')).toBe('Use a whole number from 1 to 100');
    expect(checkKaliPerTop('16')).toBeUndefined();
  });
  it('sends kaliPerTop as a number only with Kali', () => {
    expect(validateProduct({ ...base, hasKali: true, kaliPerTop: '16' }, new Set()).data).toMatchObject({ hasKali: true, kaliPerTop: 16 });
    expect(validateProduct({ ...base, kaliPerTop: '16' }, new Set()).data?.kaliPerTop).toBeUndefined();
  });
  it('trims the optional product name', () => {
    expect(validateProduct({ ...base, productName: '  Floral set ' }, new Set()).data?.productName).toBe('Floral set');
    expect(validateProduct(base, new Set()).data?.productName).toBe('');
  });
  it('refuses Kali without a Top', () => {
    const r = validateProduct({ ...base, items: ['Bottom'], hasKali: true, kaliPerTop: '16' }, new Set());
    expect(r.errors?.kaliPerTop).toBe('Kali needs a Top');
  });
});
