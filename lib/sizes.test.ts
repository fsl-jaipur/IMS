import { describe, expect, it } from 'vitest';
import { HI } from './i18n/hi';
import { checkSizeName } from './sizes';

describe('checkSizeName', () => {
  const sizes = [
    { name: 'M', isActive: true },
    { name: 'S', isActive: false },
  ];
  it('accepts a new size and a hidden one again', () => {
    expect(checkSizeName(' 3xl ', sizes)).toBeNull();
    expect(checkSizeName('Free size', sizes)).toBeNull();
    expect(checkSizeName('s', sizes)).toBeNull();
  });
  it('refuses empty, long, odd characters and a size already shown', () => {
    expect(checkSizeName('  ', sizes)).toBe('Enter the size');
    expect(checkSizeName('ABCDEFGHIJK', sizes)).toBe('Keep the size under 10 characters');
    expect(checkSizeName('M/L', sizes)).toBe('A size can use letters, numbers, space, + and - only');
    expect(checkSizeName('m', sizes)).toBe('This size already exists');
  });
  it('has Hindi for every message', () => {
    const messages = ['', 'ABCDEFGHIJK', 'M/L', 'M'].map((n) => checkSizeName(n, sizes)!);
    expect(messages.filter((m) => !(m in HI))).toEqual([]);
  });
});
