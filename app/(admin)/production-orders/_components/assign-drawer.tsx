'use client';

import { UserPlus } from 'lucide-react';
import { useEffect, useRef, useState, type FormEvent } from 'react';
import { Button } from '@/components/ui/button';
import { Drawer } from '@/components/ui/drawer';
import { Field, Input, Select, describedBy } from '@/components/ui/field';
import { api, errorMessage, type OutsourceBody } from '@/lib/api';
import { cn } from '@/lib/cn';
import type { LineKey, SendFormErrors, SendFormValues } from '@/lib/cutting';
import { alreadyDone, validateGive, type GiveSource } from '@/lib/job-work';
import type { RejectedPiece } from '@/lib/renewals';
import { JobTypeField } from './job-type-field';
import { lineSender } from '@/lib/send-lines';
import { OutsourceLines, doneText } from './outsource-lines';
import { validateAssign, validateWorker, type AssignErrors, type AssignValues, type DeptConfig } from '@/lib/departments';
import { formatNumber } from '@/lib/format';
import { useT } from '@/lib/i18n';
import type { Employee, JobWorkType, WorkType } from '@/lib/types';
import type { Msg } from '@/lib/cutting';
import { newRequestKey, tm } from './msg';

interface AssignDrawerProps {
  open: boolean;
  config: DeptConfig;
  productCode: string;
  /** Pieces that can be given out: per item + size, and finished ones that go for more work. */
  lines: GiveSource[];
  /** Renewed pieces per line key: they can be chosen one by one. */
  renewed?: Record<string, RejectedPiece[]>;
  /** "More work" on one finished assignment: its pieces are filled in. */
  startWith?: { key: string; outsource: boolean } | null;
  /** Job Work: kinds of work. null = this department or backend has none. */
  jobTypes?: JobWorkType[] | null;
  jobTypesError?: string | null;
  onTypeAdded?: (type: JobWorkType) => void;
  /** Companies already used for this product, offered while typing. */
  companies?: string[];
  onClose: () => void;
  onSaved: (pieces: number, workerName: string | null) => void;
}

const LABELS = {
  STITCHING: { title: 'Assign to tailor · {code}', worker: 'Tailor', add: 'Add a tailor', none: 'Choose a tailor' },
  JOB_WORK: { title: 'Assign to worker · {code}', worker: 'Worker', add: 'Add a worker', none: 'No specific worker' },
  FINISHING: { title: '', worker: '', add: '', none: '' },
} as const;

/**
 * Give pieces of one item + size to a worker. The pieces keep the size they were cut in.
 * A new worker can be added on the spot.
 */
