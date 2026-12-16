'use client';

import { Select } from '@/components/ui/field';
import type { ProductProgress } from '@/lib/types';

const ALL = 'all';

interface ProductPickerProps {
  products: ProductProgress[];
  value: string | null;
  onChange: (code: string | null) => void;
}

export const ProductPicker = ({ products, value, onChange }: ProductPickerProps) => (
  <div className="w-56 max-w-full">
    <label htmlFor="product-picker" className="sr-only">
      Show product
    </label>
    <Select
      id="product-picker"
      value={value ?? ALL}
      onChange={(e) => onChange(e.target.value === ALL ? null : e.target.value)}
    >
      <option value={ALL}>All products</option>
      {products.map((p) => (
        <option key={p.productCode} value={p.productCode}>
          {p.productCode}
        </option>
      ))}
    </Select>
  </div>
);
