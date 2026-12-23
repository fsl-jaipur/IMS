'use client';

import { useRef, useState, type FormEvent } from 'react';
import { Button } from '@/components/ui/button';
import { Drawer } from '@/components/ui/drawer';
import { Field, Input, describedBy } from '@/components/ui/field';
import { api, errorMessage } from '@/lib/api';
import { validateWork, type WorkErrors, type WorkValues } from '@/lib/departments';
import { formatNumber } from '@/lib/format';
import { useT } from '@/lib/i18n';
import type { Assignment } from '@/lib/types';
import { newRequestKey, tm } from './msg';

interface RecordWorkDrawerProps {
  open: boolean;
  /** The department's own API path: stitching | job-work. */
  stagePath: string;
  assignment: Assignment | null;
  onClose: () => void;
  onSaved: (done: number, rejected: number) => void;
}

/** Add a worker's finished and rejected pieces to their assignment. */
export const RecordWorkDrawer = ({ open, stagePath, assignment, onClose, onSaved }: RecordWorkDrawerProps) => {
  const t = useT();
  const [values, setValues] = useState<WorkValues>({ completed: '', rejected: '', reason: '' });
  const [errors, setErrors] = useState<WorkErrors>({});
  const [formError, setFormError] = useState<unknown>(null);
  const [submitted, setSubmitted] = useState(false);
  const [saving, setSaving] = useState(false);
  const requestKey = useRef(newRequestKey());
  const open_ = assignment?.openQty ?? 0;

  const change = (next: WorkValues) => {
    setValues(next);
    setFormError(null);
    requestKey.current = newRequestKey();
    if (submitted) setErrors(validateWork(next, open_).errors ?? {});
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (saving || !assignment) return;
    setSubmitted(true);
    const result = validateWork(values, open_);
    if (result.errors) {
      setErrors(result.errors);
      const first = (['completed', 'rejected', 'reason'] as const).find((k) => result.errors[k]) ?? 'completed';
      document.getElementById(`work-${first}`)?.focus();
      return;
    }
    setErrors({});
    setSaving(true);
    try {
      await api.recordWork(assignment.productCode, stagePath, assignment.assignmentId, result.body, requestKey.current);
      onSaved(result.body.completedQty, result.body.rejectedQty);
    } catch (e) {
      setFormError(e);
      setSaving(false);
    }
  };

  const who = assignment?.employeeName ?? t('No specific worker');
  const showReason = Number(values.rejected) > 0 || Boolean(values.reason) || Boolean(errors.reason);

  return (
    <Drawer
      open={open}
      onClose={saving ? () => undefined : onClose}
      title={t('Record work · {name}', { name: who })}
      description={
        assignment
          ? t('{item} {size} · {open} of {given} pieces still open', {
              item: t(assignment.item),
              size: assignment.size ?? '',
              open: formatNumber(assignment.openQty),
              given: formatNumber(assignment.assignedQty),
            })
          : undefined
      }
      footer={
        <>
          <Button onClick={onClose} disabled={saving}>
            {t('Cancel')}
          </Button>
          <Button variant="primary" type="submit" form="work-form" disabled={saving}>
            {saving ? t('Saving…') : t('Save work')}
          </Button>
        </>
      }
    >
      <form id="work-form" noValidate onSubmit={handleSubmit} className="flex flex-col gap-5">
        {errors.form && (
          <p role="alert" className="rounded-md bg-danger-50 px-3 py-2 text-label text-danger">
            {tm(t, errors.form)}
          </p>
        )}
        <Field id="work-completed" label={t('Finished pieces')} error={tm(t, errors.completed)}>
          <div className="flex items-center gap-2">
            <Input
              id="work-completed"
              inputMode="numeric"
              autoComplete="off"
              placeholder="0"
              value={values.completed}
              invalid={Boolean(errors.completed)}
              aria-describedby={describedBy('work-completed', undefined, tm(t, errors.completed))}
              className="tabular w-32"
              onChange={(e) => change({ ...values, completed: e.target.value.trim() })}
            />
            <Button size="sm" onClick={() => change({ ...values, completed: String(open_), rejected: '' })}>
              {t('All {n} finished', { n: formatNumber(open_) })}
            </Button>
          </div>
        </Field>
        <Field id="work-rejected" label={t('Rejected pieces')} optional error={tm(t, errors.rejected)}>
          <Input
            id="work-rejected"
            inputMode="numeric"
            autoComplete="off"
            placeholder="0"
            value={values.rejected}
            invalid={Boolean(errors.rejected)}
            aria-describedby={describedBy('work-rejected', undefined, tm(t, errors.rejected))}
            className="tabular w-32"
            onChange={(e) => change({ ...values, rejected: e.target.value.trim() })}
          />
        </Field>
        {showReason && (
          <Field id="work-reason" label={t('Reason for rejection')} required error={tm(t, errors.reason)}>
            <Input
              id="work-reason"
              autoComplete="off"
              maxLength={500}
              placeholder={t('e.g. Stain, wrong stitch, torn')}
              value={values.reason}
              invalid={Boolean(errors.reason)}
              aria-required="true"
              aria-describedby={describedBy('work-reason', undefined, tm(t, errors.reason))}
              onChange={(e) => change({ ...values, reason: e.target.value })}
            />
          </Field>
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
