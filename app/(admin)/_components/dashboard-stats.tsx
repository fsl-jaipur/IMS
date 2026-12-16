import { StatCard } from '@/components/ui/stat-card';
import { formatNumber, plural } from '@/lib/format';
import type { DashboardData } from './use-dashboard-data';

export const DashboardStats = ({ totals }: { totals: DashboardData['totals'] }) => (
  <section aria-label="Key figures" className="grid grid-cols-2 gap-4 md:grid-cols-3 xl:grid-cols-5">
    <StatCard
      tone="fabric"
      label="Fabric in stock"
      value={formatNumber(totals.metersLeft)}
      unit="m"
      note={`${totals.lots} ${plural(totals.lots, 'lot')} · ${totals.rolls} ${plural(totals.rolls, 'roll')}`}
    />
    <StatCard
      tone="production"
      label="Active batches"
      value={formatNumber(totals.activeBatches)}
      note={`${totals.openOrders} open production ${plural(totals.openOrders, 'order')}`}
    />
    <StatCard
      tone="production"
      label="In production"
      value={formatNumber(totals.piecesInWork)}
      unit="pcs"
      note="Cutting to Set assembly"
    />
    <StatCard
      tone="ok"
      label="Sets ready"
      value={formatNumber(totals.finishedSets)}
      unit="sets"
      note="QC passed, every size present"
    />
    <StatCard
      tone="warn"
      label="Rework / rejected"
      value={`${formatNumber(totals.rework)} / ${formatNumber(totals.rejected)}`}
      unit="pcs"
      note="Rework goes back to Stitching"
    />
  </section>
);
