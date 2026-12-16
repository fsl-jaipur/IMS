import { z } from 'zod';
import { PRODUCT_CODE_PATTERN } from '@/lib/logic';

export const MAX_IMAGE_BYTES = 5 * 1024 * 1024;
export const IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp'];

export interface ProductFormValues {
  productCode: string;
  image: File | null;
}

export type ProductFormErrors = Partial<Record<keyof ProductFormValues, string>>;

export const emptyProductForm = (): ProductFormValues => ({ productCode: '', image: null });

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
  });

export const imageSchema = z
  .custom<File | null>()
  .refine((f): f is File => f instanceof File, 'Choose a photo of the product')
  .refine((f) => !f || IMAGE_TYPES.includes(f.type), 'Use a JPG, PNG or WEBP image')
  .refine((f) => !f || f.size <= MAX_IMAGE_BYTES, 'The image must be 5 MB or smaller');

export const validateProduct = (
  values: ProductFormValues,
  takenCodes: Set<string>,
): { data: { productCode: string; image: File }; errors: null } | { data: null; errors: ProductFormErrors } => {
  const result = productSchema(takenCodes).safeParse(values);
  if (result.success) return { data: result.data as { productCode: string; image: File }, errors: null };
  const errors: ProductFormErrors = {};
  for (const issue of result.error.issues) {
    const key = issue.path[0] as keyof ProductFormValues;
    errors[key] ??= issue.message;
  }
  return { data: null, errors };
};

/** Order in which errors are checked, used to focus the first invalid field. */
export const PRODUCT_FIELD_ORDER: (keyof ProductFormValues)[] = ['productCode', 'image'];
