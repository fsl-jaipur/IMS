'use client';

import { CloudOff, PackageSearch, Plus, RefreshCw, Search } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { PageHeader } from '@/components/admin/page-header';
import { PageSkeleton } from '@/components/admin/page-skeleton';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Chip } from '@/components/ui/chip';
import { EmptyState } from '@/components/ui/empty-state';
import { Input } from '@/components/ui/field';
import { useApiData } from '@/hooks/use-api-data';
import { useHighlight } from '@/hooks/use-highlight';
import { api } from '@/lib/api';
import { useAuthStore } from '@/lib/auth-store';
import { PRODUCT_EDIT_ROLES } from '@/lib/constants';
import { t as tNow, tn, useT } from '@/lib/i18n';
import { toast } from '@/lib/toast-store';
import type { ProductSummary } from '@/lib/types';
import { ProductDetailsDrawer } from './product-details-drawer';
import { ProductDrawer } from './product-drawer';
import { ProductsTable, productStatus, type ProductStatus } from './products-table';

type StatusFilter = 'All' | ProductStatus;
const FILTERS: ProductStatus[] = ['Not cut yet', 'In production', 'Packed'];

export const ProductsView = () => {
  const role = useAuthStore((s) => s.user?.role);
  const canEdit = !!role && PRODUCT_EDIT_ROLES.includes(role);
  const t = useT();

  const { data, error, loading, reload } = useApiData(() => api.listProducts(), []);
  const [products, setProducts] = useState<ProductSummary[]>([]);
  useEffect(() => {
    if (data) setProducts(data.products);
  }, [data]);

  const [query, setQuery] = useState('');
  const [status, setStatus] = useState<StatusFilter>('All');
  const [addOpen, setAddOpen] = useState<{ open: boolean; key: number }>({ open: false, key: 0 });
  const [viewing, setViewing] = useState<string | null>(null);
  const [highlightCode, flash] = useHighlight();

  const openAdd = () => setAddOpen((d) => ({ open: true, key: d.key + 1 }));

  // "Add product" on the dashboard links here with ?add=1.
  useEffect(() => {
    if (canEdit && new URLSearchParams(window.location.search).get('add') === '1') {
      openAdd();
      window.history.replaceState(null, '', '/products');
    }
  }, [canEdit]);

  const takenCodes = useMemo(() => new Set(products.map((p) => p.productCode.toUpperCase())), [products]);

  const visible = useMemo(() => {
    const q = query.trim().toLowerCase();
    return products.filter(
      (p) => (status === 'All' || productStatus(p) === status) && (!q || p.productCode.toLowerCase().includes(q)),
    );
  }, [products, query, status]);

  const clearFilters = () => {
    setQuery('');
    setStatus('All');
  };

  const handleSaved = (product: ProductSummary) => {
    setProducts((list) => [product, ...list]);
    clearFilters();
    setAddOpen((d) => ({ ...d, open: false }));
    toast(() => tNow('{code} added', { code: product.productCode }));
    flash(product.productCode);
  };

  const handleImageChanged = (code: string, imageUrl: string) =>
    setProducts((list) => list.map((p) => (p.productCode === code ? { ...p, imageUrl } : p)));

  if (loading && !data) return <PageSkeleton />;

  const inProduction = products.filter((p) => productStatus(p) === 'In production').length;

  return (
    <>
      <PageHeader
        title={t('Products')}
        subtitle={`${tn(t, products.length, '{n} product', '{n} products')} · ${t('{n} in production', { n: inProduction })}`}
        actions={
          <>
            <div className="relative">
              <Search
                aria-hidden
                size={16}
                strokeWidth={1.8}
                className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-ink-muted"
              />
              <Input
                type="search"
                aria-label={t('Search products by Product ID')}
                placeholder={t('Search Product ID')}
                className="w-64 max-w-full pl-9"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
              />
            </div>
            {canEdit && (
              <Button variant="primary" onClick={openAdd}>
                <Plus aria-hidden size={16} strokeWidth={1.8} />
                {t('Add product')}
              </Button>
            )}
          </>
        }
      />

      {error && !data ? (
        <Card>
          <EmptyState
            icon={<CloudOff size={20} strokeWidth={1.8} />}
            title={t('Could not load products')}
            message={error}
            action={
              <Button onClick={reload}>
                <RefreshCw aria-hidden size={16} strokeWidth={1.8} />
                {t('Try again')}
              </Button>
            }
          />
        </Card>
      ) : (
        <>
          <div role="group" aria-label={t('Filter by status')} className="mb-4 flex flex-wrap gap-2">
            <Chip pressed={status === 'All'} onToggle={() => setStatus('All')} count={products.length}>
              {t('All')}
            </Chip>
            {FILTERS.map((s) => (
              <Chip
                key={s}
                pressed={status === s}
                onToggle={() => setStatus(status === s ? 'All' : s)}
                count={products.filter((p) => productStatus(p) === s).length}
              >
                {t(s)}
              </Chip>
            ))}
          </div>

          <Card>
            {visible.length > 0 ? (
              <ProductsTable products={visible} highlightCode={highlightCode} onView={(p) => setViewing(p.productCode)} />
            ) : products.length === 0 ? (
              <EmptyState
                icon={<PackageSearch size={20} strokeWidth={1.8} />}
                title={t('No products yet')}
                message={canEdit ? t('Add the first product with its Product ID and a photo.') : t('An admin or account manager adds products.')}
                action={canEdit ? <Button onClick={openAdd}>{t('Add product')}</Button> : undefined}
              />
            ) : (
              <EmptyState
                icon={<PackageSearch size={20} strokeWidth={1.8} />}
                title={t('No products match')}
                message={
                  query
                    ? status === 'All'
                      ? t('Nothing matches “{q}”.', { q: query.trim() })
                      : t('Nothing matches “{q}” in {status}.', { q: query.trim(), status: t(status) })
                    : t('No products in “{status}”.', { status: t(status) })
                }
                action={<Button onClick={clearFilters}>{t('Clear filters')}</Button>}
              />
            )}
          </Card>
        </>
      )}

      <ProductDrawer
        key={addOpen.key}
        open={addOpen.open}
        takenCodes={takenCodes}
        onClose={() => setAddOpen((d) => ({ ...d, open: false }))}
        onSaved={handleSaved}
      />

      <ProductDetailsDrawer
        open={viewing !== null}
        productCode={viewing}
        canEdit={canEdit}
        onClose={() => setViewing(null)}
        onImageChanged={handleImageChanged}
      />
    </>
  );
};
