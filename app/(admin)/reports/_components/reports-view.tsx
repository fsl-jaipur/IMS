'use client';

import { useRouter } from 'next/navigation';
import { useEffect, useMemo, useState } from 'react';
import { PageHeader } from '@/components/admin/page-header';
import { useApiData } from '@/hooks/use-api-data';
import { api } from '@/lib/api';
import { useAuthStore } from '@/lib/auth-store';
import { cn } from '@/lib/cn';
import { DASHBOARD_ROLES } from '@/lib/constants';
import { useT } from '@/lib/i18n';
import { canSeeHistory, homeFor } from '@/lib/logic';
import { Loader } from '@/components/ui/loader';
import { HistoryReport } from './history-report';
import { RejectionsReport } from './rejections-report';

type Tab = 'rejections' | 'history';

const readParam = (name: string): string | null =>
  typeof window === 'undefined' ? null : new URLSearchParams(window.location.search).get(name);

/** Keeps the tab and product in the link, so a refresh or a shared link opens the same report. */
const writeParams = (params: Record<string, string | null>) => {
  const url = new URL(window.location.href);
  for (const [k, v] of Object.entries(params)) {
    if (v) url.searchParams.set(k, v);
    else url.searchParams.delete(k);
  }
  window.history.replaceState(null, '', url);
};

/**
 * Reports, Admin only: every rejection with its reason, and the full history of one product.
 * Managers have no reports; their own department's log is on their department screen.
 */
export const ReportsView = () => {
  const t = useT();
  const role = useAuthStore((s) => s.user?.role);
  const canSeeRejections = !!role && (role === 'ADMIN' || DASHBOARD_ROLES.includes(role));
  const showHistory = canSeeHistory(role);
  const router = useRouter();
  useEffect(() => {
    if (role && !canSeeRejections && !showHistory) router.replace(homeFor(role));
  }, [role, canSeeRejections, showHistory, router]);

  const [tab, setTab] = useState<Tab>('rejections');
  const [productCode, setProductCode] = useState<string | null>(null);

  useEffect(() => {
    const wanted = readParam('tab');
    setTab(showHistory && (wanted === 'history' || !canSeeRejections) ? 'history' : 'rejections');
    setProductCode(readParam('product'));
  }, [canSeeRejections, showHistory]);

  // Not for a login that is being sent away: only Admin (and Account manager) may read the full product list.
  const allowed = canSeeRejections || showHistory;
  const products = useApiData(() => (allowed ? api.listProducts() : Promise.resolve(null)), [allowed]);
  const codes = useMemo(
    () => (products.data?.products ?? []).map((p) => p.productCode).sort((a, b) => a.localeCompare(b, undefined, { numeric: true })),
    [products.data],
  );

  const chooseTab = (next: Tab) => {
    setTab(next);
    writeParams({ tab: next });
  };
  const chooseProduct = (code: string | null) => {
    setProductCode(code);
    writeParams({ product: code });
  };

  const tabs: { id: Tab; label: string }[] = [
    ...(canSeeRejections ? [{ id: 'rejections' as Tab, label: t('Rejections') }] : []),
    ...(showHistory ? [{ id: 'history' as Tab, label: t('Product history') }] : []),
  ];

  if (!canSeeRejections && !showHistory) return <Loader variant="page" />;

  return (
    <>
      <PageHeader
        title={t('Reports')}
        subtitle={
          canSeeRejections && showHistory
            ? t('Rejections and production history, filtered by product, department and date.')
            : showHistory
              ? t('Everything recorded on a product: who did what, when, and how many.')
              : t('Rejections, filtered by product, department and date.')
        }
      />

      {tabs.length > 1 && (
        <div role="tablist" aria-label={t('Reports')} className="mb-6 flex flex-wrap gap-2">
          {tabs.map((x) => {
            const selected = x.id === tab;
            return (
              <button
                key={x.id}
                type="button"
                role="tab"
                id={`report-tab-${x.id}`}
                aria-selected={selected}
                aria-controls="report-panel"
                onClick={() => chooseTab(x.id)}
                className={cn(
                  'inline-flex h-9 items-center rounded-pill border px-4 text-label transition-colors',
                  selected
                    ? 'border-production-700 bg-production-50 text-production-700'
                    : 'border-border-strong bg-surface-0 text-ink hover:bg-surface-100',
                )}
              >
                {x.label}
              </button>
            );
          })}
        </div>
      )}

      <div id="report-panel" role={tabs.length > 1 ? 'tabpanel' : undefined} aria-labelledby={tabs.length > 1 ? `report-tab-${tab}` : undefined}>
        {tab === 'rejections' && canSeeRejections ? (
          <RejectionsReport codes={codes} productCode={productCode} onProductChange={chooseProduct} />
        ) : showHistory ? (
          <HistoryReport
            codes={codes}
            productsLoading={products.loading}
            productsError={products.error}
            reloadProducts={products.reload}
            productCode={productCode}
            onProductChange={chooseProduct}
          />
        ) : null}
      </div>
    </>
  );
};
