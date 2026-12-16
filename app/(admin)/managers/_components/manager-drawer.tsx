'use client';

import { useMemo, useState, type FormEvent } from 'react';
import { Button } from '@/components/ui/button';
import { Chip } from '@/components/ui/chip';
import { Drawer } from '@/components/ui/drawer';
import { Checkbox, Field, FieldGroup, Input, Select, describedBy } from '@/components/ui/field';
import { ROLES, ROLE_HELP } from '@/lib/constants';
import { toIsoDate } from '@/lib/format';
import type { Manager, ManagerRole } from '@/lib/types';
import {
  MANAGER_FIELD_ORDER,
  areaOptions,
  areasForRole,
  emptyManagerForm,
  managerToForm,
  validateManager,
  type ManagerFormErrors,
  type ManagerFormValues,
} from './manager-form';

interface ManagerDrawerProps {
  open: boolean;
  manager: Manager | null;
  managers: Manager[];
  onClose: () => void;
  onSave: (manager: Manager, isNew: boolean, linkSent: boolean) => void;
}

const FIELD_ID: Record<string, string> = {
  name: 'manager-name',
  phone: 'manager-phone',
  email: 'manager-email',
  role: 'manager-role',
  areas: 'manager-areas',
};

export const ManagerDrawer = ({ open, manager, managers, onClose, onSave }: ManagerDrawerProps) => {
  const [values, setValues] = useState<ManagerFormValues>(() =>
    manager ? managerToForm(manager) : emptyManagerForm(),
  );
  const [errors, setErrors] = useState<ManagerFormErrors>({});
  const [submitted, setSubmitted] = useState(false);

  const takenPhones = useMemo(
    () => new Set(managers.filter((m) => m.id !== manager?.id).map((m) => m.phone)),
    [managers, manager],
  );

  const apply = (next: ManagerFormValues) => {
    setValues(next);
    if (submitted) setErrors(validateManager(next, takenPhones).errors ?? {});
  };
  const update = <K extends keyof ManagerFormValues>(key: K, value: ManagerFormValues[K]) =>
    apply({ ...values, [key]: value });

  const changeRole = (role: ManagerRole) => apply({ ...values, role, areas: areasForRole(role, values.areas) });

  const toggleArea = (area: string) => {
    const next = values.areas.includes(area) ? values.areas.filter((a) => a !== area) : [...values.areas, area];
    update('areas', areaOptions(values.role).filter((o) => next.includes(o)));
  };

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setSubmitted(true);
    const result = validateManager(values, takenPhones);
    if (result.errors) {
      setErrors(result.errors);
      const first = MANAGER_FIELD_ORDER.find((k) => result.errors[k]);
      const el = first ? document.getElementById(FIELD_ID[first]) : null;
      (el?.querySelector<HTMLElement>('button') ?? el)?.focus();
      return;
    }
    const d = result.data;
    const isNew = !manager;
    const saved: Manager = {
      id: manager?.id ?? `m-${Date.now().toString(36)}`,
      name: d.name,
      phone: d.phone,
      email: d.email || undefined,
      role: d.role,
      areas: d.areas,
      status: isNew ? (d.sendLink ? 'Invited' : 'Active') : (manager?.status ?? 'Active'),
      createdAt: manager?.createdAt ?? toIsoDate(new Date()),
    };
    onSave(saved, isNew, isNew && d.sendLink);
  };

  const isEdit = Boolean(manager);
  const options = areaOptions(values.role);
  const lockedAll = values.role === 'Production manager';

  return (
    <Drawer
      open={open}
      onClose={onClose}
      title={isEdit ? 'Edit manager' : 'Add manager'}
      description={isEdit ? manager?.role : 'Give someone on the floor access to update stages.'}
      footer={
        <>
          <Button onClick={onClose}>Cancel</Button>
          <Button variant="primary" type="submit" form="manager-form">
            {isEdit ? 'Save changes' : 'Add manager'}
          </Button>
        </>
      }
    >
      <form id="manager-form" noValidate onSubmit={handleSubmit} className="flex flex-col gap-5">
        <Field id="manager-name" label="Full name" required error={errors.name}>
          <Input
            id="manager-name"
            value={values.name}
            invalid={Boolean(errors.name)}
            aria-required="true"
            aria-describedby={describedBy('manager-name', undefined, errors.name)}
            autoComplete="off"
            placeholder="e.g. Kavita Joshi"
            onChange={(e) => update('name', e.target.value)}
          />
        </Field>

        <Field
          id="manager-phone"
          label="Mobile number"
          required
          help="10 digits. The login link is sent here."
          error={errors.phone}
        >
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
              aria-required="true"
              aria-describedby={describedBy('manager-phone', true, errors.phone)}
              className="tabular pl-11"
              placeholder="98290 41122"
              onChange={(e) => update('phone', e.target.value.replace(/\D/g, '').slice(0, 10))}
            />
          </div>
        </Field>

        <Field id="manager-email" label="Email" optional error={errors.email}>
          <Input
            id="manager-email"
            type="email"
            autoComplete="off"
            value={values.email}
            invalid={Boolean(errors.email)}
            aria-describedby={describedBy('manager-email', undefined, errors.email)}
            placeholder="name@example.com"
            onChange={(e) => update('email', e.target.value)}
          />
        </Field>

        <Field id="manager-role" label="Role" help={ROLE_HELP[values.role]} error={errors.role}>
          <Select
            id="manager-role"
            value={values.role}
            aria-describedby={describedBy('manager-role', true, errors.role)}
            onChange={(e) => changeRole(e.target.value as ManagerRole)}
          >
            {ROLES.map((r) => (
              <option key={r} value={r}>
                {r}
              </option>
            ))}
          </Select>
        </Field>

        <div id="manager-areas">
          <FieldGroup
            id="manager-areas-group"
            legend="Looks after"
            required
            help={
              lockedAll
                ? 'A Production manager can update every stage.'
                : values.role === 'Store manager'
                  ? 'Fabric coming in and finished sets going out.'
                  : 'The stages this person records pieces for.'
            }
            error={errors.areas}
          >
            {options.map((area) => (
              <Chip
                key={area}
                tone={area === 'Fabric inward' || area === 'Finished goods' ? 'fabric' : 'production'}
                locked={lockedAll}
                pressed={lockedAll || values.areas.includes(area)}
                onToggle={() => toggleArea(area)}
              >
                {area}
              </Chip>
            ))}
          </FieldGroup>
        </div>

        {!isEdit && (
          <Checkbox
            id="manager-send-link"
            label="Send login link by SMS"
            help="They show as Invited until they log in for the first time."
            checked={values.sendLink}
            onChange={(e) => update('sendLink', e.target.checked)}
          />
        )}
      </form>
    </Drawer>
  );
};
