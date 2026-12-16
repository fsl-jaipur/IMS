import { StatCard } from '@/components/ui/stat-card';
import { formatNumber, plural } from '@/lib/format';
import type { Overview } from '@/lib/types';

interface DashboardStatsProps {
  overview: Overview;
  productCount: number;
  inWork: number;
}

export const DashboardStats = ({ overview, productCount, inWork }: DashboardStatsProps) => {
  const { totals, fabric } = overview;
  return (
    <section aria-label="Key figures" className="grid grid-cols-2 gap-4 md:grid-cols-3 xl:grid-cols-5">
      <StatCard
        tone="fabric"
        label="Fabric left"
        value={formatNumber(Math.round(fabric.remainingMeters))}
        unit="m"
        note={`${formatNumber(Math.round(fabric.receivedMeters))} m received · ${fabric.bundles} ${plural(fabric.bundles, 'bundle')}`}
      />
      <StatCard
        tone="production"
        label="Pieces cut"
        value={formatNumber(totals.totalCut)}
        unit="pcs"
        note={`${productCount} ${plural(productCount, 'product')} · ${inWork} in production`}
      />
      <StatCard
        tone="production"
        label="In production"
        value={formatNumber(totals.inProduction)}
        unit="pcs"
        note="Stitching, Hand Job and Finishing"
      />
      <StatCard tone="ok" label="Packed & ready" value={formatNumber(totals.packedReady)} unit="pcs" note="Finished and packed" />
      <StatCard
        tone="warn"
        label="Rejected"
        value={formatNumber(totals.totalRejected)}
        unit="pcs"
        note={fabric.rejectedMeters > 0 ? `+ ${formatNumber(fabric.rejectedMeters)} m fabric` : 'Every rejection has a reason'}
      />
    </section>
  );
};
