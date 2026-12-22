'use client';

import { ITEMS } from '@/lib/constants';
import { TBody, TD, TH, THead, TR, Table } from '@/components/ui/table';
import { cn } from '@/lib/cn';
import { formatNumber } from '@/lib/format';
import { useT } from '@/lib/i18n';
import type { Overview } from '@/lib/types';
import { HEAD, Panel, TOTAL_ROW } from './panel';

/** Cutting has no sizes: parts cut per item, and the complete sets they make. */
export const CutSets = ({ parts, sets }: { parts: Overview['cutByPart']; sets: Overview['cutSets'] }) => {
  const t = useT();
  const rows = ITEMS.map((item) => {
    const own = parts.filter((p) => p.item === item && (p.cut + p.rejected > 0 || !p.isLining));
    const s = sets.find((x) => x.item === item);
    return { item, own, sets: s?.sets ?? 0, sent: s?.sent ?? 0 };
  }).filter((r) => r.sets > 0 || r.own.some((p) => p.cut + p.rejected > 0));

  const total = rows.reduce((a, r) => ({ sets: a.sets + r.sets, sent: a.sent + r.sent }), { sets: 0, sent: 0 });

  const describe = (p: (typeof parts)[number]) => {
    const name = p.isLining ? t('Lining') : t(p.part);
    let s = `${name} ${formatNumber(p.cut)}`;
    if (p.rejected > 0) s += ` (${t('{n} rejected', { n: formatNumber(p.rejected) })})`;
    if (p.isLining) s += `, ${t('for {n} styles', { n: p.stylesNeedingIt })}`;
    return s;
  };

  return (
    <Panel title={t('Cut sets')} note={t('A set needs one of each part')}>
      <Table label={t('Cut sets')}>
          <THead>
            <TR>
              <TH className={HEAD}>{t('Item and parts cut')}</TH>
              <TH className={cn(HEAD, 'text-right')}>{t('Sets')}</TH>
              <TH className={cn(HEAD, 'text-right')}>{t('Sent')}</TH>
              <TH className={cn(HEAD, 'text-right')}>{t('Not sent')}</TH>
            </TR>
          </THead>
          <TBody>
            {rows.length === 0 && (
              <TR>
                <TD colSpan={4} className="text-ink-muted">{t('Nothing cut yet')}</TD>
              </TR>
            )}
            {rows.map((r) => (
              <TR key={r.item}>
                <TD>
                  <p className="text-label text-ink">{t(r.item)}</p>
                  <p className="text-caption font-normal text-ink-muted">{r.own.map(describe).join(' · ')}</p>
                </TD>
                <TD className="tabular text-right">{formatNumber(r.sets)}</TD>
                <TD className="tabular text-right">{formatNumber(r.sent)}</TD>
                <TD className="tabular text-right font-semibold">{formatNumber(Math.max(0, r.sets - r.sent))}</TD>
              </TR>
            ))}
          </TBody>
          {rows.length > 0 && (
            <tfoot>
              <TR className={TOTAL_ROW}>
                <TD>{t('Total')}</TD>
                <TD className="tabular text-right">{formatNumber(total.sets)}</TD>
                <TD className="tabular text-right">{formatNumber(total.sent)}</TD>
                <TD className="tabular text-right">{formatNumber(Math.max(0, total.sets - total.sent))}</TD>
              </TR>
            </tfoot>
          )}
        </Table>
    </Panel>
  );
};
