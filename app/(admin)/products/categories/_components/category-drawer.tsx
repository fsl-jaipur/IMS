'use client';

import { useState, type FormEvent } from 'react';
import { Button } from '@/components/ui/button';
import { Drawer } from '@/components/ui/drawer';
import { Checkbox, Field, Input, Select, describedBy } from '@/components/ui/field';
import { api, errorMessage } from '@/lib/api';
import { CATEGORY_ITEMS, validateCategory, type CategoryErrors, type CategoryForm, type GarmentCategory } from '@/lib/garment';
import { tn, useT } from '@/lib/i18n';
import { tm } from '../../../production-orders/_components/msg';

interface CategoryDrawerProps {
  open: boolean;
  /** null = a new one. */
  category: GarmentCategory | null;
  all: GarmentCategory[];
  onClose: () => void;
  onSaved: (name: string, isNew: boolean) => void;
}

const FIELDS = ['item', 'name', 'large', 'small', 'fixed'] as const;
const AVERAGE_LABEL = {
  large: 'Large width: meters per piece',
  small: 'Small width: meters per piece',
  fixed: 'Meters per piece',
} as const;
const text = (n: number | null | undefined) => (n == null ? '' : String(n));

/** Add a garment category, or change its name, averages and whether it can be chosen. */
export const CategoryDrawer = ({ open, category, all, onClose, onSaved }: CategoryDrawerProps) => {
  const t = useT();
  const isNew = category === null;
  const [values, setValues] = useState<CategoryForm>(() => ({
    item: category?.item ?? '',
    name: category?.name ?? '',
    large: text(category?.large),
    small: text(category?.small),
    fixed: text(category?.fixed),
    isActive: category?.isActive ?? true,
  }));
  const [errors, setErrors] = useState<CategoryErrors>({});
  const [formError, setFormError] = useState<unknown>(null);
  const [submitted, setSubmitted] = useState(false);
  const [saving, setSaving] = useState(false);
  const others = all.filter((c) => c.categoryId !== category?.categoryId);
  const inUse = (category?.productCount ?? 0) > 0;

  const update = (change: Partial<CategoryForm>) => {
    const next = { ...values, ...change };
    setValues(next);
    setFormError(null);
    if (submitted) setErrors(validateCategory(next, others).errors ?? {});
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (saving) return;
    setSubmitted(true);
    const r = validateCategory(values, others);
    if (r.errors) {
      setErrors(r.errors);
      const first = FIELDS.find((k) => r.errors[k]);
      if (first) document.getElementById(`category-${first}`)?.focus();
      return;
    }
    setSaving(true);
    try {
      if (category) await api.updateGarmentCategory(category.categoryId, category.sortOrder, r.body);
      else await api.createGarmentCategory(r.body);
      onSaved(r.body.name, isNew);
    } catch (e) {
      setFormError(e);
      setSaving(false);
    }
  };

  return (
    <Drawer
      open={open}
      onClose={saving ? () => undefined : onClose}
      title={isNew ? t('Add category') : t('Edit category')}
      description={t('The average meters one piece takes. Leave it empty if you do not know it: Cutting then shows no estimate.')}
      footer={
        <>
          <Button onClick={onClose} disabled={saving}>
            {t('Cancel')}
          </Button>
          <Button variant="primary" type="submit" form="category-form" loading={saving}>
            {saving ? t('Saving…') : isNew ? t('Add category') : t('Save changes')}
          </Button>
        </>
      }
    >
      <form id="category-form" noValidate onSubmit={handleSubmit} className="flex flex-col gap-5">
        {isNew ? (
          <Field id="category-item" label={t('Item')} required error={tm(t, errors.item)}>
            <Select
              id="category-item"
              value={values.item}
              invalid={Boolean(errors.item)}
              aria-required="true"
              aria-describedby={describedBy('category-item', undefined, tm(t, errors.item))}
              onChange={(e) => update({ item: e.target.value as CategoryForm['item'] })}
            >
              <option value="">{t('Choose')}</option>
              {CATEGORY_ITEMS.map((i) => (
                <option key={i} value={i}>
                  {t(i)}
                </option>
              ))}
            </Select>
          </Field>
        ) : (
          <p className="text-body text-ink">
            <span className="text-ink-muted">{t('Item')}: </span>
            {t(category.item)}
          </p>
        )}
        <Field id="category-name" label={t('Name')} required error={tm(t, errors.name)}>
          <Input
            id="category-name"
            autoComplete="off"
            maxLength={100}
            placeholder={t('e.g. Anarkali')}
            value={values.name}
            invalid={Boolean(errors.name)}
            aria-required="true"
            aria-describedby={describedBy('category-name', undefined, tm(t, errors.name))}
            onChange={(e) => update({ name: e.target.value })}
          />
        </Field>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          {(values.item === 'Top' ? (['large', 'small'] as const) : values.item === 'Bottom' ? (['fixed'] as const) : []).map((k) => {
            const id = `category-${k}`;
            const e = tm(t, errors[k]);
            return (
              <Field key={k} id={id} label={t(AVERAGE_LABEL[k])} optional error={e}>
                <Input
                  id={id}
                  inputMode="decimal"
                  autoComplete="off"
                  className="tabular"
                  placeholder={t('Not set')}
                  value={values[k]}
                  invalid={Boolean(e)}
                  aria-describedby={describedBy(id, undefined, e)}
                  onChange={(ev) => update({ [k]: ev.target.value.replace(',', '.').trim() })}
                />
              </Field>
            );
          })}
        </div>
        {!isNew && (
          <Checkbox
            id="category-active"
            label={t('Can be chosen for products')}
            help={
              inUse && values.isActive
                ? tn(t, category.productCount!, '{n} product uses it, so it cannot be switched off.', '{n} products use it, so it cannot be switched off.')
                : undefined
            }
            checked={values.isActive}
            disabled={inUse && values.isActive}
            onChange={(e) => update({ isActive: e.target.checked })}
          />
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
