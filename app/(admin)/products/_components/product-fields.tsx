'use client';

import { Plus, RefreshCw } from 'lucide-react';
import { useState, type KeyboardEvent } from 'react';
import { Button } from '@/components/ui/button';
import { Checkbox, FieldGroup, Input, Select } from '@/components/ui/field';
import { errorMessage } from '@/lib/api';
import { checkSizeName } from '@/lib/sizes';
import { ITEMS } from '@/lib/constants';
import { categoryOptions, type GarmentCategory } from '@/lib/garment';
import { useT } from '@/lib/i18n';
import type { Item, Size } from '@/lib/types';
import { Loader } from '@/components/ui/loader';

export interface ComponentsValue {
  items: Item[];
  hasTopLining: boolean;
  hasBottomLining: boolean;
  /** The Top has Kali panels. Needs Top. */
  hasKali: boolean;
  /** Kali pieces per Top (1–100), as typed. */
  kaliPerTop: string;
  /** Garment category codes, '' = not chosen. */
  topCategory: string;
  bottomCategory: string;
}

type LinedItem = 'Top' | 'Bottom';
const LINING_KEY: Record<LinedItem, 'hasTopLining' | 'hasBottomLining'> = { Top: 'hasTopLining', Bottom: 'hasBottomLining' };
const CATEGORY_KEY: Record<LinedItem, 'topCategory' | 'bottomCategory'> = { Top: 'topCategory', Bottom: 'bottomCategory' };

interface ComponentsFieldProps {
  idPrefix: string;
  value: ComponentsValue;
  onChange: (next: ComponentsValue) => void;
  error?: string;
  disabled?: boolean;
  /** Components that can't be unticked any more, with the reason shown under them. */
  lockedItems?: Partial<Record<Item, string>>;
  /** Lining that can't change any more, with the reason. */
  lockedLining?: Partial<Record<LinedItem, string>>;
  /** Kali can't change any more (the Top is cut), with the reason. */
  lockedKali?: string;
  kaliError?: string;
  /** null while they load, or when the backend does not have them. */
  categories?: GarmentCategory[] | null;
  /** Why the categories could not be loaded, so the dropdown is not just missing. */
  categoriesError?: string | null;
}

