'use client';

import { Chip } from '@/components/ui/chip';
import { Select } from '@/components/ui/field';
import { useT } from '@/lib/i18n';
import { REPORT_DEPARTMENTS, type DeptFilter } from '@/lib/reports';

const ALL = 'all';

interface ProductSelectProps {
  id: string;
  codes: string[];
  value: string | null;
  onChange: (code: string | null) => void;
  /** Offer "All products" (Rejections) or ask to choose one (History). */
  allowAll: boolean;
}

export const ProductSelect = ({ id, codes, value, onChange, allowAll }: ProductSelectProps) => {
  const t = useT();
  // A product from the link that no longer exists still shows, so the select never lies about the filter.
  const options = value && !codes.includes(value) ? [value, ...codes] : codes;
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={id} className="text-label text-ink">
        {t('Product')}
      </label>
      <Select
        id={id}
        className="w-48 max-w-full"
        value={value ?? ALL}
        onChange={(e) => onChange(e.target.value === ALL ? null : e.target.value)}
      >
        {allowAll ? (
          <option value={ALL}>{t('All products')}</option>
        ) : (
          <option value={ALL} disabled>
            {t('Choose a product')}
          </option>
        )}
        {options.map((c) => (
          <option key={c} value={c}>
            {c}
          </option>
        ))}
      </Select>
    </div>
  );
};

interface DepartmentChipsProps {
  value: DeptFilter;
  onChange: (dept: DeptFilter) => void;
  counts: Record<DeptFilter, number>;
}

export const DepartmentChips = ({ value, onChange, counts }: DepartmentChipsProps) => {
  const t = useT();
  return (
    <div role="group" aria-label={t('Filter by department')} className="flex flex-wrap gap-2">
      {['All', ...REPORT_DEPARTMENTS].map((d) => (
        <Chip key={d} pressed={value === d} onToggle={() => onChange(value === d && d !== 'All' ? 'All' : d)} count={counts[d] ?? 0}>
          {t(d)}
        </Chip>
      ))}
    </div>
  );
};
