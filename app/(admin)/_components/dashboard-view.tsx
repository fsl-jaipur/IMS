'use client';

import { CloudOff, RefreshCw } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { PageHeader } from '@/components/admin/page-header';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { EmptyState } from '@/components/ui/empty-state';
import { useAuthStore } from '@/lib/auth-store';
import { formatLongDate, formatTime } from '@/lib/format';
import { tn, useT } from '@/lib/i18n';
import { canSeeDashboard, homeFor } from '@/lib/logic';
import { buildAttention } from '@/lib/dashboard';
import { AttentionList } from './attention-list';
import { CutSets } from './cut-sets';
import { FabricLeft } from './fabric-left';
import { FlowOverview } from './flow-overview';
import { ProductPicker } from './product-picker';
import { RejectionsCard } from './rejections-card';
import { SizeTable } from './size-table';
import { StylesTable } from './styles-table';
import { useDashboardData } from './use-dashboard-data';
import { WorkersTable } from './workers-table';
import { Loader } from '@/components/ui/loader';

export const DashboardView = () => {
  const role = useAuthStore((s) => s.user?.role);
  const router = useRouter();
  const allowed = canSeeDashboard(role);

  // The dashboard is for Admins: every manager goes to their own department.
  useEffect(() => {
    if (role && !allowed) router.replace(homeFor(role));
  }, [role, allowed, router]);

  if (!allowed) return <Loader variant="page" />;
  return <Dashboard />;
};

const Dashboard = () => {
  const data = useDashboardData();
  const router = useRouter();
  const t = useT();
  const { all, focus, derived, loading, error, live } = data;
  const [retrying, setRetrying] = useState(false);
  const retry = async () => {
    setRetrying(true);
    try {
      await data.reload();
    } finally {
      setRetrying(false);
    }
  };

  // Still loading: the whole list, or the product just picked (its numbers are not in yet).
  if (loading && (!all || !focus || !derived)) return <Loader variant="page" />;

  if (!all || !focus || !derived) {
    return (
      <>
        <PageHeader title={t('Production dashboard')} subtitle={formatLongDate(new Date())} />
        <Card>
          <EmptyState
            icon={<CloudOff size={20} strokeWidth={1.8} />}
            title={t('Could not load the dashboard')}
            message={error ?? t('The backend did not answer.')}
            action={
              <Button onClick={() => void retry()} loading={retrying}>
                {!retrying && <RefreshCw aria-hidden size={16} strokeWidth={1.8} />}
                {t('Try again')}
              </Button>
            }
          />
        </Card>
      </>
    );
  }

  const attention = buildAttention(focus, t);

  return (
    <>
      <PageHeader
        title={t('Production dashboard')}
        subtitle={
          <span className="inline-flex flex-wrap items-center gap-2">
            {formatLongDate(new Date())} · {t('updated {time}', { time: formatTime(focus.generatedAt) })}
            {live && <Badge tone="ok">{t('Live')}</Badge>}
          </span>
        }
        actions={
          <>
            <ProductPicker products={all.products} value={data.selectedCode} onChange={data.select} />
            <Button onClick={() => void retry()} loading={retrying}>
              {!retrying && <RefreshCw aria-hidden size={16} strokeWidth={1.8} />}
              {t('Refresh')}
            </Button>
          </>
        }
      />

      {error && (
        <p role="status" className="mb-4 rounded-md bg-warning-50 px-4 py-2 text-label text-warning">
          {t('Showing the last numbers loaded.')} {error}
        </p>
      )}

      <div className="flex flex-col gap-6">
        <FlowOverview overview={focus} />

        <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,1fr)_340px]">
          <StylesTable overview={all} selectedCode={data.selectedCode} onSelect={data.select} />
          <AttentionList items={attention} selectedCode={data.selectedCode} onSelect={data.select} />
        </div>

        <div className="grid items-start gap-6 xl:grid-cols-2">
          <CutSets parts={focus.cutByPart ?? []} sets={focus.cutSets ?? []} full={focus.cutFullSets} />
          <SizeTable rows={focus.bySize ?? []} />
        </div>

        <div className="grid items-start gap-6 xl:grid-cols-2">
          <WorkersTable tailors={focus.tailors} jobWork={focus.jobWorkWorkers} />
          <FabricLeft fabric={focus.fabric} bundles={focus.bundles} products={all.products} />
        </div>

        <RejectionsCard overview={focus} />
      </div>
    </>
  );
};