/** Top / Bottom / Dupatta, with "With lining" under Top and Bottom. At least one is needed. */
export const ComponentsField = ({ idPrefix, value, onChange, error, disabled, lockedItems = {}, lockedLining = {}, lockedKali, kaliError, categories, categoriesError }: ComponentsFieldProps) => {
  const t = useT();

  const toggleItem = (item: Item, on: boolean) => {
    const items = ITEMS.filter((i) => (i === item ? on : value.items.includes(i)));
    // Unticking Top / Bottom clears its lining (and the Top's Kali) too: there is nothing left to line.
    const top = items.includes('Top');
    onChange({
      items,
      hasTopLining: top && value.hasTopLining,
      hasBottomLining: items.includes('Bottom') && value.hasBottomLining,
      hasKali: top && value.hasKali,
      kaliPerTop: top && value.hasKali ? value.kaliPerTop : '',
      topCategory: top ? value.topCategory : '',
      bottomCategory: items.includes('Bottom') ? value.bottomCategory : '',
    });
  };

  return (
    <FieldGroup
      id={`${idPrefix}-items`}
      legend={t('Components')}
      required
      help={t('Tick what this product is made of. Cutting cuts a lining part only where lining is ticked.')}
      error={error}
    >
      <div className="flex w-full flex-col gap-3">
        {ITEMS.map((item) => {
          const on = value.items.includes(item);
          const itemLock = on ? lockedItems[item] : undefined;
          const lined = item === 'Top' || item === 'Bottom' ? (item as LinedItem) : null;
          const liningLock = lined ? lockedLining[lined] : undefined;
          return (
            <div key={item}>
              <Checkbox
                id={`${idPrefix}-item-${item}`}
                label={t(item)}
                help={itemLock}
                checked={on}
                disabled={disabled || Boolean(itemLock)}
                aria-invalid={Boolean(error) || undefined}
                onChange={(e) => toggleItem(item, e.target.checked)}
              />
              {lined === 'Top' && !categories && categoriesError && (
                <p role="alert" className="ml-6 mt-2 text-caption text-danger">
                  {t('Could not load garment categories')}: {categoriesError}
                </p>
              )}
              {/* Always there, like lining and Kali, so nobody has to find it by ticking. */}
              {lined && categories && (
                <div className="ml-6 mt-2 max-w-xs">
                  <label htmlFor={`${idPrefix}-category-${lined}`} className="mb-1 block text-label text-ink">
                    {t('{item} category', { item: t(lined) })}
                  </label>
                  <Select
                    id={`${idPrefix}-category-${lined}`}
                    value={value[CATEGORY_KEY[lined]]}
                    disabled={disabled || !on}
                    aria-describedby={`${idPrefix}-category-${lined}-help`}
                    onChange={(e) => onChange({ ...value, [CATEGORY_KEY[lined]]: e.target.value })}
                  >
                    <option value="">{t('Not chosen yet')}</option>
                    {categoryOptions(categories, lined, value[CATEGORY_KEY[lined]]).map((c) => (
                      <option key={c.code} value={c.code}>
                        {c.name}
                      </option>
                    ))}
                  </Select>
                  <p id={`${idPrefix}-category-${lined}-help`} className="mt-1 text-caption font-normal text-ink-muted">
                    {on ? t('Cutting uses it to estimate how many pieces the fabric makes.') : t('Tick {item} first.', { item: t(lined) })}
                  </p>
                </div>
              )}
              {lined && (
                <div className="ml-6 mt-2">
                  <Checkbox
                    id={`${idPrefix}-lining-${lined}`}
                    label={t(lined === 'Top' ? 'Top lining' : 'Bottom lining')}
                    help={on ? liningLock : t('Tick {item} first.', { item: t(lined) })}
                    checked={on && value[LINING_KEY[lined]]}
                    disabled={disabled || !on || Boolean(liningLock)}
                    onChange={(e) => onChange({ ...value, [LINING_KEY[lined]]: e.target.checked })}
                  />
                </div>
              )}
              {item === 'Top' && (
                <div className="ml-6 mt-2">
                  <Checkbox
                    id={`${idPrefix}-kali`}
                    label={t('Kali')}
                    help={on ? (lockedKali ?? t('Small panels cut in single pieces; a set of them goes into each Top.')) : t('Tick {item} first.', { item: t('Top') })}
                    checked={on && value.hasKali}
                    disabled={disabled || !on || Boolean(lockedKali)}
                    // Unticking empties the number: it means nothing without Kali.
                    onChange={(e) => onChange({ ...value, hasKali: e.target.checked, kaliPerTop: e.target.checked ? value.kaliPerTop : '' })}
                  />
                  {on && value.hasKali && (
                    <div className="ml-6 mt-2">
                      <label htmlFor={`${idPrefix}-kali-per-top`} className="mb-1 block text-label text-ink">
                        {t('Kali pieces per Top')}
                      </label>
                      <Input
                        id={`${idPrefix}-kali-per-top`}
                        inputMode="numeric"
                        autoComplete="off"
                        placeholder={t('e.g. 16')}
                        className="tabular w-28"
                        value={value.kaliPerTop}
                        invalid={Boolean(kaliError)}
                        disabled={disabled || Boolean(lockedKali)}
                        aria-required="true"
                        aria-describedby={kaliError ? `${idPrefix}-kali-per-top-error` : undefined}
                        onChange={(e) => onChange({ ...value, kaliPerTop: e.target.value.trim() })}
                      />
                      {kaliError && (
                        <p id={`${idPrefix}-kali-per-top-error`} role="alert" className="mt-1 text-caption text-danger">
                          {kaliError}
                        </p>
                      )}
                    </div>
                  )}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </FieldGroup>
  );
};

interface SizesFieldProps {
  idPrefix: string;
  /** Size names to choose from, in order. Null while they load. */
  options: Size[] | null;
  loadError?: string | null;
  onRetry?: () => void;
  value: Size[];
  onChange: (next: Size[]) => void;
  error?: string;
  disabled?: boolean;
  /** Sizes that can't be unticked any more, with the reason. */
  lockedSizes?: Partial<Record<Size, string>>;
  /**
   * Admin only: create a new size in the Sizes list. Resolves once it is saved; the new size is
   * then ticked. Left out for other roles, who see a note to ask an admin.
   */
  onAddSize?: (name: Size) => Promise<void>;
}

/** The sizes a product comes in, as checkboxes. At least one is needed. */
export const SizesField = ({
  idPrefix,
  options,
  loadError,
  onRetry,
  value,
  onChange,
  error,
  disabled,
  lockedSizes = {},
  onAddSize,
}: SizesFieldProps) => {
  const t = useT();
  const toggle = (size: Size, on: boolean) =>
    onChange((options ?? []).filter((s) => (s === size ? on : value.includes(s))));
  const locked = Object.entries(lockedSizes).filter(([s]) => value.includes(s));

  return (
    <FieldGroup
      id={`${idPrefix}-sizes`}
      legend={t('Sizes')}
      required
      help={t('Departments can record only these sizes for this product.')}
      error={error}
    >
      {loadError ? (
        <div className="flex flex-wrap items-center gap-3">
          <p role="alert" className="text-label text-danger">
            {loadError}
          </p>
          {onRetry && (
            <Button size="sm" onClick={onRetry}>
              <RefreshCw aria-hidden size={14} strokeWidth={1.8} />
              {t('Try again')}
            </Button>
          )}
        </div>
      ) : options === null ? (
        <p className="flex items-center gap-2 text-label text-ink-muted">
          <Loader variant="inline" />
          {t('Loading sizes…')}
        </p>
      ) : options.length === 0 ? (
        <p className="text-label text-ink-muted">{t('No sizes yet. An admin adds them on the Sizes page.')}</p>
      ) : (
        <div className="flex w-full flex-col gap-2">
          <div className="flex flex-wrap gap-x-6 gap-y-2">
            {options.map((size) => (
              <Checkbox
                key={size}
                id={`${idPrefix}-size-${size}`}
                label={size}
                checked={value.includes(size)}
                disabled={disabled || (value.includes(size) && Boolean(lockedSizes[size]))}
                aria-invalid={Boolean(error) || undefined}
                onChange={(e) => toggle(size, e.target.checked)}
              />
            ))}
          </div>
          {locked.length > 0 && (
            <p className="text-caption font-normal text-ink-muted">
              {t('Already in production, so these can’t be removed: {sizes}', { sizes: locked.map(([s]) => s).join(', ') })}
            </p>
          )}
        </div>
      )}
      {options !== null && !loadError && (
        onAddSize ? (
          <AddSize
            idPrefix={idPrefix}
            existing={options}
            disabled={disabled}
            onAdd={async (name) => {
              await onAddSize(name);
              onChange([...value.filter((s) => s !== name), name]);
            }}
          />
        ) : (
          <p className="text-caption font-normal text-ink-muted">{t('Need another size? Ask an admin to add it on the Sizes page.')}</p>
        )
      )}
    </FieldGroup>
  );
};

interface AddSizeProps {
  idPrefix: string;
  existing: Size[];
  disabled?: boolean;
  onAdd: (name: Size) => Promise<void>;
}

/** "+ Add size" that opens a small name box. Not a <form>: it sits inside the product form. */
const AddSize = ({ idPrefix, existing, disabled, onAdd }: AddSizeProps) => {
  const t = useT();
  const [open, setOpen] = useState(false);
  const [name, setName] = useState('');
  // An English key from checkSizeName, or the backend's error.
  const [problem, setProblem] = useState<unknown>(null);
  const [saving, setSaving] = useState(false);
  const inputId = `${idPrefix}-new-size`;

  const close = () => {
    setOpen(false);
    setName('');
    setProblem(null);
  };

  const save = async () => {
    if (saving) return;
    const clean = name.trim().toUpperCase();
    const check = checkSizeName(clean, existing.map((n) => ({ name: n, isActive: true })));
    if (check) {
      setProblem(check);
      document.getElementById(inputId)?.focus();
      return;
    }
    setSaving(true);
    try {
      await onAdd(clean);
      close();
    } catch (e) {
      setProblem(e);
    } finally {
      setSaving(false);
    }
  };

  const onKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    // Enter would submit the product form around it.
    if (e.key === 'Enter') {
      e.preventDefault();
      void save();
    } else if (e.key === 'Escape') {
      e.stopPropagation();
      close();
    }
  };

  if (!open) {
    return (
      <Button size="sm" variant="ghost" className="-ml-3 text-brand" disabled={disabled} onClick={() => setOpen(true)}>
        <Plus aria-hidden size={14} strokeWidth={1.8} />
        {t('Add size')}
      </Button>
    );
  }

  const message = problem === null ? null : typeof problem === 'string' ? t(problem) : errorMessage(problem);
  return (
    <div className="flex w-full flex-col gap-1.5">
      <label htmlFor={inputId} className="text-caption text-ink-muted">
        {t('New size')}
      </label>
      <div className="flex items-center gap-2">
        <Input
          id={inputId}
          autoFocus
          value={name}
          maxLength={10}
          invalid={message !== null}
          aria-describedby={message ? `${inputId}-error` : undefined}
          placeholder={t('e.g. 3XL')}
          className="w-32 uppercase placeholder:normal-case"
          onChange={(e) => {
            setName(e.target.value.toUpperCase());
            setProblem(null);
          }}
          onKeyDown={onKeyDown}
        />
        <Button size="sm" variant="primary" loading={saving} onClick={() => void save()}>
          {t('Add')}
        </Button>
        <Button size="sm" disabled={saving} onClick={close}>
          {t('Cancel')}
        </Button>
      </div>
      {message && (
        <p id={`${inputId}-error`} className="text-caption text-danger">
          {message}
        </p>
      )}
    </div>
  );
};
