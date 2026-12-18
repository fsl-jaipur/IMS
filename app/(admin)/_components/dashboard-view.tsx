'use client';

import { CloudOff, Plus, RefreshCw } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useEffect } from 'react';
import { PageHeader } from '@/components/admin/page-header';
import { PageSkeleton } from '@/components/admin/page-skeleton';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { EmptyState } from '@/components/ui/empty-state';
import { useAuthStore } from '@/lib/auth-store';
import { formatLongDate } from '@/lib/format';
import { tn, useT } from '@/lib/i18n';
import { canSeeDashboard, homeFor } from '@/lib/logic';
import { AttentionList } from './attention-list';
import { CutByPart } from './cut-by-part';
import { DashboardStats } from './dashboard-stats';
import { FabricStock } from './fabric-stock';
import { PiecesBySize } from './pieces-by-size';
import { ProductPicker } from './product-picker';
import { ProductionFlow } from './production-flow';
import { ProductsInProduction } from './products-in-production';
import { useDashboardData } from './use-dashboard-data';
import { WorkersCard } from './workers-card';

export const DashboardView = () => {
  const role = useAuthStore((s) => s.user?.role);
  const router = useRouter();
  const allowed = canSeeDashboard(role);

  // Department managers have no dashboard access in the backend: send them to their home screen.
  useEffect(() => {
    if (role && !allowed) router.replace(homeFor(role));
  }, [role, allowed, router]);

  if (!allowed) return <PageSkeleton />;
  return <Dashboard />;
};

const Dashboard = () => {
  const data = useDashboardData();
  const router = useRouter();
  const t = useT();
  const { all, focus, derived, loading, error, live } = data;

  if (loading && !all) return <PageSkeleton />;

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
              <Button onClick={data.reload}>
                <RefreshCw aria-hidden size={16} strokeWidth={1.8} />
                {t('Try again')}
              </Button>
            }
          />
        </Card>
      </>
    );
  }

  const inWork = all.products.filter((p) => p.cut > 0 && p.cut > p.packedReady).length;

  return (
    <>
      <PageHeader
        title={t('Production dashboard')}
        subtitle={
          <span className="inline-flex flex-wrap items-center gap-2">
            {formatLongDate(new Date())} ·{' '}
            {tn(t, all.products.length, '{n} product, {w} in production', '{n} products, {w} in production', { w: inWork })}
            <Badge tone={live ? 'ok' : 'muted'}>{live ? t('Live') : t('Not live')}</Badge>
          </span>
        }
        actions={
          <>
            <ProductPicker products={all.products} value={data.selectedCode} onChange={data.select} />
            <Button variant="primary" onClick={() => router.push('/products?add=1')}>
              <Plus aria-hidden size={16} strokeWidth={1.8} />
              {t('Add product')}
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
        <DashboardStats overview={focus} productCount={data.selectedCode ? 1 : all.products.length} inWork={inWork} />
        <ProductionFlow overview={focus} selected={derived.selected} inTransitPieces={derived.inTransitPieces} />
        {/* Side column only on very wide screens: the tables need the room (Hindi labels are longer). */}
        <div className="grid gap-6 2xl:grid-cols-[minmax(0,1fr)_340px]">
          <div className="flex min-w-0 flex-col gap-6">
            <ProductsInProduction products={all.products} selectedCode={data.selectedCode} onSelect={data.select} />
            <div className="grid min-w-0 gap-6 xl:grid-cols-2">
              <CutByPart parts={focus.cutByPart ?? []} sets={focus.cutSets ?? []} />
              <div className="flex min-w-0 flex-col gap-6">
                <PiecesBySize rows={focus.bySize ?? []} />
                <WorkersCard tailors={focus.tailors} jobWork={focus.jobWorkWorkers} />
              </div>
            </div>
          </div>
          <div className="grid min-w-0 content-start gap-6 md:grid-cols-2 2xl:grid-cols-1">
            <AttentionList alerts={derived.alerts} selectedCode={data.selectedCode} onSelect={data.select} />
            <FabricStock fabric={focus.fabric} bundles={focus.bundles} />
          </div>
        </div>
      </div>
    </>
  );
};
