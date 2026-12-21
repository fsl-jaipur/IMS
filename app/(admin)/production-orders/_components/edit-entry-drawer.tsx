'use client';

import { useState, type FormEvent } from 'react';
import { Button } from '@/components/ui/button';
import { Drawer } from '@/components/ui/drawer';
import { Field, Input, describedBy } from '@/components/ui/field';
import { api, errorMessage } from '@/lib/api';
import { checkCorrection } from '@/lib/corrections';
import type { Msg } from '@/lib/cutting';
import { useT } from '@/lib/i18n';
import { tm } from './msg';

export interface EditTarget {
  /** PATCH path, from correctionPath(). */
  path: string;
  /** Already translated: what is being corrected, e.g. "Received · Top M". */
  summary: string;
  /** Label of the number box (English key), e.g. 'Pieces' or 'Meters'. */
  label: string;
  /** Meters allow 2 decimals; pieces are whole. */
  decimals?: boolean;
  /** The body key for the number: qty (most), quantity (raw material) or meters (fabric used). */
  valueKey: 'qty' | 'quantity' | 'meters';
  current: number;
  /** Shown for rejections: the reason can be changed too. */
  reason?: string | null;
  /** Outsource: the company name can be changed too. */
  companyName?: string | null;
  /** Entries recorded together with this one that get the same correction (Bottom lining with its Bottom). */
  alsoPaths?: string[];
}

interface EditEntryDrawerProps {
  open: boolean;
  target: EditTarget | null;
  onClose: () => void;
  onSaved: () => void;
}

/** Correct one recorded entry: enter the new value (not the difference). 0 cancels the entry. */
export const EditEntryDrawer = ({ open, target, onClose, onSaved }: EditEntryDrawerProps) => {
  const t = useT();
  const [value, setValue] = useState(target ? String(target.current) : '');
  const [reason, setReason] = useState(target?.reason ?? '');
  const [company, setCompany] = useState(target?.companyName ?? '');
  const [errors, setErrors] = useState<Partial<Record<'value' | 'reason' | 'company', Msg>>>({});
  const [formError, setFormError] = useState<unknown>(null);
  const [saving, setSaving] = useState(false);

  if (!target) return null;
  const hasReason = target.reason !== undefined;
  const hasCompany = target.companyName !== undefined;
  const cancels = value.trim() !== '' && Number(value) === 0;

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (saving) return;
    const check = checkCorrection(value, !!target.decimals);
    const e: typeof errors = {};
    if (check.error) e.value = check.error;
    if (hasReason && reason.trim().length > 500) e.reason = { key: 'Keep the reason under 500 characters' };
    if (hasCompany && !cancels && company.trim().length < 2) e.company = { key: 'Enter the company name' };
    if (hasCompany && company.trim().length > 150) e.company = { key: 'Keep the company name under 150 characters' };
    setErrors(e);
    if (Object.keys(e).length) {
      document.getElementById(e.value ? 'edit-value' : e.company ? 'edit-company' : 'edit-reason')?.focus();
      return;
    }
    // Send only what changed.
    const body: Record<string, unknown> = {};
    if (check.value !== target.current) body[target.valueKey] = check.value;
    if (hasReason && reason.trim() !== (target.reason ?? '') && reason.trim()) body.reason = reason.trim();
    if (hasCompany && company.trim() !== (target.companyName ?? '') && company.trim()) body.companyName = company.trim();
    if (Object.keys(body).length === 0) {
      onClose();
      return;
    }
    setSaving(true);
    setFormError(null);
    try {
      for (const path of [target.path, ...(target.alsoPaths ?? [])]) await api.correctEntry(path, body);
      onSaved();
    } catch (err) {
      setFormError(err);
      setSaving(false);
    }
  };

  return (
    <Drawer
      open={open}
      onClose={saving ? () => undefined : onClose}
      title={t('Edit entry')}
      description={target.summary}
      footer={
        <>
          <Button onClick={onClose} disabled={saving}>
            {t('Cancel')}
          </Button>
          <Button variant={cancels ? 'danger' : 'primary'} type="submit" form="edit-entry-form" loading={saving}>
            {cancels ? t('Cancel this entry') : t('Save correction')}
          </Button>
        </>
      }
    >
      <form id="edit-entry-form" noValidate onSubmit={handleSubmit} className="flex flex-col gap-5">
        <Field
          id="edit-value"
          label={t(target.label)}
          required
          help={t('Enter the correct total for this entry, not the difference. Was {n}. 0 cancels the entry.', { n: target.current })}
          error={tm(t, errors.value)}
        >
          <Input
            id="edit-value"
            autoFocus
            inputMode={target.decimals ? 'decimal' : 'numeric'}
            autoComplete="off"
            className="tabular w-40"
            value={value}
            invalid={Boolean(errors.value)}
            aria-describedby={describedBy('edit-value', true, tm(t, errors.value))}
            onChange={(e) => {
              setValue(e.target.value.replace(',', '.'));
              setErrors({});
              setFormError(null);
            }}
          />
        </Field>

        {hasCompany && (
          <Field id="edit-company" label={t('Company name')} required error={tm(t, errors.company)}>
            <Input
              id="edit-company"
              autoComplete="off"
              maxLength={150}
              value={company}
              invalid={Boolean(errors.company)}
              aria-describedby={describedBy('edit-company', undefined, tm(t, errors.company))}
              onChange={(e) => setCompany(e.target.value)}
            />
          </Field>
        )}

        {hasReason && (
          <Field id="edit-reason" label={t('Reason')} optional error={tm(t, errors.reason)}>
            <Input
              id="edit-reason"
              autoComplete="off"
              maxLength={500}
              value={reason}
              invalid={Boolean(errors.reason)}
              aria-describedby={describedBy('edit-reason', undefined, tm(t, errors.reason))}
              onChange={(e) => setReason(e.target.value)}
            />
          </Field>
        )}

        {cancels && (
          <p role="status" className="rounded-md bg-warning-50 px-3 py-2 text-label text-ink">
            {t('Saving 0 cancels this entry. It stays in the history as edited.')}
          </p>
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
