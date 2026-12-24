'use client';

import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Card, CardHeader } from '@/components/ui/card';
import { TBody, TD, TH, THead, TR, Table } from '@/components/ui/table';
import { cn } from '@/lib/cn';
import { ITEMS, FABRICS, PARTS, STAGES } from '@/lib/constants';
import { formatReportDate } from '@/lib/format';
import { useT, type T } from '@/lib/i18n';
import { isNumberColumn } from '@/lib/reports';
import type { ReportColumn, ReportSection } from '@/lib/types';

/** Rows shown before "Show all". */
const FIRST_ROWS = 20;
const NUMBER = new Intl.NumberFormat('en-IN', { maximumFractionDigits: 2 });

/** The app's own words are translated; names, codes and reasons people typed stay as they are. */
const APP_WORDS = new Set<string>([...ITEMS, ...FABRICS, ...PARTS.map((p) => p.part), ...STAGES.map((s) => s.name), 'Raw material', 'In-House', 'Outsource', 'Pieces', 'Meters']);

export const cellText = (t: T, value: unknown, column: Pick<ReportColumn, 'type'>): string => {
  if (value === null || value === undefined || value === '') return '–';
  if (column.type === 'datetime' || column.type === 'date') return formatReportDate(String(value), column.type === 'datetime');
  if (typeof value === 'boolean') return t(value ? 'Yes' : 'No');
  if (typeof value === 'number' || (isNumberColumn(column as ReportColumn) && Number.isFinite(Number(value)))) {
    return `${NUMBER.format(Number(value))}${column.type === 'percent' ? '%' : ''}`;
  }
  const text = String(value);
  return APP_WORDS.has(text) ? t(text) : text;
};

/** One table of a report, drawn from the columns the backend describes. */
export const ReportSectionCard = ({ section }: { section: ReportSection }) => {
  const t = useT();
  const [all, setAll] = useState(false);
  const { columns, rows } = section;
  const total = section.total ?? rows.length;
  const shown = all ? rows : rows.slice(0, FIRST_ROWS);
  const title = t(section.title);

  return (
    <Card className="pb-2">
      <CardHeader
        title={title}
        subtitle={
          rows.length === 0
            ? undefined
            : total > rows.length
              ? t('{n} of {total} entries here. The Excel file has the rest.', { n: NUMBER.format(rows.length), total: NUMBER.format(total) })
              : rows.length === 1
                ? t('1 row')
                : t('{n} rows', { n: NUMBER.format(rows.length) })
        }
      />
      {rows.length === 0 ? (
        <p className="px-4 pb-4 pt-2 text-body text-ink-muted sm:px-6">{t('Nothing in this period.')}</p>
      ) : (
        <>
          <Table label={title} className="mt-2">
            <THead>
              <tr>
                {columns.map((c) => (
                  <TH key={c.key} className={cn(isNumberColumn(c) && 'text-right')}>
                    {t(c.label)}
                  </TH>
                ))}
              </tr>
            </THead>
            <TBody>
              {shown.map((row, i) => (
                <TR key={i}>
                  {columns.map((c, n) => {
                    const text = cellText(t, row[c.key], c);
                    return (
                      <TD
                        key={c.key}
                        className={cn(
                          isNumberColumn(c) ? 'tabular whitespace-nowrap text-right' : text.length > 30 ? 'min-w-48' : 'whitespace-nowrap',
                          n === 0 ? 'text-label text-ink' : text === '–' && 'text-ink-muted',
                        )}
                      >
                        {text}
                      </TD>
                    );
                  })}
                </TR>
              ))}
            </TBody>
          </Table>
          {rows.length > FIRST_ROWS && (
            <div className="border-t border-border px-4 py-3 sm:px-6">
              <Button size="sm" aria-expanded={all} onClick={() => setAll((x) => !x)}>
                {all ? t('Show fewer') : t('Show all {n}', { n: NUMBER.format(rows.length) })}
              </Button>
            </div>
          )}
        </>
      )}
    </Card>
  );
};
