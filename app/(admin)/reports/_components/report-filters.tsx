'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Field, Input, Select } from '@/components/ui/field';
import { useApiData } from '@/hooks/use-api-data';
import { api } from '@/lib/api';
import { STAGES } from '@/lib/constants';
import { useT } from '@/lib/i18n';
import { sortSizes } from '@/lib/products';
import { filtersOf, itemsFor, type FilterKey, type FilterValues } from '@/lib/reports';
import type { ReportInfo } from '@/lib/types';

interface Option {
  value: string;
  label: string;
}

const LABEL: Record<FilterKey, string> = {
  productCode: 'Product',
  department: 'Department',
  employeeId: 'Worker',
  companyName: 'Company',
  jobWorkTypeId: 'Type of work',
  item: 'Item',
  size: 'Size',
  reason: 'Reason',
};
const TYPING_MS = 400;

/** Free text: the report is asked again once typing stops, not on every letter. */
const TextFilter = ({ id, value, placeholder, onChange }: { id: string; value: string; placeholder: string; onChange: (v: string) => void }) => {
  const [text, setText] = useState(value);
  const sent = useRef(value);
  const latest = useRef(onChange);
  latest.current = onChange;
  // Cleared (or changed) from outside.
  useEffect(() => {
    if (value !== sent.current) {
      sent.current = value;
      setText(value);
    }
  }, [value]);
  useEffect(() => {
    const next = text.trim();
    if (next === sent.current) return;
    const timer = setTimeout(() => {
      sent.current = next;
      latest.current(next);
    }, TYPING_MS);
    return () => clearTimeout(timer);
  }, [text]);
  return <Input id={id} autoComplete="off" maxLength={100} placeholder={placeholder} value={text} onChange={(e) => setText(e.target.value)} />;
};

interface ReportFiltersProps {
  report: ReportInfo;
  values: FilterValues;
  onChange: (values: FilterValues) => void;
}

/** Only the filters this report takes. */
export const ReportFilters = ({ report, values, onChange }: ReportFiltersProps) => {
  const t = useT();
  const filters = filtersOf(report);
  const need = (f: FilterKey) => filters.includes(f);

  const products = useApiData(() => (need('productCode') ? api.listProducts() : Promise.resolve(null)), [need('productCode')]);
  const workers = useApiData(
    async () => (need('employeeId') ? (await Promise.all([api.listEmployees('TAILOR'), api.listEmployees('JOB_WORKER')])).flat() : null),
    [need('employeeId')],
  );
  const types = useApiData(() => (need('jobWorkTypeId') ? api.jobWorkTypes() : Promise.resolve(null)), [need('jobWorkTypeId')]);
  const sizes = useApiData(() => (need('size') ? api.listSizes() : Promise.resolve(null)), [need('size')]);

  const options: Partial<Record<FilterKey, { list: Option[]; error?: string | null }>> = useMemo(
    () => ({
      productCode: {
        list: (products.data?.products ?? [])
          .map((p) => ({ value: p.productCode, label: p.productCode }))
          .sort((a, b) => a.label.localeCompare(b.label, undefined, { numeric: true })),
        error: products.error,
      },
      department: { list: STAGES.map((s) => ({ value: s.code, label: t(s.name) })) },
      employeeId: {
        list: (workers.data ?? [])
          .map((w) => ({ value: String(w.employeeId), label: w.employeeCode ? `${w.employeeName} (${w.employeeCode})` : w.employeeName }))
          .sort((a, b) => a.label.localeCompare(b.label)),
        error: workers.error,
      },
      jobWorkTypeId: { list: (types.data ?? []).map((x) => ({ value: String(x.typeId), label: x.name })), error: types.error },
      item: { list: itemsFor(report.key).map((i) => ({ value: i, label: t(i) })) },
      size: { list: sortSizes(sizes.data ?? []).map((s) => ({ value: s.name, label: s.name })), error: sizes.error },
    }),
    [products.data, products.error, workers.data, workers.error, types.data, types.error, sizes.data, sizes.error, report.key, t],
  );

  if (filters.length === 0) return null;
  const set = (f: FilterKey, v: string) => {
    const next = { ...values };
    if (v) next[f] = v;
    else delete next[f];
    onChange(next);
  };
  const filtered = filters.some((f) => values[f]);

  return (
    <div className="grid grid-cols-2 items-end gap-3 sm:flex sm:flex-wrap sm:gap-4">
      {filters.map((f) => {
        const o = options[f];
        const value = values[f] ?? '';
        const id = `report-${f}`;
        return (
          <div key={f} className="min-w-0 sm:w-44">
            <Field id={id} label={t(LABEL[f])} error={o?.error ?? undefined}>
              {o ? (
                <Select id={id} value={value} onChange={(e) => set(f, e.target.value)}>
                  <option value="">{t('All')}</option>
                  {/* A value from the link that is not in the list still shows, so the filter never lies. */}
                  {value && !o.list.some((x) => x.value === value) && <option value={value}>{value}</option>}
                  {o.list.map((x) => (
                    <option key={x.value} value={x.value}>
                      {x.label}
                    </option>
                  ))}
                </Select>
              ) : (
                <TextFilter id={id} value={value} placeholder={t('Part of the name is enough')} onChange={(v) => set(f, v)} />
              )}
            </Field>
          </div>
        );
      })}
      {filtered && (
        <Button variant="ghost" onClick={() => onChange({})}>
          {t('Clear filters')}
        </Button>
      )}
    </div>
  );
};
