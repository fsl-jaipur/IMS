'use client';

import { useState } from 'react';
import { Segmented } from '@/components/ui/segmented';
import { api, errorMessage } from '@/lib/api';
import { cn } from '@/lib/cn';
import { fabricKey } from '@/lib/fabric';
import { WIDTHS, WIDTH_LABEL, type FabricWidth } from '@/lib/garment';
import { t as tNow, useT } from '@/lib/i18n';
import { toast } from '@/lib/toast-store';

interface WidthPickerProps {
  /** Makes the radio buttons a group of their own. */
  name: string;
  value: FabricWidth | '';
  disabled?: boolean;
  onChange: (w: FabricWidth) => void;
}

/** Large / Small width of a fabric in meters. */
export const WidthPicker = ({ name, value, disabled, onChange }: WidthPickerProps) => {
  const t = useT();
  return (
    <Segmented
      name={name}
      legend={t('Fabric width')}
      options={WIDTHS.map((w) => ({ value: w, label: t(WIDTH_LABEL[w]) }))}
      value={value}
      disabled={disabled}
      hint={t('Cutting uses it to estimate how many pieces the fabric makes.')}
      onChange={onChange}
    />
  );
};

interface SavedWidthProps {
  productCode: string;
  /** Only Top fabric has a width. */
  item: 'Top';
  value: FabricWidth | null;
  /** Keeps two pickers for the same fabric on one page apart. */
  idPrefix: string;
  onSaved: () => void;
}

/** The width of fabric that was received already: a choice here is saved at once, for the whole bundle. */
export const SavedWidth = ({ productCode, item, value, idPrefix, onSaved }: SavedWidthProps) => {
  const t = useT();
  const [saving, setSaving] = useState<FabricWidth | null>(null);
  const [error, setError] = useState<unknown>(null);
  const save = async (w: FabricWidth) => {
    if (saving || w === value) return;
    setSaving(w);
    setError(null);
    try {
      await api.setFabricWidth(productCode, item, w);
      toast(() => tNow('{code}: {item} saved as {width}', { code: productCode, item: tNow(item), width: tNow(WIDTH_LABEL[w]) }));
      onSaved();
    } catch (e) {
      setError(e);
    } finally {
      setSaving(null);
    }
  };
  return (
    <div>
      <WidthPicker name={`${idPrefix}-${fabricKey(item)}-width`} value={saving ?? value ?? ''} disabled={saving !== null} onChange={(w) => void save(w)} />
      {error !== null && (
        <p role="alert" className="mt-1 text-caption text-danger">
          {errorMessage(error)}
        </p>
      )}
    </div>
  );
};
