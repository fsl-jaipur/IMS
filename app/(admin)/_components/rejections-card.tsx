'use client';

import { CircleCheck } from 'lucide-react';
import { EmptyState } from '@/components/ui/empty-state';
import Link from 'next/link';
import { ProgressBar } from '@/components/ui/progress-bar';
import { TBody, TD, TH, THead, TR, Table } from '@/components/ui/table';
import { cn } from '@/lib/cn';
import { isRawMaterial, stageName } from '@/lib/dashboard';
import { formatDateTime, formatMeters, formatNumber } from '@/lib/format';
import { tn, useT } from '@/lib/i18n';
import { topReasons } from '@/lib/reports';
import type { Overview } from '@/lib/types';
import { HEAD, Panel } from './panel';

const LATEST = 5;

/** Rejected pieces by reason, and the latest entries. */
export const RejectionsCard = ({ overview }: { overview: Overview }) => {
  const t = useT();
  const { rejectionsByStage, recentRejections, fabric, totals } = overview;

  // The total counts pieces rejected in the departments, so raw material gets its own sentence.
  const stages = rejectionsByStage.filter((s) => s.pieces > 0 && !isRawMaterial(s.stage));
  const rawPieces = rejectionsByStage.find((s) => isRawMaterial(s.stage))?.pieces ?? fabric.rejectedPieces ?? 0;
  const raw = [
    rawPieces > 0 ? tn(t, rawPieces, '{n} piece', '{n} pieces') : '',
    fabric.rejectedMeters > 0 ? formatMeters(fabric.rejectedMeters) : '',
  ].filter(Boolean);

  const summary = [
    t('{n} pieces', { n: formatNumber(totals.totalRejected) }) +
      (stages.length > 0
        ? `: ${stages.map((s) => `${stageName(s.stage, t).toLowerCase()} ${formatNumber(s.pieces)}`).join(', ')}`
        : ''),
    raw.length > 0 ? t('Raw material: {what}', { what: raw.join(', ') }) : '',
  ]
    .filter(Boolean)
    .join('. ');

  // Same grouping as Reports, so "stain" and "Stain" are one reason on both screens.
  const reasons = topReasons(recentRejections.filter((r) => r.pieces && !isRawMaterial(r.stage)), Infinity);
  const maxReason = Math.max(1, ...reasons.map((r) => r.pieces));

  return (
    <Panel title={t('Rejections')} note={summary}>
      {recentRejections.length === 0 ? (
        <EmptyState icon={<CircleCheck size={20} strokeWidth={1.8} />} title={t('No rejections recorded.')} message={t('Rejected pieces and their reasons appear here.')} />
      ) : (
        <div className={cn('grid', reasons.length > 0 && 'lg:grid-cols-[minmax(0,1fr)_minmax(0,2fr)]')}>
          {reasons.length > 0 && (
            <div className="border-b border-border px-4 py-4 sm:px-6 lg:border-b-0 lg:border-r">
              <p className="mb-3 text-caption text-ink">{t('Pieces by reason')}</p>
              <ul className="flex flex-col gap-2">
                {reasons.map(({ reason, pieces: n }) => (
                  <li key={reason} className="grid grid-cols-[minmax(0,8rem)_minmax(0,1fr)_2rem] items-center gap-3 text-caption">
                    <span className="truncate font-normal text-ink">{reason}</span>
                    <ProgressBar size="sm" tone="danger" value={n} max={maxReason} label={t('{reason}: {n} pieces', { reason, n })} />
                    <span className="tabular font-semibold text-ink">{formatNumber(n)}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}
          <div className="min-w-0 overflow-x-auto">
            <Table label={t('Latest rejections')}>
              <THead>
                <TR>
                  <TH className={HEAD}>{t('Latest')}</TH>
                  <TH className={HEAD}>{t('Style')}</TH>
                  <TH className={HEAD}>{t('Piece')}</TH>
                  <TH className={cn(HEAD, 'text-right')}>{t('Pieces')}</TH>
                  <TH className={HEAD}>{t('Reason')}</TH>
                </TR>
              </THead>
              <TBody>
                {recentRejections.slice(0, LATEST).map((r, i) => {
                  const piece = [r.item ? t(r.item) : null, r.part && r.part !== r.item ? t(r.part).toLowerCase() : null, r.size ? t('size {size}', { size: r.size }) : null]
                    .filter(Boolean)
                    .join(', ');
                  return (
                    <TR key={`${r.at}-${i}`}>
                      <TD className="whitespace-nowrap">{formatDateTime(r.at)}</TD>
                      <TD className="text-label text-ink">{r.productCode}</TD>
                      <TD>
                        <p>{piece || (r.meters ? t('{m} m fabric', { m: formatNumber(r.meters) }) : '–')}</p>
                        <p className="text-caption font-normal text-ink-muted">
                          {[stageName(r.stage, t), r.worker].filter(Boolean).join(', ')}
                        </p>
                      </TD>
                      <TD className="tabular text-right">{r.pieces ? formatNumber(r.pieces) : '–'}</TD>
                      <TD>{r.reason}</TD>
                    </TR>
                  );
                })}
              </TBody>
            </Table>
            {recentRejections.length > LATEST && (
              <Link href="/reports?report=rejections" className="block border-t border-border px-4 py-3 text-label text-fabric-700 hover:bg-surface-50 sm:px-6">
                {t('See all {n} entries', { n: recentRejections.length })}
              </Link>
            )}
          </div>
        </div>
      )}
    </Panel>
  );
};
