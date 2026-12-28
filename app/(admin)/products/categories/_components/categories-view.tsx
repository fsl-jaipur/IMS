'use client';

import { ArrowLeft, CloudOff, Pencil, Plus, Ruler } from 'lucide-react';
import Link from 'next/link';
import { useState } from 'react';
import { PageHeader } from '@/components/admin/page-header';
import { RequireRole } from '@/components/admin/require-role';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardHeader } from '@/components/ui/card';
import { EmptyState } from '@/components/ui/empty-state';
import { IconButton } from '@/components/ui/icon-button';
import { Loader } from '@/components/ui/loader';
import { TBody, TD, TH, THead, TR, Table } from '@/components/ui/table';
import { useApiData } from '@/hooks/use-api-data';
import { api } from '@/lib/api';
import { formatMeters, formatNumber } from '@/lib/format';
import { CATEGORY_ITEMS, hasWidth, type GarmentCategory } from '@/lib/garment';
import { t as tNow, useT } from '@/lib/i18n';
import { toast } from '@/lib/toast-store';
import { CategoryDrawer } from './category-drawer';

export const CategoriesView = () => (
  <RequireRole roles={['ADMIN']} title="Garment categories">
    <Categories />
  </RequireRole>
);

const Categories = () => {
  const t = useT();
  const { data, error, loading, reload } = useApiData(() => api.garmentCategories(true), []);
  const [drawer, setDrawer] = useState<{ open: boolean; category: GarmentCategory | null; key: number }>({ open: false, category: null, key: 0 });
  const open = (category: GarmentCategory | null) => setDrawer((d) => ({ open: true, category, key: d.key + 1 }));
  const close = () => setDrawer((d) => ({ ...d, open: false }));

  const average = (n: number | null) => (n === null ? <Badge tone="warn">{t('Not set')}</Badge> : formatMeters(n, 3));

  if (loading && !data) return <Loader variant="page" />;
  return (
    <>
      <Link href="/products" className="mb-3 inline-flex items-center gap-1.5 text-label text-ink-muted hover:text-ink">
        <ArrowLeft aria-hidden size={16} strokeWidth={1.8} />
        {t('Products')}
      </Link>
      <PageHeader
        title={t('Garment categories')}
        subtitle={t('The average meters one piece takes. Cutting uses it to estimate pieces from fabric.')}
        actions={
          data && (
            <Button variant="primary" onClick={() => open(null)}>
              <Plus aria-hidden size={16} strokeWidth={1.8} />
              {t('Add category')}
            </Button>
          )
        }
      />
      {!data ? (
        <Card>
          <EmptyState
            icon={<CloudOff size={20} strokeWidth={1.8} />}
            title={t('Could not load garment categories')}
            message={error ?? t('The backend does not have garment categories yet.')}
            action={<Button onClick={() => void reload()}>{t('Try again')}</Button>}
          />
        </Card>
      ) : (
        <div className="grid items-start gap-6 xl:grid-cols-2">
          {CATEGORY_ITEMS.map((item) => {
            const rows = data.filter((c) => c.item === item);
            return (
              <Card key={item}>
                <CardHeader title={t(item)} subtitle={hasWidth(item) ? t('Meters for one piece') : t('Meters for one piece. The fabric always has the same width.')} />
                {rows.length === 0 ? (
                  <EmptyState icon={<Ruler size={20} strokeWidth={1.8} />} title={t('No categories yet')} message={t('Add the first one.')} />
                ) : (
                  <Table label={t('{item} categories', { item: t(item) })} className="mt-3">
                    <THead>
                      <tr>
                        <TH>{t('Name')}</TH>
                        {(hasWidth(item) ? ['Large width', 'Small width'] : ['Meters per piece']).map((h) => (
                          <TH key={h} className="text-right">
                            {t(h)}
                          </TH>
                        ))}
                        <TH className="text-right">{t('Products')}</TH>
                        <TH>
                          <span className="sr-only">{t('Actions')}</span>
                        </TH>
                      </tr>
                    </THead>
                    <TBody>
                      {rows.map((c) => (
                        <TR key={c.categoryId}>
                          <TD>
                            <p className="flex flex-wrap items-center gap-2 text-label text-ink">
                              {c.name}
                              {!c.isActive && <Badge tone="muted">{t('Switched off')}</Badge>}
                            </p>
                          </TD>
                          {(hasWidth(item) ? [c.large, c.small] : [c.fixed]).map((n, i) => (
                            <TD key={i} className="tabular whitespace-nowrap text-right">
                              {average(n)}
                            </TD>
                          ))}
                          <TD className="tabular text-right">{c.productCount === null ? '–' : formatNumber(c.productCount)}</TD>
                          <TD className="text-right">
                            <IconButton label={t('Edit {name}', { name: c.name })} onClick={() => open(c)}>
                              <Pencil size={16} strokeWidth={1.8} />
                            </IconButton>
                          </TD>
                        </TR>
                      ))}
                    </TBody>
                  </Table>
                )}
              </Card>
            );
          })}
        </div>
      )}
      {data && (
        <CategoryDrawer
          key={drawer.key}
          open={drawer.open}
          category={drawer.category}
          all={data}
          onClose={close}
          onSaved={(name, isNew) => {
            close();
            toast(() => (isNew ? tNow('{name} added', { name }) : tNow('{name} saved', { name })));
            void reload();
          }}
        />
      )}
    </>
  );
};
