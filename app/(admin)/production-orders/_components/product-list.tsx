'use client';

import { Search } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { Card } from '@/components/ui/card';
import { Input } from '@/components/ui/field';
import { ProductImage } from '@/components/ui/product-image';
import { cn } from '@/lib/cn';
import { useT } from '@/lib/i18n';
import type { ListedProduct } from '@/lib/product-lists';
import { Loader } from '@/components/ui/loader';

/** Product from the URL (?product=K-101), so a refresh, a tab change or a shared link opens the same product. */
const readProductParam = () =>
  typeof window === 'undefined' ? null : new URLSearchParams(window.location.search).get('product');

/** The selected product, kept in the URL. Starts on the URL's product, else the newest one. */
export const useSelectedProduct = (products: ListedProduct[] | undefined) => {
  const [code, setCode] = useState<string | null>(null);
  useEffect(() => {
    if (code || !products) return;
    const fromUrl = readProductParam();
    setCode(products.find((p) => p.productCode === fromUrl)?.productCode ?? products[0]?.productCode ?? null);
  }, [products, code]);

  const choose = (next: string) => {
    setCode(next);
    const url = new URL(window.location.href);
    url.searchParams.set('product', next);
    window.history.replaceState(null, '', url);
  };
  return [code, choose] as const;
};

interface ProductListProps<P extends ListedProduct> {
  products: P[] | undefined;
  loading: boolean;
  selected: string | null;
  onSelect: (code: string) => void;
  /** Second line under each Product ID. */
  note: (p: P) => string;
}

export const ProductList = <P extends ListedProduct>({ products, loading, selected, onSelect, note }: ProductListProps<P>) => {
  const t = useT();
  const [query, setQuery] = useState('');
  const visible = useMemo(() => {
    const q = query.trim().toLowerCase();
    return (products ?? []).filter((p) => !q || p.productCode.toLowerCase().includes(q));
  }, [products, query]);

  return (
    <Card className="self-start">
      <div className="border-b border-border p-3">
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
            className="pl-9"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
        </div>
      </div>
      {loading && !products ? (
        <Loader className="p-4" />
      ) : visible.length === 0 ? (
        <p className="p-4 text-caption text-ink-muted">{t('No products match')}</p>
      ) : (
        <ul aria-label={t('Products')} className="max-h-[216px] overflow-y-auto p-2 sm:max-h-[60vh] lg:max-h-[70vh]">
          {visible.map((p) => (
            <li key={p.productCode} className="relative">
              {/* The photo sits over the button, not inside it: a click on it enlarges the photo. */}
              <button
                type="button"
                aria-pressed={p.productCode === selected}
                onClick={() => onSelect(p.productCode)}
                className={cn(
                  'flex min-h-[52px] w-full items-center rounded-md py-2 pl-14 pr-2 text-left transition-colors',
                  p.productCode === selected ? 'bg-fabric-50 ring-1 ring-fabric-700' : 'hover:bg-surface-100',
                )}
              >
                <span className="min-w-0">
                  <span className="block truncate text-label text-ink">{p.productCode}</span>
                  <span className="block text-caption text-ink-muted">{note(p)}</span>
                </span>
              </button>
              <span className="absolute left-2 top-1/2 flex -translate-y-1/2">
                <ProductImage src={p.imageUrl} code={p.productCode} size="sm" />
              </span>
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
};
