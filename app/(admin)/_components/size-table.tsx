'use client';

import { ProgressBar } from '@/components/ui/progress-bar';
import { TBody, TD, TH, THead, TR, Table } from '@/components/ui/table';
import { cn } from '@/lib/cn';
import { formatNumber } from '@/lib/format';
import { useT } from '@/lib/i18n';
import type { Overview } from '@/lib/types';
import { HEAD, Panel, TOTAL_ROW } from './panel';

/** Sizes start in Stitching: pieces per size in each department, and packed. */
export const SizeTable = ({ rows }: { rows: Overview['bySize'] }) => {
  const t = useT();
  const sorted = [...rows.filter((r) => r.size !== null), ...rows.filter((r) => r.size === null)];
  const maxPacked = Math.max(1, ...rows.map((r) => r.packed));
  const sum = (k: 'inStitching' | 'inJobWork' | 'inFinishing' | 'packed') => rows.reduce((s, r) => s + r[k], 0);

  return (
    <Panel title={t('By size')} note={t('Pieces after cutting')}>
      <Table label={t('By size')}>
          <THead>
            <TR>
              <TH className={HEAD}>{t('Size')}</TH>
              <TH className={cn(HEAD, 'text-right')}>{t('Stitching')}</TH>
              <TH className={cn(HEAD, 'text-right')}>{t('Job Work')}</TH>
              <TH className={cn(HEAD, 'text-right')}>{t('Finishing')}</TH>
              <TH className={HEAD}>{t('Packed')}</TH>
            </TR>
          </THead>
          <TBody>
            {sorted.length === 0 && (
              <TR>
                <TD colSpan={5} className="text-ink-muted">{t('Sizes appear once Stitching gives pieces to tailors.')}</TD>
              </TR>
            )}
            {sorted.map((r) => {
              const unset = r.size === null;
              return (
                <TR key={r.size ?? 'none'}>
                  <TD className={cn('text-label', unset ? 'text-warning' : 'text-ink')}>{r.size ?? t('Not set')}</TD>
                  <TD className={cn('tabular text-right', unset && r.inStitching > 0 && 'font-semibold text-warning')}>{formatNumber(r.inStitching)}</TD>
                  <TD className="tabular text-right">{formatNumber(r.inJobWork)}</TD>
                  <TD className="tabular text-right">{formatNumber(r.inFinishing)}</TD>
                  <TD>
                    <div className="flex items-center gap-2">
                      <span className="tabular w-9 text-right">{formatNumber(r.packed)}</span>
                      {r.packed > 0 && (
                        <ProgressBar className="w-16" size="sm" tone="success" value={r.packed} max={maxPacked} label={t('{size}: {n} packed', { size: r.size ?? t('Not set'), n: formatNumber(r.packed) })} />
                      )}
                    </div>
                  </TD>
                </TR>
              );
            })}
          </TBody>
          {sorted.length > 0 && (
            <tfoot>
              <TR className={TOTAL_ROW}>
                <TD>{t('Total')}</TD>
                <TD className="tabular text-right">{formatNumber(sum('inStitching'))}</TD>
                <TD className="tabular text-right">{formatNumber(sum('inJobWork'))}</TD>
                <TD className="tabular text-right">{formatNumber(sum('inFinishing'))}</TD>
                <TD><span className="tabular inline-block w-9 text-right">{formatNumber(sum('packed'))}</span></TD>
              </TR>
            </tfoot>
          )}
        </Table>
    </Panel>
  );
};
