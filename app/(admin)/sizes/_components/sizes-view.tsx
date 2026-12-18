'use client';

import { CloudOff, Plus, RefreshCw, Ruler } from 'lucide-react';
import { useEffect, useState, type FormEvent } from 'react';
import { PageHeader } from '@/components/admin/page-header';
import { PageSkeleton } from '@/components/admin/page-skeleton';
import { RequireRole } from '@/components/admin/require-role';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardHeader } from '@/components/ui/card';
import { EmptyState } from '@/components/ui/empty-state';
import { Field, Input, describedBy } from '@/components/ui/field';
import { TBody, TD, TH, THead, TR, Table } from '@/components/ui/table';
import { useApiData } from '@/hooks/use-api-data';
import { useHighlight } from '@/hooks/use-highlight';
import { ApiError, api, errorMessage } from '@/lib/api';
import { cn } from '@/lib/cn';
import { formatNumber } from '@/lib/format';
import { t as tNow, useT } from '@/lib/i18n';
import { checkSizeName } from '@/lib/sizes';
import { useSizesStore } from '@/lib/sizes-store';
import { toast } from '@/lib/toast-store';
import type { SizeRow } from '@/lib/types';

export const SizesView = () => (
  <RequireRole roles={['ADMIN']} title="Sizes">
    <Sizes />
  </RequireRole>
);

