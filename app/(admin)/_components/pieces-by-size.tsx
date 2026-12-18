'use client';

import { Card, CardHeader } from '@/components/ui/card';
import { EmptyState } from '@/components/ui/empty-state';
import { TBody, TD, TH, THead, TR, Table } from '@/components/ui/table';
import { formatNumber } from '@/lib/format';
import { useT } from '@/lib/i18n';
import type { Overview } from '@/lib/types';
import { Ruler } from 'lucide-react';

/** Sizes start in Stitching: pieces per size in each department, and packed. */
export const PiecesBySize = ({ rows }: { rows: Overview['bySize'] }) => {
  const t = useT();
  return (
    <Card>
      <CardHeader title={t('Pieces by size')} subtitle={t('From Stitching on. Cutting has no sizes.')} />
      {rows.length === 0 ? (
        <EmptyState icon={<Ruler size={20} strokeWidth={1.8} />} title={t('No pieces in Stitching yet')} message={t('Sizes appear once Stitching gives pieces to tailors.')} />
      ) : (
        <Table label={t('Pieces by size')} className="mt-3 pb-2">
          <THead>
            <tr>
              <TH>{t('Size')}</TH>
              <TH className="text-right">{t('Stitching')}</TH>
              <TH className="text-right">{t('Job Work')}</TH>
              <TH className="text-right">{t('Finishing')}</TH>
              <TH className="text-right">{t('Packed')}</TH>
            </tr>
          </THead>
          <TBody>
            {rows.map((r) => (
              <TR key={r.size ?? 'none'}>
                <TD className="text-label">{r.size ?? <span className="font-normal text-ink-muted">{t('No size yet')}</span>}</TD>
                <TD className="tabular text-right">{formatNumber(r.inStitching)}</TD>
                <TD className="tabular text-right">{formatNumber(r.inJobWork)}</TD>
                <TD className="tabular text-right">{formatNumber(r.inFinishing)}</TD>
                <TD className="tabular text-right text-label">{formatNumber(r.packed)}</TD>
              </TR>
            ))}
          </TBody>
        </Table>
      )}
    </Card>
  );
};
