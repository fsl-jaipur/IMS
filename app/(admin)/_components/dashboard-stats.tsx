'use client';

import { StatCard } from '@/components/ui/stat-card';
import { formatNumber } from '@/lib/format';
import { tn, useT } from '@/lib/i18n';
import type { Overview } from '@/lib/types';

interface DashboardStatsProps {
  overview: Overview;
  productCount: number;
  inWork: number;
}

export const DashboardStats = ({ overview, productCount, inWork }: DashboardStatsProps) => {
  const { totals, fabric } = overview;
  const t = useT();
  const m = t('m');
  const pcs = t('pcs');
  return (
    <section aria-label={t('Key figures')} className="grid grid-cols-2 gap-4 md:grid-cols-3 xl:grid-cols-5">
      <StatCard
        tone="fabric"
        label={t('Fabric left')}
        value={formatNumber(Math.round(fabric.remainingMeters))}
        unit={m}
        note={`${t('{m} m received', { m: formatNumber(Math.round(fabric.receivedMeters)) })} · ${tn(t, fabric.bundles, '{n} bundle', '{n} bundles')}`}
      />
      <StatCard
        tone="production"
        label={t('Sets cut')}
        value={formatNumber(totals.totalCut)}
        unit={t('sets')}
        note={`${tn(t, productCount, '{n} product', '{n} products')} · ${t('{n} in production', { n: inWork })}`}
      />
      <StatCard
        tone="production"
        label={t('In production')}
        value={formatNumber(totals.inProduction)}
        unit={pcs}
        note={t('Stitching, Job Work and Finishing')}
      />
      <StatCard
        tone="ok"
        label={t('Packed & ready')}
        value={formatNumber(totals.packedReady)}
        unit={pcs}
        note={t('Finished and packed')}
      />
      <StatCard
        tone="warn"
        label={t('Rejected')}
        value={formatNumber(totals.totalRejected)}
        unit={pcs}
        note={
          fabric.rejectedMeters > 0
            ? t('+ {m} m fabric', { m: formatNumber(fabric.rejectedMeters) })
            : t('Every rejection has a reason')
        }
      />
    </section>
  );
};
