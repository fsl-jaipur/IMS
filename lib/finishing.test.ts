import { describe, expect, it } from 'vitest';
import { readFinishingSets, validateBundles, validateSets } from './finishing';

const size = (name: string, setsPossible: number) => ({
  size: name, finishedTop: 10, finishedBottom: 9, freeTop: 10, freeBottom: 9, setsPossible, setsFormed: 0, inBundles: 0, leftoverSets: 0,
});
/** Shape of a real answer of GET /finishing/:productCode/sets. */
const answer = (dupatta: object | null = { finished: 12, available: 12, usedInSets: 0 }) => ({
  productCode: 'K-1',
  bundleSizes: ['M', 'L'],
  sizes: [size('M', 9), size('L', 8)],
  dupatta,
  bundles: { ready: 2, canPackNow: 1, list: [] },
  totalSetsFormed: 0,
  totalLeftoverSets: 0,
});

describe('readFinishingSets', () => {
  it('reads sets per size, the free Dupattas and the bundles', () => {
    const d = readFinishingSets(answer())!;
    expect(d.sizes.map((s) => [s.size, s.finishedTop, s.setsPossible])).toEqual([['M', 10, 9], ['L', 10, 8]]);
    expect(d.dupatta).toEqual({ finished: 12, available: 12 });
    expect(d.bundles).toEqual({ ready: 2, canPackNow: 1 });
    expect(readFinishingSets(answer(null))!.dupatta).toBeNull();
  });
  it('refuses an answer it does not understand', () => {
    expect(readFinishingSets({})).toBeNull();
    expect(readFinishingSets({ ...answer(), sizes: [{ size: 'M' }] })).toBeNull();
    expect(readFinishingSets({ ...answer(), bundles: {} })).toBeNull();
  });
});

describe('validateSets', () => {
  const d = readFinishingSets(answer())!;
  it('sends only the sizes that were filled in', () => {
    expect(validateSets({ M: '9', L: '' }, d).entries).toEqual([{ size: 'M', quantity: 9 }]);
    expect(validateSets({}, d).errors).toEqual({ form: { key: 'Enter the sets to form' } });
  });
  it('stays within what is possible in each size', () => {
    expect(validateSets({ M: '10', L: '1.5' }, d).errors).toEqual({
      sizes: { M: { key: 'Only {n} sets can be formed', vars: { n: 9 } }, L: { key: 'Use whole numbers (0 or more)' } },
    });
  });
  it('shares the Dupattas between the sizes', () => {
    expect(validateSets({ M: '9', L: '8' }, d).errors?.form?.vars).toEqual({ n: 12 });
    // No Dupatta in the product: only the sizes count.
    expect(validateSets({ M: '9', L: '8' }, readFinishingSets(answer(null))!).entries).toHaveLength(2);
  });
});

describe('validateBundles', () => {
  it('packs no more than can be packed now', () => {
    expect(validateBundles('1', 1)).toEqual({ count: 1 });
    expect(validateBundles('2', 1).error).toEqual({ key: 'Only {n} bundles can be packed now', vars: { n: 1 } });
    expect(validateBundles('0', 1).error).toEqual({ key: 'Use whole numbers, more than 0' });
    expect(validateBundles('', 1).error).toEqual({ key: 'Enter the bundles to pack' });
  });
});
