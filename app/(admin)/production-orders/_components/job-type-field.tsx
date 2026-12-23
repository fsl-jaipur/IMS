'use client';

import { Plus } from 'lucide-react';
import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Field, Input, Select, describedBy } from '@/components/ui/field';
import { api, errorMessage } from '@/lib/api';
import type { Msg } from '@/lib/cutting';
import { useT } from '@/lib/i18n';
import { checkNewType } from '@/lib/job-work';
import type { JobWorkType } from '@/lib/types';
import { tm } from './msg';

interface JobTypeFieldProps {
  types: JobWorkType[];
  /** Chosen type id as text, '' = none. */
  value: string;
  error: Msg | undefined;
  disabled: boolean;
  onChange: (typeId: string) => void;
  /** A new type was saved: the list has to load it. */
  onAdded: (type: JobWorkType) => void;
}

/** What is done on the pieces: Embroidery, Handwork, … A new kind can be added on the spot. */
export const JobTypeField = ({ types, value, error, disabled, onChange, onAdded }: JobTypeFieldProps) => {
  const t = useT();
  const [adding, setAdding] = useState(false);
  const [name, setName] = useState('');
  const [nameError, setNameError] = useState<Msg | undefined>();
  const [addError, setAddError] = useState<unknown>(null);
  const [saving, setSaving] = useState(false);

  const finish = (type: JobWorkType) => {
    onChange(String(type.typeId));
    setAdding(false);
    setName('');
  };
  const add = async () => {
    const check = checkNewType(name, types);
    setNameError(check.error);
    setAddError(null);
    if (check.error) return document.getElementById('new-job-type')?.focus();
    if (check.existing) return finish(check.existing);
    setSaving(true);
    try {
      const type = await api.createJobWorkType(name.trim().replace(/\s+/g, ' '));
      onAdded(type);
      finish(type);
    } catch (e) {
      setAddError(e);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div>
      <Field id="assign-job-type" label={t('Type of work')} required error={tm(t, error)}>
        <Select
          id="assign-job-type"
          value={value}
          invalid={Boolean(error)}
          disabled={disabled}
          aria-required="true"
          aria-describedby={describedBy('assign-job-type', undefined, tm(t, error))}
          onChange={(e) => onChange(e.target.value)}
        >
          <option value="">{t('Choose')}</option>
          {types.map((x) => (
            <option key={x.typeId} value={String(x.typeId)}>
              {x.name}
            </option>
          ))}
        </Select>
      </Field>
      {!adding ? (
        <Button size="sm" className="mt-2" disabled={disabled} onClick={() => setAdding(true)}>
          <Plus aria-hidden size={16} strokeWidth={1.8} />
          {t('Add a type of work')}
        </Button>
      ) : (
        <div className="mt-3 rounded-md border border-border bg-surface-50 p-3">
          <Field id="new-job-type" label={t('New type of work')} required error={tm(t, nameError)}>
            <Input
              id="new-job-type"
              autoComplete="off"
              maxLength={50}
              placeholder={t('e.g. Zari work')}
              value={name}
              invalid={Boolean(nameError)}
              aria-describedby={describedBy('new-job-type', undefined, tm(t, nameError))}
              onChange={(e) => {
                setName(e.target.value);
                setNameError(undefined);
              }}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  void add();
                }
              }}
            />
          </Field>
          {addError !== null && <p className="mt-1 text-caption text-danger">{errorMessage(addError)}</p>}
          <div className="mt-2 flex gap-2">
            <Button size="sm" variant="primary" onClick={() => void add()} disabled={saving}>
              {saving ? t('Saving…') : t('Save type')}
            </Button>
            <Button size="sm" onClick={() => setAdding(false)} disabled={saving}>
              {t('Cancel')}
            </Button>
          </div>
        </div>
      )}
    </div>
  );
};
