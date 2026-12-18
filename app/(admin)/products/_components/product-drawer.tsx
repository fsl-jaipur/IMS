'use client';

import { useState, type FormEvent } from 'react';
import { Button } from '@/components/ui/button';
import { Drawer } from '@/components/ui/drawer';
import { Checkbox, Field, FieldGroup, Input, describedBy } from '@/components/ui/field';
import { ImagePicker } from '@/components/ui/image-picker';
import { ApiError, api, errorMessage } from '@/lib/api';
import { ITEMS } from '@/lib/constants';
import { useT } from '@/lib/i18n';
import type { Item, ProductSummary } from '@/lib/types';
import {
  PRODUCT_FIELD_ORDER,
  emptyProductForm,
  validateProduct,
  type ProductFormErrors,
  type ProductFormValues,
} from './product-form';

interface ProductDrawerProps {
  open: boolean;
  /** Product IDs already registered, upper-cased, to catch duplicates before upload. */
  takenCodes: Set<string>;
  onClose: () => void;
  onSaved: (product: ProductSummary) => void;
}

const FIELD_ID: Record<keyof ProductFormErrors, string> = {
  productCode: 'product-code',
  image: 'product-image',
  rawMaterials: 'product-raw-Top',
};

/** Register a product: its Product ID and a photo (uploaded to Cloudinary by the backend). */
export const ProductDrawer = ({ open, takenCodes, onClose, onSaved }: ProductDrawerProps) => {
  const [values, setValues] = useState<ProductFormValues>(emptyProductForm);
  const [errors, setErrors] = useState<ProductFormErrors>({});
  // Raw error, turned into text at render time so it follows the language toggle.
  const [formError, setFormError] = useState<unknown>(null);
  const t = useT();
  // Field errors are stored as English keys (or backend text) and translated when shown.
  const err = (key?: string) => (key ? t(key) : undefined);
  const [submitted, setSubmitted] = useState(false);
  const [saving, setSaving] = useState(false);

  const update = <K extends keyof ProductFormValues>(key: K, value: ProductFormValues[K]) => {
    const next = { ...values, [key]: value };
    setValues(next);
    setFormError(null);
    if (submitted) setErrors(validateProduct(next, takenCodes).errors ?? {});
  };

  /** Unticking Top / Bottom also clears its lining, since there is nothing to line. */
  const toggleRawMaterial = (item: Item, on: boolean) => {
    const rawMaterials = ITEMS.filter((i) => (i === item ? on : values.rawMaterials.includes(i)));
    const next = {
      ...values,
      rawMaterials,
      topHasLining: rawMaterials.includes('Top') && values.topHasLining,
      bottomHasLining: rawMaterials.includes('Bottom') && values.bottomHasLining,
    };
    setValues(next);
    setFormError(null);
    if (submitted) setErrors(validateProduct(next, takenCodes).errors ?? {});
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (saving) return;
    setSubmitted(true);
    const result = validateProduct(values, takenCodes);
    if (result.errors) {
      setErrors(result.errors);
      const first = PRODUCT_FIELD_ORDER.find((k) => result.errors[k]);
      if (first) document.getElementById(FIELD_ID[first])?.focus();
      return;
    }

    setSaving(true);
    try {
      const { product } = await api.createProduct(result.data.productCode, result.data.image, result.data.rawMaterials, {
        topHasLining: result.data.topHasLining,
        bottomHasLining: result.data.bottomHasLining,
      });
      onSaved({ ...product, totalCut: 0, totalRejected: 0, packedReady: 0 });
    } catch (e) {
      if (e instanceof ApiError && e.status === 409) {
        setErrors({ productCode: e.message });
        document.getElementById(FIELD_ID.productCode)?.focus();
      } else {
        setFormError(e);
      }
      setSaving(false);
    }
  };

  return (
    <Drawer
      open={open}
      onClose={saving ? () => undefined : onClose}
      title={t('Add product')}
      description={t('Register a product with its Product ID and a photo. The receiving date is set automatically.')}
      footer={
        <>
          <Button onClick={onClose} disabled={saving}>
            {t('Cancel')}
          </Button>
          <Button variant="primary" type="submit" form="product-form" loading={saving}>
            {saving ? t('Uploading…') : t('Add product')}
          </Button>
        </>
      }
    >
      <form id="product-form" noValidate onSubmit={handleSubmit} className="flex flex-col gap-5">
        <Field
          id="product-code"
          label={t('Product ID')}
          required
          help={t('The ID this product keeps in every department, e.g. K-101.')}
          error={err(errors.productCode)}
        >
          <Input
            id="product-code"
            value={values.productCode}
            invalid={Boolean(errors.productCode)}
            aria-required="true"
            aria-describedby={describedBy('product-code', true, errors.productCode)}
            autoComplete="off"
            placeholder={t('e.g. K-101')}
            className="uppercase placeholder:normal-case"
            maxLength={50}
            onChange={(e) => update('productCode', e.target.value.toUpperCase())}
          />
        </Field>

        <Field id="product-image" label={t('Product photo')} required error={err(errors.image)}>
          <ImagePicker
            id="product-image"
            file={values.image}
            invalid={Boolean(errors.image)}
            describedBy={describedBy('product-image', undefined, errors.image)}
            onChange={(file) => update('image', file)}
          />
        </Field>

        <FieldGroup
          id="product-raw"
          legend={t('Raw material')}
          required
          help={t('Tick the fabric items this product is made of.')}
          error={err(errors.rawMaterials)}
        >
          <div className="flex flex-wrap gap-x-6 gap-y-2">
            {ITEMS.map((item) => (
              <Checkbox
                key={item}
                id={`product-raw-${item}`}
                label={t(item)}
                checked={values.rawMaterials.includes(item)}
                aria-invalid={Boolean(errors.rawMaterials) || undefined}
                onChange={(e) => toggleRawMaterial(item, e.target.checked)}
              />
            ))}
          </div>
        </FieldGroup>

        <FieldGroup id="product-lining" legend={t('Lining')} help={t('Cutting cuts a lining part only for items ticked here. It can be changed until that item is cut.')}>
          <div className="flex flex-col gap-2">
            <Checkbox
              id="product-top-lining"
              label={t('Top has lining')}
              checked={values.topHasLining}
              disabled={!values.rawMaterials.includes('Top')}
              onChange={(e) => update('topHasLining', e.target.checked)}
            />
            <Checkbox
              id="product-bottom-lining"
              label={t('Bottom has lining')}
              checked={values.bottomHasLining}
              disabled={!values.rawMaterials.includes('Bottom')}
              onChange={(e) => update('bottomHasLining', e.target.checked)}
            />
          </div>
        </FieldGroup>

        {formError !== null && (
          <p role="alert" className="rounded-md bg-danger-50 px-3 py-2 text-label text-danger">
            {errorMessage(formError)}
          </p>
        )}
      </form>
    </Drawer>
  );
};
