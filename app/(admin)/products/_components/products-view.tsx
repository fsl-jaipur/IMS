'use client';

import { PackageSearch, Plus, Search } from 'lucide-react';
import { useMemo, useState } from 'react';
import { PageHeader } from '@/components/admin/page-header';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Chip } from '@/components/ui/chip';
import { EmptyState } from '@/components/ui/empty-state';
import { Input } from '@/components/ui/field';
import { useHighlight } from '@/hooks/use-highlight';
import { CATEGORY_FILTERS } from '@/lib/constants';
import { plural } from '@/lib/format';
import { useDataStore } from '@/lib/store';
import { toast } from '@/lib/toast-store';
import type { Product, ProductCategory } from '@/lib/types';
import { ProductDrawer } from './product-drawer';
import { ProductsTable } from './products-table';

type CategoryFilter = 'All' | ProductCategory;

export const ProductsView = () => {
  const products = useDataStore((s) => s.products);
  const addProduct = useDataStore((s) => s.addProduct);
  const updateProduct = useDataStore((s) => s.updateProduct);

  const [query, setQuery] = useState('');
  const [category, setCategory] = useState<CategoryFilter>('All');
  const [drawer, setDrawer] = useState<{ open: boolean; product: Product | null; key: number }>({
    open: false,
    product: null,
    key: 0,
  });
  const [highlightId, flash] = useHighlight();

  const activeCount = products.filter((p) => p.status === 'Active').length;

  const filters = useMemo(() => {
    const present = new Set(products.map((p) => p.category));
    const extra = (['Dupatta'] as ProductCategory[]).filter((c) => present.has(c));
    return [...CATEGORY_FILTERS, ...extra];
  }, [products]);

  const visible = useMemo(() => {
    const q = query.trim().toLowerCase();
    return products.filter(
      (p) =>
        (category === 'All' || p.category === category) &&
        (!q || p.name.toLowerCase().includes(q) || p.sku.toLowerCase().includes(q)),
    );
  }, [products, query, category]);

  const openDrawer = (product: Product | null) =>
    setDrawer((d) => ({ open: true, product, key: d.key + 1 }));
  const closeDrawer = () => setDrawer((d) => ({ ...d, open: false }));

  const clearFilters = () => {
    setQuery('');
    setCategory('All');
  };

  const handleSave = (product: Product, isNew: boolean) => {
    if (isNew) {
      addProduct(product);
      clearFilters();
      toast(`${product.name} added`);
    } else {
      updateProduct(product);
      toast(`${product.name} updated`);
    }
    closeDrawer();
    flash(product.id);
  };

  return (
    <>
      <PageHeader
        title="Products"
        subtitle={`${products.length} ${plural(products.length, 'product')} · ${activeCount} active for new orders`}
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
                aria-label="Search products by name or SKU"
                placeholder="Search name or SKU"
                className="w-64 max-w-full pl-9"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
              />
            </div>
            <Button variant="primary" onClick={() => openDrawer(null)}>
              <Plus aria-hidden size={16} strokeWidth={1.8} />
              Add product
            </Button>
          </>
        }
      />

      <div role="group" aria-label="Filter by category" className="mb-4 flex flex-wrap gap-2">
        <Chip pressed={category === 'All'} onToggle={() => setCategory('All')} count={products.length}>
          All
        </Chip>
        {filters.map((c) => (
          <Chip
            key={c}
            pressed={category === c}
            onToggle={() => setCategory(category === c ? 'All' : c)}
            count={products.filter((p) => p.category === c).length}
          >
            {c}
          </Chip>
        ))}
      </div>

      <Card>
        {visible.length > 0 ? (
          <ProductsTable products={visible} highlightId={highlightId} onEdit={openDrawer} />
        ) : (
          <EmptyState
            icon={<PackageSearch size={20} strokeWidth={1.8} />}
            title="No products match"
            message={
              query
                ? `Nothing matches “${query.trim()}”${category === 'All' ? '' : ` in ${category}`}.`
                : `There are no ${category} products yet.`
            }
            action={<Button onClick={clearFilters}>Clear filters</Button>}
          />
        )}
      </Card>

      <ProductDrawer
        key={drawer.key}
        open={drawer.open}
        product={drawer.product}
        products={products}
        onClose={closeDrawer}
        onSave={handleSave}
      />
    </>
  );
};
