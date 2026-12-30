'use client';

import { ArchiveRestore, CloudOff, PackageSearch, Plus, RefreshCw, Ruler, Search } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useEffect, useMemo, useState } from 'react';
import { PageHeader } from '@/components/admin/page-header';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Chip } from '@/components/ui/chip';
import { EmptyState } from '@/components/ui/empty-state';
import { Input } from '@/components/ui/field';
import { useApiData } from '@/hooks/use-api-data';
import { useHighlight } from '@/hooks/use-highlight';
import { api, errorMessage } from '@/lib/api';
import { useAuthStore } from '@/lib/auth-store';
import { PRODUCT_EDIT_ROLES } from '@/lib/constants';
import { t as tNow, tn, useT } from '@/lib/i18n';
import { toast } from '@/lib/toast-store';
import type { Item, ProductSummary, Size } from '@/lib/types';
import { ProductDetailsDrawer } from './product-details-drawer';
import { ProductDrawer } from './product-drawer';
import { ProductsTable, productStatus, type ProductStatus } from './products-table';
import { Loader } from '@/components/ui/loader';

type StatusFilter = 'All' | ProductStatus;
const FILTERS: ProductStatus[] = ['Not cut yet', 'In production', 'Packed'];

const matches = (p: ProductSummary, q: string) => !q || [p.productCode, p.productName ?? ''].some((x) => x.toLowerCase().includes(q));

