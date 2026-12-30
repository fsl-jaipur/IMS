import { z } from 'zod';
import { ITEMS } from '@/lib/constants';
import { PRODUCT_CODE_PATTERN } from '@/lib/logic';
import type { Item, Size } from '@/lib/types';

export const MAX_IMAGE_BYTES = 5 * 1024 * 1024;
export const IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp'];

export const MAX_NAME = 150;

export interface ProductFormValues {
  productCode: string;
  /** Optional; shown next to the Product ID. */
  productName: string;
  image: File | null;
  /** Components this product is made of (Top, Bottom, Dupatta). */
  items: Item[];
  /** Cutting also cuts a lining part for the Top / Bottom of this product. */
  hasTopLining: boolean;
  hasBottomLining: boolean;
  /** The Top has Kali panels; `kaliPerTop` (1–100) pieces go into one Top. */
  hasKali: boolean;
  kaliPerTop: string;
  /** Garment category codes, '' = not chosen. */
  topCategory: string;
  bottomCategory: string;
  /** Sizes the product comes in, from the Sizes list. */
  sizes: Size[];
}

export type ProductFormErrors = Partial<Record<'productCode' | 'image' | 'items' | 'kaliPerTop' | 'sizes', string>>;

/** Kali pieces per Top: a whole number from 1 to 100 (only checked when the product has Kali). */
export const checkKaliPerTop = (raw: string): string | undefined => {
  const v = raw.trim();
  if (!v) return 'Enter how many Kali pieces go into one Top';
  if (!/^\d+$/.test(v) || Number(v) < 1 || Number(v) > 100) return 'Use a whole number from 1 to 100';
  return undefined;
};

export const emptyProductForm = (): ProductFormValues => ({
  productCode: '',
  productName: '',
  image: null,
  items: [],
  hasTopLining: false,
  hasBottomLining: false,
  hasKali: false,
  kaliPerTop: '',
  topCategory: '',
  bottomCategory: '',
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
    productName: z.string().trim().max(MAX_NAME),
    image: imageSchema,
    items: z.array(z.enum(ITEMS as [Item, ...Item[]])).min(1, 'Choose at least one component'),
    hasTopLining: z.boolean(),
    hasBottomLining: z.boolean(),
    hasKali: z.boolean(),
    kaliPerTop: z.string(),
    topCategory: z.string(),
    bottomCategory: z.string(),
    sizes: z.array(z.string()).min(1, 'Choose at least one size'),
  }).superRefine((v, ctx) => {
    if (!v.hasKali) return;
    if (!v.items.includes('Top')) ctx.addIssue({ code: 'custom', path: ['kaliPerTop'], message: 'Kali needs a Top' });
    const e = checkKaliPerTop(v.kaliPerTop);
    if (e) ctx.addIssue({ code: 'custom', path: ['kaliPerTop'], message: e });
  });

export const imageSchema = z
  .custom<File | null>()
  .refine((f): f is File => f instanceof File, 'Choose a photo of the product')
  .refine((f) => !f || IMAGE_TYPES.includes(f.type), 'Use a JPG, PNG or WEBP image')
  .refine((f) => !f || f.size <= MAX_IMAGE_BYTES, 'The image must be 5 MB or smaller');

export interface ValidProduct {
  productCode: string;
  /** '' = none. */
  productName: string;
  image: File;
  items: Item[];
  hasTopLining: boolean;
  hasBottomLining: boolean;
  hasKali: boolean;
  /** Set when hasKali. */
  kaliPerTop?: number;
  topCategory: string;
  bottomCategory: string;
  sizes: Size[];
}

export const validateProduct = (
  values: ProductFormValues,
  takenCodes: Set<string>,
): { data: ValidProduct; errors: null } | { data: null; errors: ProductFormErrors } => {
  const result = productSchema(takenCodes).safeParse(values);
  if (result.success) {
    const { kaliPerTop, ...rest } = result.data;
    return { data: { ...rest, ...(rest.hasKali ? { kaliPerTop: Number(kaliPerTop) } : {}) } as ValidProduct, errors: null };
  }
  const errors: ProductFormErrors = {};
  for (const issue of result.error.issues) {
    const key = issue.path[0] as keyof ProductFormErrors;
    errors[key] ??= issue.message;
  }
  return { data: null, errors };
};

/** Order in which errors are checked, used to focus the first invalid field. */
export const PRODUCT_FIELD_ORDER: (keyof ProductFormErrors)[] = ['productCode', 'image', 'items', 'kaliPerTop', 'sizes'];
