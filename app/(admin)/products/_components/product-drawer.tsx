'use client';

import { useMemo, useState, type FormEvent } from 'react';
import { Button } from '@/components/ui/button';
import { Chip } from '@/components/ui/chip';
import { Drawer } from '@/components/ui/drawer';
import { Checkbox, Field, FieldGroup, Input, Select, Textarea, describedBy } from '@/components/ui/field';
import { CATEGORIES, LOCKED_STAGES, SIZES, STAGES } from '@/lib/constants';
import { toIsoDate } from '@/lib/format';
import { suggestSku } from '@/lib/logic';
import type { Product, Size, Stage } from '@/lib/types';
import {
  PRODUCT_FIELD_ORDER,
  emptyProductForm,
  productToForm,
  validateProduct,
  type ProductFormErrors,
  type ProductFormValues,
} from './product-form';

interface ProductDrawerProps {
  open: boolean;
  product: Product | null;
  products: Product[];
  onClose: () => void;
  onSave: (product: Product, isNew: boolean) => void;
}

const FIELD_ID: Partial<Record<keyof ProductFormValues, string>> = {
  name: 'product-name',
  sku: 'product-sku',
  category: 'product-category',
  fabric: 'product-fabric',
  metersPerPiece: 'product-meters',
  sizes: 'product-sizes',
  stages: 'product-stages',
  notes: 'product-notes',
};

const toggleIn = <T,>(list: T[], item: T, order: T[]): T[] => {
  const next = new Set(list);
  if (next.has(item)) next.delete(item);
  else next.add(item);
  return order.filter((x) => next.has(x));
};