export const AssignDrawer = ({
  open,
  config,
  productCode,
  lines,
  renewed = {},
  startWith = null,
  jobTypes = null,
  jobTypesError = null,
  onTypeAdded,
  companies = [],
  onClose,
  onSaved,
}: AssignDrawerProps) => {
  const t = useT();
  const L = LABELS[config.code];
  const start = startWith ? lines.find((l) => l.key === startWith.key) : undefined;
  const [values, setValues] = useState<AssignValues>({
    line: start?.key ?? (lines.length === 1 ? lines[0].key : ''),
    employeeId: '',
    qty: start ? String(start.notAssigned) : '',
  });
  // Job Work: done in the factory (In-House) or sent to an outside company (Outsource).
  const canOutsource = config.code === 'JOB_WORK';
  const [workType, setWorkType] = useState<WorkType>(startWith?.outsource ? 'OUTSOURCE' : 'IN_HOUSE');
  const [typeId, setTypeId] = useState('');
  const [typeError, setTypeError] = useState<Msg | undefined>();
  const typeName = jobTypes?.find((x) => String(x.typeId) === typeId)?.name;
  /** The kind of work has to be chosen as soon as the backend knows kinds of work. */
  const checkType = (): Msg | undefined => (jobTypes && !typeId ? { key: 'Choose the type of work' } : undefined);
  const extras = (l: GiveSource) => ({
    ...(typeId ? { jobWorkTypeId: Number(typeId) } : {}),
    ...(l.fromAssignmentId !== undefined ? { fromAssignmentId: l.fromAssignmentId } : {}),
  });
  /** Renewed pieces chosen for this worker (their ids). */
  const [picked, setPicked] = useState<number[]>([]);
  const outsource = canOutsource && workType === 'OUTSOURCE';
  const [company, setCompany] = useState('');
  const [companyError, setCompanyError] = useState<Msg | undefined>();
  const [errors, setErrors] = useState<AssignErrors>({});
  const [formError, setFormError] = useState<unknown>(null);
  const [submitted, setSubmitted] = useState(false);
  const [saving, setSaving] = useState(false);
  const requestKey = useRef(newRequestKey());
  // Outsource: any number of items and sizes go to one company. The backend takes one per request, so they are sent
  // one by one; `sent` holds what already went when one of them is refused. The lines stay as they were on opening.
  const [outLines] = useState(() => lines);
  const [outValues, setOutValues] = useState<SendFormValues>(start ? { [start.key]: String(start.notAssigned) } : {});
  const [outErrors, setOutErrors] = useState<SendFormErrors>({});
  const [sent, setSent] = useState<SendFormValues>({});
  const sender = useRef(
    lineSender((body: OutsourceBody, key: string) => api.outsourcePieces(productCode, body, key), newRequestKey),
  );
  const outOpen = outLines.filter((l) => !sent[l.key]);
  const checkOut = (v: SendFormValues) => validateGive(v, outOpen);
  const sentTotal = Object.values(sent).reduce((n, v) => n + Number(v), 0);
  const outTotal = outOpen.reduce((n, l) => n + (Number(outValues[l.key]) || 0), 0);
  const changeOut = (next: SendFormValues) => {
    for (const { key } of outOpen) if (next[key] !== outValues[key]) sender.current.changed(key);
    setOutValues(next);
    setFormError(null);
    if (submitted) setOutErrors(checkOut(next).errors ?? {});
  };
  /** Chosen pieces that already had this kind of work: allowed (it may need doing again), but said. */
  const repeated = typeName ? (outsource ? outOpen.filter((l) => Number(outValues[l.key]) > 0) : lines.filter((l) => l.key === values.line)).filter((l) => alreadyDone(l, typeName)) : [];
  /** Closing after a part went still counts as saved: the page behind has to show it. */
  const closeForm = () => (sentTotal > 0 ? onSaved(sentTotal, company.trim()) : onClose());

  const [workers, setWorkers] = useState<Employee[] | null>(null);
  const [workersError, setWorkersError] = useState<unknown>(null);
  const [adding, setAdding] = useState(false);
  const [newWorker, setNewWorker] = useState({ name: '', code: '' });
  const [workerErrors, setWorkerErrors] = useState<Partial<Record<'name' | 'code', Msg>>>({});
  const [addError, setAddError] = useState<unknown>(null);
  const [savingWorker, setSavingWorker] = useState(false);

  useEffect(() => {
    if (!open || workers) return;
    api
      .listEmployees(config.workerType!)
      .then(setWorkers)
      .catch(setWorkersError);
  }, [open, workers, config.workerType]);

  const chosen = lines.find((l) => l.key === values.line);
  const renewedHere = chosen && chosen.fromAssignmentId === undefined ? (renewed[chosen.key] ?? []) : [];
  const usedIds = renewedHere.filter((p) => picked.includes(p.pieceId)).map((p) => p.pieceId);
  const check = (v: AssignValues): ReturnType<typeof validateAssign> => {
    const result = validateAssign(v, lines, !!config.workerRequired);
    if (result.errors || result.body.qty >= usedIds.length) return result;
    return { errors: { qty: { key: 'You chose {n} renewed pieces. Enter at least {n}.', vars: { n: usedIds.length } } } };
  };
  const checkCompany = (name: string): Msg | undefined =>
    name.trim().length < 2
      ? { key: 'Enter the company name' }
      : name.trim().length > 150
        ? { key: 'Keep the company name under 150 characters' }
        : undefined;

  const change = (next: AssignValues) => {
    setValues(next);
    setFormError(null);
    requestKey.current = newRequestKey();
    if (submitted) setErrors(check(next).errors ?? {});
  };

  const addWorker = async () => {
    const e = validateWorker(newWorker.name, newWorker.code);
    setWorkerErrors(e);
    if (Object.keys(e).length) {
      document.getElementById(e.name ? 'new-worker-name' : 'new-worker-code')?.focus();
      return;
    }
    setSavingWorker(true);
    setAddError(null);
    try {
      const created = await api.createEmployee({
        employeeName: newWorker.name.trim(),
        employeeType: config.workerType!,
        ...(newWorker.code.trim() ? { employeeCode: newWorker.code.trim() } : {}),
      });
      setWorkers((w) => [...(w ?? []), created].sort((a, b) => a.employeeName.localeCompare(b.employeeName)));
      change({ ...values, employeeId: String(created.employeeId) });
      setAdding(false);
      setNewWorker({ name: '', code: '' });
      setTimeout(() => document.getElementById('assign-worker')?.focus(), 0);
    } catch (err) {
      setAddError(err);
    } finally {
      setSavingWorker(false);
    }
  };

  const sendToCompany = async () => {
    const problem = checkCompany(company);
    const noType = checkType();
    setTypeError(noType);
    const result = checkOut(outValues);
    setCompanyError(problem);
    setOutErrors(result.errors ?? {});
    if (noType || problem || result.errors) {
      const bad = outOpen.find((l) => result.errors?.lines?.[l.key]) ?? outOpen[0];
      document.getElementById(noType ? 'assign-job-type' : problem || !bad ? 'assign-company' : `outsource-${bad.key.replace(/\W+/g, '-')}`)?.focus();
      return;
    }
    setFormError(null);
    setSaving(true);
    const companyName = company.trim();
    const entries = result.entries.map(({ source: l, qty }) => ({ id: l.key, body: { item: l.item, ...(l.size ? { size: l.size } : {}), companyName, qty, ...extras(l) } }));
    const r = await sender.current.run(entries);
    const done = { ...sent, ...Object.fromEntries(entries.filter((e) => r.sent.includes(e.id)).map((e) => [e.id, String(e.body.qty)])) };
    if (r.error === null) return onSaved(Object.values(done).reduce((n, v) => n + Number(v), 0), companyName);
    setSent(done);
    setFormError(r.error);
    setSaving(false);
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (saving) return;
    setSubmitted(true);
    if (outsource) return sendToCompany();
    const result = check(values);
    const noType = checkType();
    setTypeError(noType);
    if (result.errors || noType) {
      setErrors(result.errors ?? {});
      const first = (['line', 'employeeId', 'qty'] as const).find((k) => result.errors?.[k]);
      document.getElementById(noType || !first ? 'assign-job-type' : { line: 'assign-line', employeeId: 'assign-worker', qty: 'assign-qty' }[first])?.focus();
      return;
    }
    setErrors({});
    setSaving(true);
    try {
      await api.assignPieces(productCode, config.path, { ...result.body, ...(chosen ? extras(chosen) : {}), ...(usedIds.length > 0 ? { rejectedPieceIds: usedIds } : {}) }, requestKey.current);
      const name = workers?.find((w) => w.employeeId === result.body.employeeId)?.employeeName ?? null;
      onSaved(result.body.qty, name);
    } catch (e) {
      setFormError(e);
      setSaving(false);
    }
  };

  return (
    <Drawer
      open={open}
      onClose={saving ? () => undefined : closeForm}
      title={t(start ? 'More work · {code}' : L.title, { code: productCode })}
      description={
        outsource
          ? t('Send any items and sizes to one outside company. The date and time are recorded for you. When they come back, use Record work.')
          : t('Give pieces of one item and size to a worker. You record their finished pieces later.')
      }
      footer={
        <>
          <Button onClick={closeForm} disabled={saving}>
            {sentTotal > 0 ? t('Close') : t('Cancel')}
          </Button>
          <Button variant="primary" type="submit" form="assign-form" disabled={saving || adding || Boolean(jobTypesError)}>
            {saving ? t('Saving…') : outsource ? (outTotal > 0 ? t('Send {n} pieces to company', { n: formatNumber(outTotal) }) : t('Send to company')) : t('Assign pieces')}
          </Button>
        </>
      }
    >
      <form id="assign-form" noValidate onSubmit={handleSubmit} className="flex flex-col gap-5">
        {canOutsource && (
          <fieldset>
            <legend className="mb-1.5 text-label text-ink">{t('Where is the work done?')}</legend>
            <div className="inline-flex rounded-md border border-border-strong p-0.5">
              {(['IN_HOUSE', 'OUTSOURCE'] as const).map((w) => (
                <label
                  key={w}
                  className={cn(
                    'inline-flex h-8 cursor-pointer items-center rounded-sm px-3 text-label',
                    workType === w ? 'bg-brand text-white' : 'text-ink hover:bg-surface-100',
                  )}
                >
                  <input
                    type="radio"
                    name="assign-work-type"
                    className="sr-only"
                    checked={workType === w}
                    disabled={saving || sentTotal > 0}
                    onChange={() => {
                      setWorkType(w);
                      // Each option has its own field (worker / company): empty the one that is no longer shown.
                      if (w === 'OUTSOURCE') change({ ...values, employeeId: '' });
                      else setCompany('');
                      setCompanyError(undefined);
                      setFormError(null);
                      requestKey.current = newRequestKey();
                    }}
                  />
                  {w === 'IN_HOUSE' ? t('In-House') : t('Outsource')}
                </label>
              ))}
            </div>
          </fieldset>
        )}

        {jobTypes && (
          <JobTypeField
            types={jobTypes}
            value={typeId}
            error={typeError}
            disabled={saving || sentTotal > 0}
            onChange={(id) => {
              setTypeId(id);
              setTypeError(undefined);
              setFormError(null);
              requestKey.current = newRequestKey();
              for (const l of outOpen) sender.current.changed(l.key);
            }}
            onAdded={(type) => onTypeAdded?.(type)}
          />
        )}
        {jobTypesError && (
          <p role="alert" className="rounded-md bg-danger-50 px-3 py-2 text-label text-danger">
            {jobTypesError}
          </p>
        )}

        {!outsource && (
        <Field id="assign-line" label={t('Item and size')} required error={tm(t, errors.line)}>
          <Select
            id="assign-line"
            value={values.line}
            invalid={Boolean(errors.line)}
            aria-required="true"
            aria-describedby={describedBy('assign-line', undefined, tm(t, errors.line))}
            onChange={(e) => {
              setPicked([]);
              change({ ...values, line: e.target.value as LineKey | '' });
            }}
          >
            <option value="">{t('Choose')}</option>
            {lines.map((l) => (
              <option key={l.key} value={l.key}>
                {l.done
                  ? t('{item} {size} · {n} finished: {work}', { item: t(l.item), size: l.size ?? '', n: formatNumber(l.notAssigned), work: doneText(t, l) }).replace(/\s{2,}/g, ' ')
                  : l.size
                  ? t('{item} {size} · {n} waiting', { item: t(l.item), size: l.size, n: formatNumber(l.notAssigned) })
                  : t('{item} · {n} waiting', { item: t(l.item), n: formatNumber(l.notAssigned) })}
              </option>
            ))}
          </Select>
        </Field>
        )}

        {outsource ? (
          <>
          <Field id="assign-company" label={t('Company name')} required error={tm(t, companyError)}>
            <Input
              id="assign-company"
              autoComplete="off"
              maxLength={150}
              placeholder={t('e.g. Shree Works')}
              value={company}
              list="outsource-companies"
              disabled={saving || sentTotal > 0}
              invalid={Boolean(companyError)}
              aria-required="true"
              aria-describedby={describedBy('assign-company', undefined, tm(t, companyError))}
              onChange={(e) => {
                setCompany(e.target.value);
                setFormError(null);
                for (const l of outOpen) sender.current.changed(l.key);
                if (submitted) setCompanyError(checkCompany(e.target.value));
              }}
            />
            <datalist id="outsource-companies">
              {companies.map((c) => (
                <option key={c} value={c} />
              ))}
            </datalist>
          </Field>
          <OutsourceLines lines={outLines} renewed={Object.fromEntries(Object.entries(renewed).map(([k, v]) => [k, v.length]))} sent={sent} values={outValues} errors={outErrors} disabled={saving} onChange={changeOut} />
          </>
        ) : (
        <div>
          <Field
            id="assign-worker"
            label={t(L.worker)}
            required={config.workerRequired}
            optional={!config.workerRequired}
            error={tm(t, errors.employeeId)}
          >
            <Select
              id="assign-worker"
              value={values.employeeId}
              invalid={Boolean(errors.employeeId)}
              disabled={!workers}
              aria-describedby={describedBy('assign-worker', undefined, tm(t, errors.employeeId))}
              onChange={(e) => change({ ...values, employeeId: e.target.value })}
            >
              <option value="">{workers ? t(L.none) : t('Loading')}</option>
              {(workers ?? []).map((w) => (
                <option key={w.employeeId} value={String(w.employeeId)}>
                  {w.employeeCode ? `${w.employeeName} (${w.employeeCode})` : w.employeeName}
                </option>
              ))}
            </Select>
          </Field>
          {workersError !== null && <p className="mt-1 text-caption text-danger">{errorMessage(workersError)}</p>}
          {workers && workers.length === 0 && !adding && (
            <p className="mt-1 text-caption text-ink-muted">{t('No workers yet. Add the first one.')}</p>
          )}
          {!adding ? (
            <Button size="sm" className="mt-2" onClick={() => setAdding(true)}>
              <UserPlus aria-hidden size={16} strokeWidth={1.8} />
              {t(L.add)}
            </Button>
          ) : (
            <div className="mt-3 rounded-md border border-border bg-surface-50 p-3">
              <p className="mb-2 text-label text-ink">{t(L.add)}</p>
              <div className="grid gap-2 sm:grid-cols-[1fr_140px]">
                <Field id="new-worker-name" label={t('Name')} required error={tm(t, workerErrors.name)}>
                  <Input
                    id="new-worker-name"
                    autoComplete="off"
                    maxLength={150}
                    value={newWorker.name}
                    invalid={Boolean(workerErrors.name)}
                    aria-describedby={describedBy('new-worker-name', undefined, tm(t, workerErrors.name))}
                    onChange={(e) => setNewWorker({ ...newWorker, name: e.target.value })}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        void addWorker();
                      }
                    }}
                  />
                </Field>
                <Field id="new-worker-code" label={t('Worker code')} optional error={tm(t, workerErrors.code)}>
                  <Input
                    id="new-worker-code"
                    autoComplete="off"
                    maxLength={50}
                    placeholder={t('e.g. T-12')}
                    value={newWorker.code}
                    invalid={Boolean(workerErrors.code)}
                    onChange={(e) => setNewWorker({ ...newWorker, code: e.target.value })}
                  />
                </Field>
              </div>
              {addError !== null && <p className="mt-1 text-caption text-danger">{errorMessage(addError)}</p>}
              <div className="mt-2 flex gap-2">
                <Button size="sm" variant="primary" onClick={() => void addWorker()} disabled={savingWorker}>
                  {savingWorker ? t('Saving…') : t('Save worker')}
                </Button>
                <Button size="sm" onClick={() => setAdding(false)} disabled={savingWorker}>
                  {t('Cancel')}
                </Button>
              </div>
            </div>
          )}
        </div>
        )}

        {!outsource && (
        <Field
          id="assign-qty"
          label={t('Pieces to give')}
          required
          help={chosen ? t('{n} waiting to be assigned', { n: formatNumber(chosen.notAssigned) }) : undefined}
          error={tm(t, errors.qty)}
        >
          <div className="flex items-center gap-2">
            <Input
              id="assign-qty"
              inputMode="numeric"
              autoComplete="off"
              placeholder="0"
              value={values.qty}
              invalid={Boolean(errors.qty)}
              aria-required="true"
              aria-describedby={describedBy('assign-qty', !!chosen, tm(t, errors.qty))}
              className="tabular w-32"
              onChange={(e) => change({ ...values, qty: e.target.value.trim() })}
            />
            {chosen && (
              <Button size="sm" onClick={() => change({ ...values, qty: String(chosen.notAssigned) })}>
                {t('Give all {n}', { n: formatNumber(chosen.notAssigned) })}
              </Button>
            )}
          </div>
        </Field>
        )}

        {!outsource && renewedHere.length > 0 && (
          <fieldset>
            <legend className="mb-1.5 text-label text-ink">{t('Renewed pieces')}</legend>
            <div className="flex flex-wrap gap-2">
              {renewedHere.map((p) => (
                <label key={p.pieceId} className="inline-flex min-h-9 cursor-pointer items-center gap-2 rounded-md border border-border-strong px-3 text-label text-ink">
                  <input
                    type="checkbox"
                    className="h-4 w-4 accent-brand"
                    checked={usedIds.includes(p.pieceId)}
                    onChange={(e) => {
                      const next = e.target.checked ? [...usedIds, p.pieceId] : usedIds.filter((x) => x !== p.pieceId);
                      setPicked(next);
                      // Choosing more renewed pieces than the number typed raises it.
                      change({ ...values, qty: next.length > (Number(values.qty) || 0) ? String(next.length) : values.qty });
                    }}
                  />
                  <span className="tabular">{p.pieceNo}</span>
                </label>
              ))}
            </div>
            <p className="mt-1.5 text-caption text-ink-muted">{t('Tick the ones this worker gets. If you tick none, new pieces go first.')}</p>
          </fieldset>
        )}
        {typeName && repeated.length > 0 && (
          <p role="status" className="rounded-md bg-warning-50 px-3 py-2 text-label text-ink">
            {t('{work} was already done on: {items}. Send them only if it has to be done again.', {
              work: typeName,
              items: repeated.map((l) => `${t(l.item)} ${l.size ?? ''}`.trim()).join(', '),
            })}
          </p>
        )}
        {outsource && sentTotal > 0 && (
          <p role="status" className="rounded-md bg-warning-50 px-3 py-2 text-label text-ink">
            {t('{n} pieces were sent. The rest was not. Try again, or close.', { n: formatNumber(sentTotal) })}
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
