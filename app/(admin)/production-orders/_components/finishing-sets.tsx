'use client';

import { Boxes, Layers } from 'lucide-react';
import { useRef, useState, type FormEvent } from 'react';
import { Button } from '@/components/ui/button';
import { Card, CardHeader } from '@/components/ui/card';
import { Drawer } from '@/components/ui/drawer';
import { Field, Input, describedBy } from '@/components/ui/field';
import { Table, TBody, TD, TH, THead, TR } from '@/components/ui/table';
import { api, errorMessage } from '@/lib/api';
import { cn } from '@/lib/cn';
import type { Msg } from '@/lib/cutting';
import { validateBundles, validateSets, type FinishingSets, type SetErrors, type SetValues } from '@/lib/finishing';
import { formatNumber } from '@/lib/format';
import { useT } from '@/lib/i18n';
import type { Item } from '@/lib/types';
import { newRequestKey, tm } from './msg';

interface FinishingSetsCardProps {
  productCode: string;
  /** The product's own items: a set needs one of each. */
  items: Item[];
  /** null while loading, or when it could not be loaded (see `error`). */
  sets: FinishingSets | null;
  error: string | null;
  canEdit: boolean;
  /** Shows the message (an English key) and reloads the page's numbers. */
  onSaved: (key: string, vars: Record<string, string | number>) => void;
}

/** Finishing: form sets from the finished pieces, then pack bundles with one set of every size. */
export const FinishingSetsCard = ({ productCode, items, sets, error, canEdit, onSaved }: FinishingSetsCardProps) => {
  const t = useT();
  const [drawer, setDrawer] = useState<{ kind: 'sets' | 'bundles' | null; key: number }>({ kind: null, key: 0 });
  const open = (kind: 'sets' | 'bundles') => setDrawer((d) => ({ kind, key: d.key + 1 }));
  const close = () => setDrawer((d) => ({ ...d, kind: null }));
  const possible = sets?.sizes.some((s) => s.setsPossible > 0) ?? false;
  const num = (v: number, strong = false) => <TD className={cn('tabular text-right', strong && v > 0 && 'font-semibold text-ink')}>{formatNumber(v)}</TD>;

  return (
    <Card className="mb-6">
      <CardHeader title={t('Sets and bundles')} subtitle={t('A set is one of each item in the same size. A bundle is one set of every size.')} />
      {error ? (
        <p role="alert" className="px-4 pb-5 pt-2 text-body text-danger sm:px-6">{error}</p>
      ) : !sets ? (
        <div aria-busy="true" aria-label={t('Loading')} className="mx-4 mb-5 mt-3 h-32 animate-pulse rounded-md bg-surface-100 sm:mx-6" />
      ) : (
        <>
          <div className="flex flex-wrap items-center justify-between gap-3 px-4 pt-3 sm:px-6">
            <dl className="flex flex-wrap gap-x-6 gap-y-1 text-caption text-ink-muted">
              {(
                [
                  [t('Bundles ready for sale'), sets.bundles.ready],
                  [t('Bundles that can be packed'), sets.bundles.canPackNow],
                  ...(sets.dupatta ? [[t('Free Dupattas'), sets.dupatta.available] as const] : []),
                ] as const
              ).map(([label, value]) => (
                <div key={label} className="flex items-baseline gap-1.5">
                  <dt>{label}</dt>
                  <dd className="tabular text-label font-semibold text-ink">{formatNumber(value)}</dd>
                </div>
              ))}
            </dl>
            {canEdit && (
              <div className="flex flex-wrap gap-2">
                <Button size="sm" onClick={() => open('sets')} disabled={!possible}>
                  <Layers aria-hidden size={16} strokeWidth={1.8} />
                  {t('Form sets')}
                </Button>
                <Button size="sm" onClick={() => open('bundles')} disabled={sets.bundles.canPackNow <= 0}>
                  <Boxes aria-hidden size={16} strokeWidth={1.8} />
                  {t('Pack bundles')}
                </Button>
              </div>
            )}
          </div>
          <Table label={t('Sets and bundles')} className="mt-3">
            <THead>
              <tr>
                <TH>{t('Size')}</TH>
                {items.includes('Top') && <TH className="text-right">{t('Finished Top')}</TH>}
                {items.includes('Bottom') && <TH className="text-right">{t('Finished Bottom')}</TH>}
                <TH className="text-right">{t('Can be formed')}</TH>
                <TH className="text-right">{t('Sets formed')}</TH>
                <TH className="text-right">{t('In bundles')}</TH>
                <TH className="text-right">{t('Left over')}</TH>
              </tr>
            </THead>
            <TBody>
              {sets.sizes.map((s) => (
                <TR key={s.size}>
                  <TD className="text-label text-ink">{s.size}</TD>
                  {items.includes('Top') && num(s.finishedTop)}
                  {items.includes('Bottom') && num(s.finishedBottom)}
                  {num(s.setsPossible, true)}
                  {num(s.setsFormed)}
                  {num(s.inBundles)}
                  {num(s.leftoverSets)}
                </TR>
              ))}
            </TBody>
          </Table>
          {canEdit && (
            <>
              <FormSetsDrawer
                key={`sets-${drawer.key}`}
                open={drawer.kind === 'sets'}
                productCode={productCode}
                sets={sets}
                onClose={close}
                onSaved={(n) => {
                  close();
                  if (n === 1) onSaved('{code}: {n} set formed', { n: 1 });
                  else onSaved('{code}: {n} sets formed', { n: formatNumber(n) });
                }}
              />
              <PackBundlesDrawer
                key={`bundles-${drawer.key}`}
                open={drawer.kind === 'bundles'}
                productCode={productCode}
                canPackNow={sets.bundles.canPackNow}
                onClose={close}
                onSaved={(n) => {
                  close();
                  if (n === 1) onSaved('{code}: {n} bundle packed', { n: 1 });
                  else onSaved('{code}: {n} bundles packed', { n: formatNumber(n) });
                }}
              />
            </>
          )}
        </>
      )}
    </Card>
  );
};