export const ProductsView = () => {
  const role = useAuthStore((s) => s.user?.role);
  const canEdit = !!role && PRODUCT_EDIT_ROLES.includes(role);
  const isAdmin = role === 'ADMIN';
  const t = useT();

  const { data, error, loading, reload } = useApiData(() => api.listProducts(), []);
  // null until loaded, and when the backend does not have them: the forms then leave the category out.
  const { data: categories, error: categoriesError } = useApiData(() => api.garmentCategories(), []);
  const router = useRouter();
  const [products, setProducts] = useState<ProductSummary[]>([]);
  useEffect(() => {
    if (data) setProducts(data.products);
  }, [data]);

  const [query, setQuery] = useState('');
  const [status, setStatus] = useState<StatusFilter>('All');
  const [addOpen, setAddOpen] = useState<{ open: boolean; key: number }>({ open: false, key: 0 });
  const [viewing, setViewing] = useState<string | null>(null);
  const [highlightCode, flash] = useHighlight();

  // Admin only: the products an Admin deleted, loaded when that view is opened.
  const [showDeleted, setShowDeleted] = useState(false);
  const deleted = useApiData(
    () => (isAdmin && showDeleted ? api.listProducts(undefined, 'deleted') : Promise.resolve(null)),
    [isAdmin, showDeleted],
  );
  const [restoring, setRestoring] = useState<string | null>(null);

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
      (p) => (status === 'All' || productStatus(p) === status) && matches(p, q),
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

  const handleDetailsChanged = (code: string, saved: { productName: string | null; items: Item[]; sizes: Size[] }) =>
    setProducts((list) => list.map((p) => (p.productCode === code ? { ...p, ...saved } : p)));

  const restore = async (code: string) => {
    setRestoring(code);
    try {
      await api.restoreProduct(code);
      await Promise.all([reload(), showDeleted ? deleted.reload() : Promise.resolve()]);
      toast(() => tNow('{code} restored', { code }));
      flash(code);
    } catch (err) {
      toast(() => errorMessage(err));
    } finally {
      setRestoring(null);
    }
  };

  const handleDeleted = (code: string) => {
    setViewing(null);
    setProducts((list) => list.filter((p) => p.productCode !== code));
    toast(() => tNow('{code} deleted', { code }), {
      duration: 10000,
      action: { label: () => tNow('Undo'), onClick: () => void restore(code) },
    });
  };

  if (loading && !data) return <Loader variant="page" />;

  const inProduction = products.filter((p) => productStatus(p) === 'In production').length;

  return (
    <>
      <PageHeader
        title={t('Products')}
        stretchActions
        subtitle={`${tn(t, products.length, '{n} product', '{n} products')} · ${t('{n} in production', { n: inProduction })}`}
        actions={
          <>
            <div className="relative min-w-0 flex-1 sm:flex-none">
              <Search
                aria-hidden
                size={16}
                strokeWidth={1.8}
                className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-ink-muted"
              />
              <Input
                type="search"
                aria-label={t('Search by Product ID or name')}
                placeholder={t('Product ID or name')}
                className="w-full pl-9 sm:w-64"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
              />
            </div>
            {isAdmin && categories && (
              <Button className="order-last sm:order-none" onClick={() => router.push('/products/categories')}>
                <Ruler aria-hidden size={16} strokeWidth={1.8} />
                {t('Garment categories')}
              </Button>
            )}
            {canEdit && (
              <Button variant="primary" className="shrink-0" onClick={openAdd}>
                <Plus aria-hidden size={16} strokeWidth={1.8} />
                <span className="sm:hidden">{t('Add')}</span>
                <span className="hidden sm:inline">{t('Add product')}</span>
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
          <div
            role="group"
            aria-label={t('Filter by status')}
            className="scrollbar-none -mx-4 mb-3 flex gap-1.5 overflow-x-auto px-4 sm:mx-0 sm:mb-4 sm:flex-wrap sm:gap-2 sm:overflow-visible sm:px-0"
          >
            <Chip
              pressed={!showDeleted && status === 'All'}
              onToggle={() => {
                setShowDeleted(false);
                setStatus('All');
              }}
              count={products.length}
            >
              {t('All')}
            </Chip>
            {FILTERS.map((s) => (
              <Chip
                key={s}
                pressed={!showDeleted && status === s}
                onToggle={() => {
                  setShowDeleted(false);
                  setStatus(status === s && !showDeleted ? 'All' : s);
                }}
                count={products.filter((p) => productStatus(p) === s).length}
              >
                {t(s)}
              </Chip>
            ))}
            {isAdmin && (
              <Chip tone="production" pressed={showDeleted} onToggle={() => setShowDeleted((v) => !v)}>
                {t('Deleted')}
              </Chip>
            )}
          </div>

          {showDeleted ? (
            <Card>
              {deleted.loading ? (
                <Loader className="h-40 rounded-md bg-surface-100" />
              ) : deleted.error ? (
                <EmptyState
                  icon={<CloudOff size={20} strokeWidth={1.8} />}
                  title={t('Could not load deleted products')}
                  message={deleted.error}
                  action={<Button onClick={() => void deleted.reload()}>{t('Try again')}</Button>}
                />
              ) : (deleted.data?.products ?? []).length === 0 ? (
                <EmptyState
                  icon={<ArchiveRestore size={20} strokeWidth={1.8} />}
                  title={t('No deleted products')}
                  message={t('Products an admin deletes show here and can be restored.')}
                />
              ) : (
                <ProductsTable
                  products={(deleted.data?.products ?? []).filter((p) => matches(p, query.trim().toLowerCase()))}
                  highlightCode={null}
                  restoring={restoring}
                  onRestore={(p) => void restore(p.productCode)}
                />
              )}
            </Card>
          ) : (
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
          )}
        </>
      )}

      <ProductDrawer
        categories={categories}
        categoriesError={categoriesError}
        key={addOpen.key}
        open={addOpen.open}
        takenCodes={takenCodes}
        onClose={() => setAddOpen((d) => ({ ...d, open: false }))}
        onSaved={handleSaved}
      />

      <ProductDetailsDrawer
        categories={categories}
        categoriesError={categoriesError}
        open={viewing !== null}
        productCode={viewing}
        canEdit={canEdit}
        canDelete={isAdmin}
        onClose={() => setViewing(null)}
        onImageChanged={handleImageChanged}
        onDetailsChanged={handleDetailsChanged}
        onDeleted={handleDeleted}
      />
    </>
  );
};
