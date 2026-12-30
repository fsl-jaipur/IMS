'use client';

import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { Button } from '@/components/ui/button';
import { Drawer } from '@/components/ui/drawer';
import { Field, Input, describedBy } from '@/components/ui/field';
import { ImagePicker } from '@/components/ui/image-picker';
import { useApiData } from '@/hooks/use-api-data';
import { useAuthStore } from '@/lib/auth-store';
import { ApiError, api, errorMessage } from '@/lib/api';
import type { GarmentCategory } from '@/lib/garment';
import { useT } from '@/lib/i18n';
import { sortSizes } from '@/lib/products';
import type { ProductSummary } from '@/lib/types';
import { ComponentsField, SizesField, type ComponentsValue } from './product-fields';
import {
  MAX_NAME,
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
  /** null when the backend does not have them. */
  categories: GarmentCategory[] | null;
  categoriesError: string | null;
  onClose: () => void;
  onSaved: (product: ProductSummary) => void;
}

const FIELD_ID: Record<keyof ProductFormErrors, string> = {
  productCode: 'product-code',
  image: 'product-image',
  items: 'product-item-Top',
  kaliPerTop: 'product-kali-per-top',
  // The first size box; its id depends on the sizes loaded.
  sizes: '',
};

const focusField = (key: keyof ProductFormErrors) =>
  (key === 'sizes' ? document.querySelector<HTMLElement>('[id^="product-size-"]') : document.getElementById(FIELD_ID[key]))?.focus();

/** Register a product: Product ID, photo (uploaded to Cloudinary by the backend), components and sizes. */
export const ProductDrawer = ({ open, takenCodes, categories, categoriesError, onClose, onSaved }: ProductDrawerProps) => {
  const [values, setValues] = useState<ProductFormValues>(emptyProductForm);
  const [errors, setErrors] = useState<ProductFormErrors>({});
  // Raw error, turned into text at render time so it follows the language toggle.
  const [formError, setFormError] = useState<unknown>(null);
  const t = useT();
  // Field errors are stored as English keys (or backend text) and translated when shown.
  const err = (key?: string) => (key ? t(key) : undefined);
  const [submitted, setSubmitted] = useState(false);
  const [saving, setSaving] = useState(false);

  // Only active sizes can be given to a new product.
  const sizesData = useApiData(() => (open ? api.listSizes() : Promise.resolve(null)), [open]);
  const sizeOptions = useMemo(
    () => (sizesData.data ? sortSizes(sizesData.data.filter((s) => s.isActive)).map((s) => s.name) : null),
    [sizesData.data],
  );
  // Only an Admin can add to the Sizes list (as on the Sizes page).
  const isAdmin = useAuthStore((st) => st.user?.role) === 'ADMIN';
  const addSize = async (name: string) => {
    await api.createSize(name);
    await sizesData.reload();
  };

  // Most products come in every size, so all are ticked until the user changes them.
  const [sizesTouched, setSizesTouched] = useState(false);
  useEffect(() => {
    if (sizeOptions && !sizesTouched) setValues((v) => ({ ...v, sizes: sizeOptions }));
  }, [sizeOptions, sizesTouched]);

  const update = <K extends keyof ProductFormValues>(key: K, value: ProductFormValues[K]) => {
    const next = { ...values, [key]: value };
    setValues(next);
    setFormError(null);
    if (submitted) setErrors(validateProduct(next, takenCodes).errors ?? {});
  };

  const setComponents = (next: ComponentsValue) => {
    const merged = { ...values, ...next };
    setValues(merged);
    setFormError(null);
    if (submitted) setErrors(validateProduct(merged, takenCodes).errors ?? {});
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (saving) return;
    setSubmitted(true);
    const result = validateProduct(values, takenCodes);
    if (result.errors) {
      setErrors(result.errors);
      const first = PRODUCT_FIELD_ORDER.find((k) => result.errors[k]);
      if (first) focusField(first);
      return;
    }

    setSaving(true);
    try {
      const { productCode, productName, image, items, hasTopLining, hasBottomLining, hasKali, kaliPerTop, topCategory, bottomCategory, sizes } = result.data;
      const { product } = await api.createProduct(productCode, image, items, { hasTopLining, hasBottomLining }, sizes, { hasKali, kaliPerTop }, { topCategory, bottomCategory, productName });
      onSaved({ ...product, totalCut: 0, totalRejected: 0, packedReady: 0 });
    } catch (e) {
      if (e instanceof ApiError && e.status === 409) {
        setErrors({ productCode: e.message });
        focusField('productCode');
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
      description={t('Register a product with its Product ID, photo, components and sizes. The receiving date is set automatically.')}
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

        <Field id="product-name" label={t('Product name')} optional>
          <Input
            id="product-name"
            value={values.productName}
            autoComplete="off"
            placeholder={t('e.g. Floral Anarkali Set')}
            maxLength={MAX_NAME}
            onChange={(e) => update('productName', e.target.value)}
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

        <ComponentsField
          idPrefix="product"
          value={{
            items: values.items,
            hasTopLining: values.hasTopLining,
            hasBottomLining: values.hasBottomLining,
            hasKali: values.hasKali,
            kaliPerTop: values.kaliPerTop,
            topCategory: values.topCategory,
            bottomCategory: values.bottomCategory,
          }}
          categories={categories}
          categoriesError={categoriesError}
          onChange={setComponents}
          error={err(errors.items)}
          kaliError={err(errors.kaliPerTop)}
        />

        <SizesField
          idPrefix="product"
          options={sizeOptions}
          loadError={sizesData.error}
          onRetry={() => void sizesData.reload()}
          onAddSize={isAdmin ? addSize : undefined}
          value={values.sizes}
          error={err(errors.sizes)}
          onChange={(sizes) => {
            setSizesTouched(true);
            update('sizes', sizes);
          }}
        />

        {formError !== null && (
          <p role="alert" className="rounded-md bg-danger-50 px-3 py-2 text-label text-danger">
            {errorMessage(formError)}
          </p>
        )}
      </form>
    </Drawer>
  );
};