interface FormDrawerProps {
  open: boolean;
  productCode: string;
  onClose: () => void;
  onSaved: (count: number) => void;
}

const FormSetsDrawer = ({ open, productCode, sets, onClose, onSaved }: FormDrawerProps & { sets: FinishingSets }) => {
  const t = useT();
  const [values, setValues] = useState<SetValues>({});
  const [errors, setErrors] = useState<SetErrors>({});
  const [formError, setFormError] = useState<unknown>(null);
  const [saving, setSaving] = useState(false);
  const requestKey = useRef(newRequestKey());
  const rows = sets.sizes.filter((s) => s.setsPossible > 0);

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (saving) return;
    const result = validateSets(values, sets);
    if (result.errors) {
      setErrors(result.errors);
      const first = rows.find((s) => result.errors.sizes?.[s.size]) ?? rows[0];
      if (first) document.getElementById(`set-${first.size}`)?.focus();
      return;
    }
    setSaving(true);
    try {
      await api.formSets(productCode, result.entries, requestKey.current);
      onSaved(result.entries.reduce((sum, e) => sum + e.quantity, 0));
    } catch (e) {
      setFormError(e);
      setSaving(false);
    }
  };

  return (
    <Drawer
      open={open}
      onClose={saving ? () => undefined : onClose}
      title={t('Form sets · {code}', { code: productCode })}
      description={t('Enter how many sets to form in each size. Each set uses one finished piece of every item.')}
      footer={
        <>
          <Button onClick={onClose} disabled={saving}>
            {t('Cancel')}
          </Button>
          <Button variant="primary" type="submit" form="form-sets" loading={saving}>
            {saving ? t('Saving…') : t('Form sets')}
          </Button>
        </>
      }
    >
      <form id="form-sets" noValidate onSubmit={handleSubmit} className="flex flex-col gap-4">
        {errors.form && (
          <p role="alert" className="rounded-md bg-danger-50 px-3 py-2 text-label text-danger">
            {tm(t, errors.form)}
          </p>
        )}
        {rows.map((s) => {
          const id = `set-${s.size}`;
          const err = tm(t, errors.sizes?.[s.size]);
          return (
            <Field key={s.size} id={id} label={t('Size {size}', { size: s.size })} help={t('{n} can be formed', { n: formatNumber(s.setsPossible) })} error={err}>
              <Input
                id={id}
                inputMode="numeric"
                autoComplete="off"
                placeholder="0"
                className="tabular w-32"
                value={values[s.size] ?? ''}
                invalid={Boolean(err)}
                aria-describedby={describedBy(id, true, err)}
                onChange={(e) => {
                  setValues((v) => ({ ...v, [s.size]: e.target.value.trim() }));
                  setErrors({});
                  setFormError(null);
                  requestKey.current = newRequestKey();
                }}
              />
            </Field>
          );
        })}
        {sets.dupatta && (
          <p className="text-caption text-ink-muted">{t('{n} finished Dupattas are free. All sizes share them.', { n: formatNumber(sets.dupatta.available) })}</p>
        )}
        {formError !== null && (
          <p role="alert" className="rounded-md bg-danger-50 px-3 py-2 text-label text-danger">
            {errorMessage(formError)}
          </p>
        )}
      </form>
    </Drawer>
  );
};