export const ProductDrawer = ({ open, product, products, onClose, onSave }: ProductDrawerProps) => {
  const [values, setValues] = useState<ProductFormValues>(() =>
    product ? productToForm(product) : emptyProductForm(),
  );
  const [errors, setErrors] = useState<ProductFormErrors>({});
  const [submitted, setSubmitted] = useState(false);

  const otherSkus = useMemo(
    () => products.filter((p) => p.id !== product?.id).map((p) => p.sku.toUpperCase()),
    [products, product],
  );
  const suggestion = useMemo(
    () => suggestSku(values.name, values.category, otherSkus),
    [values.name, values.category, otherSkus],
  );

  const update = <K extends keyof ProductFormValues>(key: K, value: ProductFormValues[K]) => {
    const next = { ...values, [key]: value };
    setValues(next);
    if (submitted) setErrors(validateProduct(next, new Set(otherSkus)).errors ?? {});
  };

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setSubmitted(true);
    const result = validateProduct(values, new Set(otherSkus));
    if (result.errors) {
      setErrors(result.errors);
      const first = PRODUCT_FIELD_ORDER.find((k) => result.errors[k]);
      const el = first && FIELD_ID[first] ? document.getElementById(FIELD_ID[first]!) : null;
      (el?.querySelector<HTMLElement>('button') ?? el)?.focus();
      return;
    }
    const d = result.data;
    const saved: Product = {
      id: product?.id ?? `p-${Date.now().toString(36)}`,
      name: d.name,
      sku: d.sku || suggestion,
      category: d.category,
      fabric: d.fabric,
      metersPerPiece: Math.round(d.metersPerPiece * 10) / 10,
      sizes: d.sizes,
      stages: STAGES.filter((s) => LOCKED_STAGES.includes(s) || d.stages.includes(s)),
      notes: d.notes.trim() || undefined,
      status: d.draft ? 'Draft' : 'Active',
      createdAt: product?.createdAt ?? toIsoDate(new Date()),
    };
    onSave(saved, !product);
  };

  const isEdit = Boolean(product);

  return (
    <Drawer
      open={open}
      onClose={onClose}
      title={isEdit ? 'Edit product' : 'Add product'}
      description={isEdit ? product?.sku : 'Set up a product, its sizes and its stages on the floor.'}
      footer={
        <>
          <Button onClick={onClose}>Cancel</Button>
          <Button variant="primary" type="submit" form="product-form">
            {isEdit ? 'Save changes' : 'Add product'}
          </Button>
        </>
      }
    >
      <form id="product-form" noValidate onSubmit={handleSubmit} className="flex flex-col gap-5">
        <Field id="product-name" label="Product name" required error={errors.name}>
          <Input
            id="product-name"
            value={values.name}
            invalid={Boolean(errors.name)}
            aria-describedby={describedBy('product-name', undefined, errors.name)}
            aria-required="true"
            autoComplete="off"
            placeholder="e.g. Printed angrakha kurti"
            onChange={(e) => update('name', e.target.value)}
          />
        </Field>

        <div className="grid gap-5 sm:grid-cols-2">
          <Field
            id="product-sku"
            label="SKU"
            optional
            help="Leave blank to use the suggestion."
            error={errors.sku}
          >
            <Input
              id="product-sku"
              value={values.sku}
              invalid={Boolean(errors.sku)}
              aria-describedby={describedBy('product-sku', true, errors.sku)}
              autoComplete="off"
              placeholder={suggestion}
              className="uppercase placeholder:normal-case"
              onChange={(e) => update('sku', e.target.value)}
            />
          </Field>
          <Field id="product-category" label="Category" error={errors.category}>
            <Select
              id="product-category"
              value={values.category}
              onChange={(e) => update('category', e.target.value as ProductFormValues['category'])}
            >
              {CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </Select>
          </Field>
        </div>

        <div className="grid gap-5 sm:grid-cols-[minmax(0,1fr)_140px]">
          <Field id="product-fabric" label="Fabric" required error={errors.fabric}>
            <Input
              id="product-fabric"
              value={values.fabric}
              invalid={Boolean(errors.fabric)}
              aria-describedby={describedBy('product-fabric', undefined, errors.fabric)}
              aria-required="true"
              placeholder="e.g. Cotton cambric"
              onChange={(e) => update('fabric', e.target.value)}
            />
          </Field>
          <Field id="product-meters" label="Fabric per piece" error={errors.metersPerPiece}>
            <div className="relative">
              <Input
                id="product-meters"
                type="number"
                inputMode="decimal"
                step={0.1}
                min={0.1}
                value={values.metersPerPiece}
                invalid={Boolean(errors.metersPerPiece)}
                aria-describedby={describedBy('product-meters', undefined, errors.metersPerPiece)}
                className="tabular pr-8"
                onChange={(e) => update('metersPerPiece', e.target.value)}
              />
              <span aria-hidden className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-body text-ink-muted">
                m
              </span>
            </div>
          </Field>
        </div>

        <div id="product-sizes">
          <FieldGroup
            id="product-sizes-group"
            legend="Sizes in one set"
            required
            help="A set is complete only when one piece of every chosen size passes QC."
            error={errors.sizes}
          >
            {SIZES.map((size: Size) => (
              <Chip
                key={size}
                pressed={values.sizes.includes(size)}
                onToggle={() => update('sizes', toggleIn(values.sizes, size, SIZES))}
              >
                {size}
              </Chip>
            ))}
          </FieldGroup>
        </div>

        <div id="product-stages">
          <FieldGroup
            id="product-stages-group"
            legend="Production stages"
            help="In flow order. Cutting, Stitching, Quality check and Set assembly are always included."
            error={errors.stages}
          >
            {STAGES.map((stage: Stage) => {
              const locked = LOCKED_STAGES.includes(stage);
              return (
                <Chip
                  key={stage}
                  tone="production"
                  locked={locked}
                  pressed={locked || values.stages.includes(stage)}
                  onToggle={() => update('stages', toggleIn(values.stages, stage, STAGES))}
                >
                  {stage}
                </Chip>
              );
            })}
          </FieldGroup>
        </div>

        <Field id="product-notes" label="Notes for the floor" optional error={errors.notes}>
          <Textarea
            id="product-notes"
            value={values.notes}
            invalid={Boolean(errors.notes)}
            aria-describedby={describedBy('product-notes', undefined, errors.notes)}
            placeholder="e.g. Match the dupatta print to the kurta panel"
            onChange={(e) => update('notes', e.target.value)}
          />
        </Field>

        <Checkbox
          id="product-draft"
          label="Save as draft"
          help="Drafts are not offered when creating production orders."
          checked={values.draft}
          onChange={(e) => update('draft', e.target.checked)}
        />
      </form>
    </Drawer>
  );
};
