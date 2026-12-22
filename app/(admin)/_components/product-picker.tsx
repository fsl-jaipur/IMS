'use client';

import { Select } from '@/components/ui/field';
import { useT } from '@/lib/i18n';
import type { ProductProgress } from '@/lib/types';

const ALL = 'all';

interface ProductPickerProps {
  products: ProductProgress[];
  value: string | null;
  onChange: (code: string | null) => void;
}

export const ProductPicker = ({ products, value, onChange }: ProductPickerProps) => {
  const t = useT();
  return (
  <div className="flex max-w-full items-center gap-2">
    <label htmlFor="product-picker" className="shrink-0 text-label text-ink">
      {t('Style')}
    </label>
    <div className="w-48 max-w-full">
    <Select
      id="product-picker"
      value={value ?? ALL}
      onChange={(e) => onChange(e.target.value === ALL ? null : e.target.value)}
    >
      <option value={ALL}>{t('All styles')}</option>
      {products.map((p) => (
        <option key={p.productCode} value={p.productCode}>
          {p.productCode}
        </option>
      ))}
    </Select>
    </div>
  </div>
  );
};