const PackBundlesDrawer = ({ open, productCode, canPackNow, onClose, onSaved }: FormDrawerProps & { canPackNow: number }) => {
  const t = useT();
  const [value, setValue] = useState('');
  const [error, setError] = useState<Msg | undefined>();
  const [formError, setFormError] = useState<unknown>(null);
  const [saving, setSaving] = useState(false);
  const requestKey = useRef(newRequestKey());

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (saving) return;
    const result = validateBundles(value, canPackNow);
    if (result.error) {
      setError(result.error);
      document.getElementById('bundle-count')?.focus();
      return;
    }
    setSaving(true);
    try {
      await api.packBundles(productCode, result.count, requestKey.current);
      onSaved(result.count);
    } catch (e) {
      setFormError(e);
      setSaving(false);
    }
  };

  return (
    <Drawer
      open={open}
      onClose={saving ? () => undefined : onClose}
      title={t('Pack bundles · {code}', { code: productCode })}
      description={t('Each bundle takes one formed set of every size. It is then ready for sale.')}
      footer={
        <>
          <Button onClick={onClose} disabled={saving}>
            {t('Cancel')}
          </Button>
          <Button variant="primary" type="submit" form="pack-bundles" loading={saving}>
            {saving ? t('Saving…') : t('Pack bundles')}
          </Button>
        </>
      }
    >
      <form id="pack-bundles" noValidate onSubmit={handleSubmit} className="flex flex-col gap-4">
        <Field id="bundle-count" label={t('Bundles')} required help={t('{n} can be packed now', { n: formatNumber(canPackNow) })} error={tm(t, error)}>
          <Input
            id="bundle-count"
            inputMode="numeric"
            autoComplete="off"
            placeholder="0"
            className="tabular w-32"
            value={value}
            invalid={Boolean(error)}
            aria-describedby={describedBy('bundle-count', true, tm(t, error))}
            onChange={(e) => {
              setValue(e.target.value.trim());
              setError(undefined);
              setFormError(null);
              requestKey.current = newRequestKey();
            }}
          />
        </Field>
        {formError !== null && (
          <p role="alert" className="rounded-md bg-danger-50 px-3 py-2 text-label text-danger">
            {errorMessage(formError)}
          </p>
        )}
      </form>
    </Drawer>
  );
};
