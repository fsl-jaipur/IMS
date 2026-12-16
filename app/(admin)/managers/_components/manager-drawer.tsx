'use client';

import { useMemo, useState, type FormEvent } from 'react';
import { Button } from '@/components/ui/button';
import { Drawer } from '@/components/ui/drawer';
import { Field, Input, Select, describedBy } from '@/components/ui/field';
import { ApiError, api, errorMessage } from '@/lib/api';
import { ROLES, ROLE_HELP, ROLE_LABEL } from '@/lib/constants';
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
  const [formError, setFormError] = useState<string | null>(null);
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
    } catch (err) {
      if (err instanceof ApiError && err.status === 409) {
        setErrors({ email: 'Another login already uses this email' });
        document.getElementById(FIELD_ID.email)?.focus();
      } else {
        setFormError(errorMessage(err));
      }
      setSaving(false);
    }
  };

  return (
    <Drawer
      open={open}
      onClose={saving ? () => undefined : onClose}
      title={isNew ? 'Add manager' : 'Edit manager'}
      description={isNew ? 'Create a login for someone who updates a department.' : ROLE_LABEL[manager.role]}
      footer={
        <>
          <Button onClick={onClose} disabled={saving}>
            Cancel
          </Button>
          <Button variant="primary" type="submit" form="manager-form" disabled={saving}>
            {saving ? 'Saving…' : isNew ? 'Add manager' : 'Save changes'}
          </Button>
        </>
      }
    >
      <form id="manager-form" noValidate onSubmit={handleSubmit} className="flex flex-col gap-5">
        <Field id="manager-name" label="Full name" required error={errors.fullName}>
          <Input
            id="manager-name"
            value={values.fullName}
            invalid={Boolean(errors.fullName)}
            aria-required="true"
            aria-describedby={describedBy('manager-name', undefined, errors.fullName)}
            autoComplete="off"
            placeholder="e.g. Kavita Joshi"
            onChange={(e) => update('fullName', e.target.value)}
          />
        </Field>

        <Field
          id="manager-email"
          label="Email"
          required
          help={isNew ? 'They log in with this email.' : 'The login email cannot be changed.'}
          error={errors.email}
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

        <Field id="manager-phone" label="Mobile number" optional error={errors.phone}>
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
          label="Role"
          help={isSelf ? 'You cannot change your own role.' : ROLE_HELP[values.role]}
          error={errors.role}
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
                {ROLE_LABEL[r]}
              </option>
            ))}
          </Select>
        </Field>

        <Field
          id="manager-password"
          label={isNew ? 'Password' : 'New password'}
          required={isNew}
          optional={!isNew}
          help={isNew ? 'At least 8 characters. Share it with them; they use it to log in.' : 'Leave blank to keep the current password.'}
          error={errors.password}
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

        {formError && (
          <p role="alert" className="rounded-md bg-danger-50 px-3 py-2 text-label text-danger">
            {formError}
          </p>
        )}
      </form>
    </Drawer>
  );
};
