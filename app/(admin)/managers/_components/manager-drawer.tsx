'use client';

import { useMemo, useState, type FormEvent } from 'react';
import { Button } from '@/components/ui/button';
import { Drawer } from '@/components/ui/drawer';
import { Field, Input, Select, describedBy } from '@/components/ui/field';
import { ApiError, api, errorMessage } from '@/lib/api';
import { ROLES, ROLE_HELP, ROLE_LABEL } from '@/lib/constants';
import { useT } from '@/lib/i18n';
import type { Role, User } from '@/lib/types';
import {
  MANAGER_FIELD_ORDER,
  emptyManagerForm,
  managerToForm,
  validateManager,
  type ManagerFormErrors,
  type ManagerFormValues,
} from './manager-form';

interface ManagerDrawerProps {
  open: boolean;
  manager: User | null;
  managers: User[];
  /** The logged-in admin cannot change their own role (the backend refuses it). */
  currentUserId: number | undefined;
  onClose: () => void;
  onSaved: (user: User, isNew: boolean) => void;
}

const FIELD_ID: Record<keyof ManagerFormValues, string> = {
  fullName: 'manager-name',
  email: 'manager-email',
  phone: 'manager-phone',
  role: 'manager-role',
  password: 'manager-password',
};

export const ManagerDrawer = ({ open, manager, managers, currentUserId, onClose, onSaved }: ManagerDrawerProps) => {
  const isNew = !manager;
  const isSelf = !!manager && manager.userId === currentUserId;
  const [values, setValues] = useState<ManagerFormValues>(() => (manager ? managerToForm(manager) : emptyManagerForm()));
  const [errors, setErrors] = useState<ManagerFormErrors>({});
  // Raw error, turned into text at render time so it follows the language toggle.
  const [formError, setFormError] = useState<unknown>(null);
  const t = useT();
  // Field errors are stored as English keys and translated when shown.
  const err = (key?: string) => (key ? t(key) : undefined);
  const [submitted, setSubmitted] = useState(false);
  const [saving, setSaving] = useState(false);

  const takenEmails = useMemo(
    () => new Set(managers.filter((m) => m.userId !== manager?.userId).map((m) => m.email.toLowerCase())),
    [managers, manager],
  );

  const update = <K extends keyof ManagerFormValues>(key: K, value: ManagerFormValues[K]) => {
    const next = { ...values, [key]: value };
    setValues(next);
    setFormError(null);
    if (submitted) setErrors(validateManager(next, takenEmails, isNew).errors ?? {});
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (saving) return;
    setSubmitted(true);
    const result = validateManager(values, takenEmails, isNew);
    if (result.errors) {
      setErrors(result.errors);
      const first = MANAGER_FIELD_ORDER.find((k) => result.errors[k]);
      if (first) document.getElementById(FIELD_ID[first])?.focus();
      return;
    }
    const d = result.data;
    setSaving(true);
    try {
      const user = isNew
        ? await api.createUser({ fullName: d.fullName, email: d.email, phone: d.phone || undefined, password: d.password, role: d.role })
        : await api.updateUser(manager.userId, {
            fullName: d.fullName,
            phone: d.phone,
            ...(isSelf ? {} : { role: d.role }),
            ...(d.password ? { password: d.password } : {}),
          });
      onSaved(user, isNew);
    } catch (e) {
      if (e instanceof ApiError && e.status === 409) {
        setErrors({ email: 'Another login already uses this email' });
        document.getElementById(FIELD_ID.email)?.focus();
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
      title={isNew ? t('Add manager') : t('Edit manager')}
      description={isNew ? t('Create a login for someone who updates a department.') : ROLE_LABEL[manager.role] ? t(ROLE_LABEL[manager.role]) : manager.role}
      footer={
        <>
          <Button onClick={onClose} disabled={saving}>
            {t('Cancel')}
          </Button>
          <Button variant="primary" type="submit" form="manager-form" disabled={saving}>
            {saving ? t('Saving…') : isNew ? t('Add manager') : t('Save changes')}
          </Button>
        </>
      }
    >
      <form id="manager-form" noValidate onSubmit={handleSubmit} className="flex flex-col gap-5">
        <Field id="manager-name" label={t('Full name')} required error={err(errors.fullName)}>
          <Input
            id="manager-name"
            value={values.fullName}
            invalid={Boolean(errors.fullName)}
            aria-required="true"
            aria-describedby={describedBy('manager-name', undefined, errors.fullName)}
            autoComplete="off"
            placeholder={t('e.g. Kavita Joshi')}
            onChange={(e) => update('fullName', e.target.value)}
          />
        </Field>

        <Field
          id="manager-email"
          label={t('Email')}
          required
          help={isNew ? t('They log in with this email.') : t('The login email cannot be changed.')}
          error={err(errors.email)}
        >
          <Input
            id="manager-email"
            type="email"
            autoComplete="off"
            value={values.email}
            disabled={!isNew}
            invalid={Boolean(errors.email)}
            aria-required="true"
            aria-describedby={describedBy('manager-email', true, errors.email)}
            placeholder="name@example.com"
            onChange={(e) => update('email', e.target.value)}
          />
        </Field>

        <Field id="manager-phone" label={t('Mobile number')} optional error={err(errors.phone)}>
          <div className="relative">
            <span aria-hidden className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-body text-ink-muted">
              +91
            </span>
            <Input
              id="manager-phone"
              type="tel"
              inputMode="numeric"
              autoComplete="off"
              maxLength={10}
              value={values.phone}
              invalid={Boolean(errors.phone)}
              aria-describedby={describedBy('manager-phone', undefined, errors.phone)}
              className="tabular pl-11"
              placeholder="98290 41122"
              onChange={(e) => update('phone', e.target.value.replace(/\D/g, '').slice(0, 10))}
            />
          </div>
        </Field>

        <Field
          id="manager-role"
          label={t('Role')}
          help={isSelf ? t('You cannot change your own role.') : t(ROLE_HELP[values.role])}
          error={err(errors.role)}
        >
          <Select
            id="manager-role"
            value={values.role}
            disabled={isSelf}
            aria-describedby={describedBy('manager-role', true, errors.role)}
            onChange={(e) => update('role', e.target.value as Role)}
          >
            {ROLES.map((r) => (
              <option key={r} value={r}>
                {t(ROLE_LABEL[r])}
              </option>
            ))}
          </Select>
        </Field>

        <Field
          id="manager-password"
          label={isNew ? t('Password') : t('New password')}
          required={isNew}
          optional={!isNew}
          help={isNew ? t('At least 8 characters. Share it with them; they use it to log in.') : t('Leave blank to keep the current password.')}
          error={err(errors.password)}
        >
          <Input
            id="manager-password"
            type="password"
            autoComplete="new-password"
            value={values.password}
            invalid={Boolean(errors.password)}
            aria-required={isNew || undefined}
            aria-describedby={describedBy('manager-password', true, errors.password)}
            onChange={(e) => update('password', e.target.value)}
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
