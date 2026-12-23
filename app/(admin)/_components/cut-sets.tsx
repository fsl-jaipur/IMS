'use client';

import { ITEMS } from '@/lib/constants';
import { TBody, TD, TH, THead, TR, Table } from '@/components/ui/table';
import { cn } from '@/lib/cn';
import { formatNumber } from '@/lib/format';
import { useT } from '@/lib/i18n';
import type { Overview } from '@/lib/types';
import { HEAD, Panel, TOTAL_ROW } from './panel';

/** Parts cut per item, how many of each item they complete, and the full sets (from the backend: items are never added up). */
export const CutSets = ({ parts, sets, full }: { parts: Overview['cutByPart']; sets: Overview['cutSets']; full: Overview['cutFullSets'] }) => {
  const t = useT();
  const rows = ITEMS.map((item) => {
    const own = parts.filter((p) => p.item === item && (p.cut + p.rejected > 0 || !p.isLining));
    const s = sets.find((x) => x.item === item);
    return { item, own, sets: s?.sets ?? 0, sent: s?.sent ?? 0 };
  }).filter((r) => r.sets > 0 || r.own.some((p) => p.cut + p.rejected > 0));

  const describe = (p: (typeof parts)[number]) => {
    const name = p.isLining ? t('Lining') : p.part === 'Kali' ? t('Kali (sets)') : t(p.part);
    let s = `${name} ${formatNumber(p.cut)}`;
    if (p.rejected > 0) s += ` (${t('{n} rejected', { n: formatNumber(p.rejected) })})`;
    if (p.isLining) s += `, ${t('for {n} styles', { n: p.stylesNeedingIt })}`;
    return s;
  };

  return (
    <Panel title={t('Cut sets')} note={t('A full set is 1 Top + 1 Bottom of the same size + 1 Dupatta')}>
      <Table label={t('Cut sets')}>
          <THead>
            <TR>
              <TH className={HEAD}>{t('Item and parts cut')}</TH>
              <TH className={cn(HEAD, 'text-right')}>{t('Complete')}</TH>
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
          {rows.length > 0 && full && (
            <tfoot>
              <TR className={TOTAL_ROW}>
                <TD>{t('Full sets')}</TD>
                <TD className="tabular text-right">{formatNumber(full.complete)}</TD>
                <TD className="tabular text-right">{formatNumber(full.sentToStitching)}</TD>
                <TD className="tabular text-right">{formatNumber(full.readyToSend)}</TD>
              </TR>
            </tfoot>
          )}
        </Table>
    </Panel>
  );
};
