import { z } from 'zod';
import { DEFAULT_METERS_PER_PIECE, DEFAULT_SIZES, DEFAULT_STAGES, SIZES, STAGES } from '@/lib/constants';
import type { Product, ProductCategory, Size, Stage } from '@/lib/types';

export interface ProductFormValues {
  name: string;
  sku: string;
  category: ProductCategory;
  fabric: string;
  metersPerPiece: string;
  sizes: Size[];
  stages: Stage[];
  notes: string;
  draft: boolean;
}

export type ProductFormErrors = Partial<Record<keyof ProductFormValues, string>>;

export const emptyProductForm = (): ProductFormValues => ({
  name: '',
  sku: '',
  category: 'Kurti',
  fabric: '',
  metersPerPiece: String(DEFAULT_METERS_PER_PIECE),
  sizes: [...DEFAULT_SIZES],
  stages: [...DEFAULT_STAGES],
  notes: '',
  draft: false,
});

export const productToForm = (p: Product): ProductFormValues => ({
  name: p.name,
  sku: p.sku,
  category: p.category,
  fabric: p.fabric,
  metersPerPiece: String(p.metersPerPiece),
  sizes: [...p.sizes],
  stages: [...p.stages],
  notes: p.notes ?? '',
  draft: p.status === 'Draft',
});

const productSchema = (takenSkus: Set<string>) =>
  z.object({
    name: z.string().trim().min(1, 'Enter a product name').max(80, 'Keep the name under 80 characters'),
    sku: z
      .string()
      .trim()
      .toUpperCase()
      .max(20, 'Keep the SKU under 20 characters')
      .regex(/^[A-Z0-9-]*$/, 'Use letters, numbers and hyphens only')
      .refine((sku) => !takenSkus.has(sku), 'Another product already uses this SKU'),
    category: z.enum(['Kurti', 'Kurta set', 'Palazzo set', 'Dupatta']),
    fabric: z.string().trim().min(1, 'Enter the fabric').max(60, 'Keep the fabric under 60 characters'),
    metersPerPiece: z.coerce
      .number({ invalid_type_error: 'Enter meters as a number' })
      .gt(0, 'Enter more than 0 m')
      .max(20, 'Enter 20 m or less'),
    sizes: z.array(z.enum(SIZES as [Size, ...Size[]])).min(2, 'Choose at least 2 sizes for a set'),
    stages: z.array(z.enum(STAGES as [Stage, ...Stage[]])),
    notes: z.string().max(500, 'Keep notes under 500 characters'),
    draft: z.boolean(),
  });

export type ParsedProduct = z.infer<ReturnType<typeof productSchema>>;

export const validateProduct = (
  values: ProductFormValues,
  takenSkus: Set<string>,
): { data: ParsedProduct; errors: null } | { data: null; errors: ProductFormErrors } => {
  const result = productSchema(takenSkus).safeParse(values);
  if (result.success) return { data: result.data, errors: null };
  const errors: ProductFormErrors = {};
  for (const issue of result.error.issues) {
    const key = issue.path[0] as keyof ProductFormValues;
    errors[key] ??= issue.message;
  }
  return { data: null, errors };
};

/** Order in which errors are checked, used to focus the first invalid field. */
export const PRODUCT_FIELD_ORDER: (keyof ProductFormValues)[] = [
  'name',
  'sku',
  'category',
  'fabric',
  'metersPerPiece',
  'sizes',
  'stages',
  'notes',
];
