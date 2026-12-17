'use client';

import { Card, CardHeader } from '@/components/ui/card';
import { ProgressBar } from '@/components/ui/progress-bar';
import { TBody, TD, TH, THead, TR, Table } from '@/components/ui/table';
import { SIZES } from '@/lib/constants';
import { formatNumber } from '@/lib/format';
import { tn, useT } from '@/lib/i18n';
import type { Overview } from '@/lib/types';

/** Pieces cut per size, split by Top / Bottom / Dupatta. Every size is listed, even with 0. */
export const CutBySize = ({ rows }: { rows: Overview['cutBySize'] }) => {
  const bySize = new Map(rows.map((r) => [r.size, r]));
  const max = Math.max(1, ...rows.map((r) => r.cut));
  const total = rows.reduce((sum, r) => sum + r.cut, 0);
  const t = useT();

  return (
    <Card>
      <CardHeader
        title={t('Cut by size')}
        subtitle={tn(t, total, '{n} good piece cut', '{n} good pieces cut', { n: formatNumber(total) })}
      />
      <Table label={t('Pieces cut by size')} className="mt-3 pb-2">
        <THead>
          <tr>
            <TH>{t('Size')}</TH>
            <TH className="text-right">{t('Top')}</TH>
            <TH className="text-right">{t('Bottom')}</TH>
            <TH className="text-right">{t('Dupatta')}</TH>
            <TH className="text-right">{t('Total')}</TH>
          </tr>
        </THead>
        <TBody>
          {SIZES.map((size) => {
            const r = bySize.get(size);
            const cut = r?.cut ?? 0;
            return (
              <TR key={size}>
                <TD className="text-label">
                  {size}
                  <ProgressBar className="mt-1.5 w-16" size="sm" tone="production" value={cut} max={max} label={t('{size}: {n} pieces cut', { size, n: formatNumber(cut) })} />
                </TD>
                <TD className="tabular text-right">{formatNumber(r?.top ?? 0)}</TD>
                <TD className="tabular text-right">{formatNumber(r?.bottom ?? 0)}</TD>
                <TD className="tabular text-right">{formatNumber(r?.dupatta ?? 0)}</TD>
                <TD className="tabular text-right text-label">
                  {formatNumber(cut)}
                  {(r?.rejected ?? 0) > 0 && (
                    <span className="block text-caption font-normal text-danger">{t('{n} rej.', { n: formatNumber(r!.rejected) })}</span>
                  )}
                </TD>
              </TR>
            );
          })}
        </TBody>
      </Table>
    </Card>
  );
};
