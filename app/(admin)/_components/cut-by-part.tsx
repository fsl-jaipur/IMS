'use client';

import { Card, CardHeader } from '@/components/ui/card';
import { TBody, TD, TH, THead, TR, Table } from '@/components/ui/table';
import { ITEMS } from '@/lib/constants';
import { cn } from '@/lib/cn';
import { formatNumber } from '@/lib/format';
import { tn, useT } from '@/lib/i18n';
import type { Overview } from '@/lib/types';

/**
 * Cutting has no sizes: parts cut per item, and the complete sets they make.
 * A part with fewer pieces than the others is what holds the sets back.
 */
export const CutByPart = ({ parts, sets }: { parts: Overview['cutByPart']; sets: Overview['cutSets'] }) => {
  const t = useT();
  const totalSets = sets.reduce((s, r) => s + r.sets, 0);
  const setsOf = new Map(sets.map((r) => [r.item, r]));

  return (
    <Card>
      <CardHeader
        title={t('Cutting: parts and sets')}
        subtitle={tn(t, totalSets, '{n} complete set cut', '{n} complete sets cut', { n: formatNumber(totalSets) })}
      />
      <Table label={t('Parts cut and complete sets')} className="mt-3 pb-2">
        <THead>
          <tr>
            <TH>{t('Part')}</TH>
            <TH className="text-right">{t('Cut')}</TH>
            <TH className="text-right">{t('Rejected')}</TH>
          </tr>
        </THead>
        {totalSets === 0 && parts.every((p) => p.cut + p.rejected === 0) && (
          <TBody>
            <TR>
              <TD colSpan={3} className="text-ink-muted">
                {t('Nothing cut yet')}
              </TD>
            </TR>
          </TBody>
        )}
        {ITEMS.map((item) => {
          const own = parts.filter((p) => p.item === item);
          const s = setsOf.get(item);
          if (!s?.sets && own.every((p) => p.cut + p.rejected === 0)) return null;
          const fewest = own.length ? Math.min(...own.filter((p) => !p.isLining || p.stylesNeedingIt > 0).map((p) => p.cut)) : 0;
          const most = own.length ? Math.max(...own.map((p) => p.cut)) : 0;
          return (
            <TBody key={item}>
              <TR className="bg-surface-50">
                <TD className="text-label text-ink">{t(item)}</TD>
                <TD className="tabular text-right text-label" colSpan={2}>
                  {tn(t, s?.sets ?? 0, '{n} complete set', '{n} complete sets', { n: formatNumber(s?.sets ?? 0) })}
                  {(s?.ready ?? 0) > 0 && (
                    <span className="block text-caption font-normal text-ink-muted">{t('{n} ready to send', { n: formatNumber(s!.ready) })}</span>
                  )}
                </TD>
              </TR>
              {own.map((p) => {
                const short = most > fewest && p.cut === fewest && (!p.isLining || p.stylesNeedingIt > 0);
                return (
                  <TR key={p.part}>
                    <TD className="pl-8">
                      {t(p.part)}
                      {short && <span className="block text-caption text-warning">{t('Fewest cut')}</span>}
                    </TD>
                    <TD className={cn('tabular text-right', short && 'font-semibold text-warning')}>{formatNumber(p.cut)}</TD>
                    <TD className={cn('tabular text-right', p.rejected > 0 && 'text-danger')}>{formatNumber(p.rejected)}</TD>
                  </TR>
                );
              })}
            </TBody>
          );
        })}
      </Table>
    </Card>
  );
};
