'use client';

import { Card } from '@/components/ui/card';
import { Select } from '@/components/ui/field';
import { cn } from '@/lib/cn';
import { useT } from '@/lib/i18n';
import { groupReports } from '@/lib/reports';
import type { ReportInfo } from '@/lib/types';

interface ReportListProps {
  reports: ReportInfo[];
  selected: string;
  onSelect: (key: string) => void;
}

/** The reports, grouped. A list on the left on large screens, a dropdown above the report on small ones. */
export const ReportList = ({ reports, selected, onSelect }: ReportListProps) => {
  const t = useT();
  const groups = groupReports(reports);
  return (
    <>
      <div className="flex flex-col gap-1.5 lg:hidden">
        <label htmlFor="report-choice" className="text-label text-ink">
          {t('Report')}
        </label>
        <Select id="report-choice" value={selected} onChange={(e) => onSelect(e.target.value)}>
          {groups.map((g) => (
            <optgroup key={g.title} label={t(g.title)}>
              {g.reports.map((r) => (
                <option key={r.key} value={r.key}>
                  {t(r.title)}
                </option>
              ))}
            </optgroup>
          ))}
        </Select>
      </div>

      <Card className="hidden self-start p-3 lg:block">
        <nav aria-label={t('Reports')} className="flex flex-col gap-4">
          {groups.map((g) => (
            <div key={g.title}>
              <h2 className="px-3 pb-1 text-caption text-ink-muted">{t(g.title)}</h2>
              <ul>
                {g.reports.map((r) => (
                  <li key={r.key}>
                    <button
                      type="button"
                      aria-current={r.key === selected ? 'true' : undefined}
                      onClick={() => onSelect(r.key)}
                      className={cn(
                        'w-full rounded-md px-3 py-2 text-left text-label transition-colors',
                        r.key === selected ? 'bg-fabric-50 text-fabric-700' : 'text-ink hover:bg-surface-100',
                      )}
                    >
                      {t(r.title)}
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </nav>
      </Card>
    </>
  );
};
