'use client';

import { Plus } from 'lucide-react';
import { PageHeader } from '@/components/admin/page-header';
import { Button } from '@/components/ui/button';
import { formatLongDate, plural } from '@/lib/format';
import { toast } from '@/lib/toast-store';
import { ActiveBatches } from './active-batches';
import { AttentionList } from './attention-list';
import { BatchPicker } from './batch-picker';
import { DashboardStats } from './dashboard-stats';
import { FabricStock } from './fabric-stock';
import { ProductionFlow } from './production-flow';
import { useDashboardData } from './use-dashboard-data';

export const DashboardView = () => {
  const data = useDashboardData();
  const { batches, totals } = data;

  return (
    <>
      <PageHeader
        title="Production dashboard"
        subtitle={`${formatLongDate(new Date())} · ${batches.length} ${plural(batches.length, 'batch', 'batches')} in work across ${totals.lotsInWork} ${plural(totals.lotsInWork, 'lot')}`}
        actions={
          <>
            <BatchPicker batches={batches} />
            <Button variant="primary" onClick={() => toast('New production order is coming next')}>
              <Plus aria-hidden size={16} strokeWidth={1.8} />
              New production order
            </Button>
          </>
        }
      />

      <div className="flex flex-col gap-6">
        <DashboardStats totals={totals} />
        <ProductionFlow data={data} />
        <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_280px]">
          <ActiveBatches data={data} />
          <div className="grid min-w-0 content-start gap-6 md:grid-cols-2 xl:grid-cols-1">
            <AttentionList alerts={data.alerts} />
            <FabricStock lots={data.lots} />
          </div>
        </div>
      </div>
    </>
  );
};
