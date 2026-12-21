import { ITEMS } from './constants';
import type { Item, ProductInfo, ProductSummary, SizeRow } from './types';

type WithComponents = Pick<ProductSummary | ProductInfo, 'items' | 'hasTop' | 'hasBottom' | 'hasDupatta'>;

/**
 * The components a product is made of, in Top / Bottom / Dupatta order.
 * Uses `items` when the backend sends it, else the hasTop / hasBottom / hasDupatta flags.
 * Null when the backend sends neither (an older backend), so callers can fall back to every item.
 */
export const productItems = (p: WithComponents): Item[] | null => {
  if (p.items && p.items.length > 0) return ITEMS.filter((i) => p.items!.includes(i));
  if (p.hasTop === undefined && p.hasBottom === undefined && p.hasDupatta === undefined) return null;
  return ITEMS.filter((i) => (i === 'Top' ? p.hasTop : i === 'Bottom' ? p.hasBottom : p.hasDupatta));
};

/** Sizes in the Admin's order (sortOrder, then name), as the Sizes page shows them. */
export const sortSizes = <S extends Pick<SizeRow, 'name' | 'sortOrder'>>(rows: S[]): S[] =>
  [...rows].sort(
    (a, b) =>
      (a.sortOrder ?? Number.MAX_SAFE_INTEGER) - (b.sortOrder ?? Number.MAX_SAFE_INTEGER) || a.name.localeCompare(b.name),
  );