const Sizes = () => {
  const t = useT();
  const { data, error, loading, reload } = useApiData(() => api.listSizes(), []);
  const [sizes, setSizes] = useState<SizeRow[]>([]);
  useEffect(() => {
    if (data) setSizes(data);
  }, [data]);

  const [name, setName] = useState('');
  const [nameError, setNameError] = useState<string | null>(null);
  const [formError, setFormError] = useState<unknown>(null);
  const [saving, setSaving] = useState(false);
  const [busyId, setBusyId] = useState<number | null>(null);
  const [highlightId, flash] = useHighlight();
  const refreshShared = () => void useSizesStore.getState().load(true);

  const add = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (saving) return;
    const problem = checkSizeName(name, sizes);
    setNameError(problem);
    setFormError(null);
    if (problem) {
      document.getElementById('size-name')?.focus();
      return;
    }
    setSaving(true);
    try {
      const size = await api.createSize(name.trim().toUpperCase());
      setSizes((list) => [...list.filter((s) => s.sizeId !== size.sizeId), size].sort(order));
      setName('');
      flash(String(size.sizeId));
      refreshShared();
      toast(() => tNow('Size {size} added', { size: size.name }));
    } catch (e) {
      if (e instanceof ApiError && e.status === 409) setNameError(e.message);
      else setFormError(e);
    } finally {
      setSaving(false);
    }
  };

  const setShown = async (s: SizeRow, isActive: boolean) => {
    setBusyId(s.sizeId);
    try {
      const updated = await api.setSizeShown(s.sizeId, isActive);
      setSizes((list) => list.map((x) => (x.sizeId === updated.sizeId ? updated : x)).sort(order));
      flash(String(updated.sizeId));
      refreshShared();
      toast(() => tNow(isActive ? 'Size {size} shown again' : 'Size {size} hidden', { size: s.name }));
    } catch (e) {
      toast(() => errorMessage(e));
    } finally {
      setBusyId(null);
    }
  };

  const shown = sizes.filter((s) => s.isActive);

  return (
    <>
      <PageHeader
        title={t('Sizes')}
        subtitle={t('Sizes are chosen in Stitching, when pieces are given to a tailor. Cutting has no sizes.')}
      />

      {loading && !data ? (
        <PageSkeleton />
      ) : error && !data ? (
        <Card>
          <EmptyState
            icon={<CloudOff size={20} strokeWidth={1.8} />}
            title={t('Could not load sizes')}
            message={error}
            action={
              <Button onClick={() => void reload()}>
                <RefreshCw aria-hidden size={16} strokeWidth={1.8} />
                {t('Try again')}
              </Button>
            }
          />
        </Card>
      ) : (
        <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_320px]">
          <Card>
            <CardHeader title={t('Sizes in use')} subtitle={t('{n} shown, in this order', { n: formatNumber(shown.length) })} />
            {sizes.length === 0 ? (
              <EmptyState icon={<Ruler size={20} strokeWidth={1.8} />} title={t('No sizes yet')} message={t('Add the first size.')} />
            ) : (
              <Table label={t('Sizes')} className="mt-3 pb-2">
                <THead>
                  <tr>
                    <TH>{t('Size')}</TH>
                    <TH className="text-right">{t('Pieces in production')}</TH>
                    <TH>{t('Status')}</TH>
                    <TH>
                      <span className="sr-only">{t('Actions')}</span>
                    </TH>
                  </tr>
                </THead>
                <TBody>
                  {sizes.map((s) => {
                    const inUse = s.piecesInProduction > 0;
                    const last = s.isActive && shown.length === 1;
                    return (
                      <TR key={s.sizeId} className={cn(highlightId === String(s.sizeId) && 'bg-fabric-50')}>
                        <TD className={cn('text-label', !s.isActive && 'text-ink-muted')}>{s.name}</TD>
                        <TD className="tabular text-right">{formatNumber(s.piecesInProduction)}</TD>
                        <TD>{s.isActive ? <Badge tone="ok">{t('Shown')}</Badge> : <Badge tone="muted">{t('Hidden')}</Badge>}</TD>
                        <TD className="text-right">
                          {s.isActive ? (
                            <Button
                              size="sm"
                              disabled={busyId === s.sizeId || inUse || last}
                              title={inUse ? t('Pieces of this size are still in production') : last ? t('Keep at least one size') : undefined}
                              aria-label={t('Hide size {size}', { size: s.name })}
                              onClick={() => void setShown(s, false)}
                            >
                              {t('Hide')}
                            </Button>
                          ) : (
                            <Button
                              size="sm"
                              disabled={busyId === s.sizeId}
                              aria-label={t('Show size {size}', { size: s.name })}
                              onClick={() => void setShown(s, true)}
                            >
                              {t('Show')}
                            </Button>
                          )}
                        </TD>
                      </TR>
                    );
                  })}
                </TBody>
              </Table>
            )}
            <p className="px-4 pb-4 pt-1 text-caption text-ink-muted sm:px-6">
              {t('A hidden size cannot be chosen any more. A size with pieces still in production cannot be hidden.')}
            </p>
          </Card>

          <Card className="self-start">
            <CardHeader title={t('Add a size')} subtitle={t('It is added after the others.')} />
            <form noValidate onSubmit={add} className="flex flex-col gap-3 px-4 pb-5 pt-3 sm:px-6">
              <Field id="size-name" label={t('Size')} required help={t('e.g. S, 3XL')} error={nameError ? t(nameError) : undefined}>
                <Input
                  id="size-name"
                  value={name}
                  maxLength={10}
                  autoComplete="off"
                  invalid={Boolean(nameError)}
                  aria-required="true"
                  aria-describedby={describedBy('size-name', true, nameError ?? undefined)}
                  className="uppercase placeholder:normal-case"
                  onChange={(e) => {
                    setName(e.target.value.toUpperCase());
                    if (nameError) setNameError(checkSizeName(e.target.value, sizes));
                  }}
                />
              </Field>
              {formError !== null && (
                <p role="alert" className="rounded-md bg-danger-50 px-3 py-2 text-label text-danger">
                  {errorMessage(formError)}
                </p>
              )}
              <Button variant="primary" type="submit" disabled={saving} className="self-start">
                <Plus aria-hidden size={16} strokeWidth={1.8} />
                {saving ? t('Saving…') : t('Add size')}
              </Button>
            </form>
          </Card>
        </div>
      )}
    </>
  );
};

const order = (a: SizeRow, b: SizeRow) =>
  Number(b.isActive) - Number(a.isActive) || (a.sortOrder ?? 0) - (b.sortOrder ?? 0) || a.sizeId - b.sizeId;
