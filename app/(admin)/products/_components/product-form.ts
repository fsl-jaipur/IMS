import { z } from 'zod';
import { ITEMS } from '@/lib/constants';
import { PRODUCT_CODE_PATTERN } from '@/lib/logic';
import type { Item, Size } from '@/lib/types';

export const MAX_IMAGE_BYTES = 5 * 1024 * 1024;
export const IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp'];

export interface ProductFormValues {
  productCode: string;
  image: File | null;
  /** Components this product is made of (Top, Bottom, Dupatta). */
  items: Item[];
  /** Cutting also cuts a lining part for the Top / Bottom of this product. */
  topHasLining: boolean;
  bottomHasLining: boolean;
  /** Sizes the product comes in, from the Sizes list. */
  sizes: Size[];
}

export type ProductFormErrors = Partial<Record<'productCode' | 'image' | 'items' | 'sizes', string>>;

export const emptyProductForm = (): ProductFormValues => ({
  productCode: '',
  image: null,
  items: [],
  topHasLining: false,
  bottomHasLining: false,
  sizes: [],
});

/** Same rules as the backend, so most mistakes are caught before upload. */
const productSchema = (takenCodes: Set<string>) =>
  z.object({
    productCode: z
      .string()
      .trim()
      .min(1, 'Enter the Product ID')
      .max(50, 'Keep the Product ID under 50 characters')
      .regex(PRODUCT_CODE_PATTERN, 'Use letters, numbers, - and _ only (no spaces)')
      .refine((code) => !takenCodes.has(code.toUpperCase()), 'This Product ID is already registered'),
    image: imageSchema,
    items: z.array(z.enum(ITEMS as [Item, ...Item[]])).min(1, 'Choose at least one component'),
    topHasLining: z.boolean(),
    bottomHasLining: z.boolean(),
    sizes: z.array(z.string()).min(1, 'Choose at least one size'),
  });

export const imageSchema = z
  .custom<File | null>()
  .refine((f): f is File => f instanceof File, 'Choose a photo of the product')
  .refine((f) => !f || IMAGE_TYPES.includes(f.type), 'Use a JPG, PNG or WEBP image')
  .refine((f) => !f || f.size <= MAX_IMAGE_BYTES, 'The image must be 5 MB or smaller');

export interface ValidProduct {
  productCode: string;
  image: File;
  items: Item[];
  topHasLining: boolean;
  bottomHasLining: boolean;
  sizes: Size[];
}

export const validateProduct = (
  values: ProductFormValues,
  takenCodes: Set<string>,
): { data: ValidProduct; errors: null } | { data: null; errors: ProductFormErrors } => {
  const result = productSchema(takenCodes).safeParse(values);
  if (result.success) return { data: result.data as ValidProduct, errors: null };
  const errors: ProductFormErrors = {};
  for (const issue of result.error.issues) {
    const key = issue.path[0] as keyof ProductFormErrors;
    errors[key] ??= issue.message;
  }
  return { data: null, errors };
};

/** Order in which errors are checked, used to focus the first invalid field. */
export const PRODUCT_FIELD_ORDER: (keyof ProductFormErrors)[] = ['productCode', 'image', 'items', 'sizes'];
