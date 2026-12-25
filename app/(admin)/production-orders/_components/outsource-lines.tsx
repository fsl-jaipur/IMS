'use client';

import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/field';
import { Table, TBody, TD, TH, THead, TR } from '@/components/ui/table';
import type { SendFormErrors, SendFormValues } from '@/lib/cutting';
import { formatNumber } from '@/lib/format';
import { useT, type T } from '@/lib/i18n';
import type { GiveSource } from '@/lib/job-work';
import { tm } from './msg';

interface OutsourceLinesProps {
  /** Everything that can be given out: new pieces, and finished ones for more work. */
  lines: GiveSource[];
  /** Renewed pieces inside a line's new pieces, by line key. */
  renewed?: Record<string, number>;
  /** Lines that already went to the company, with their pieces. */
  sent: SendFormValues;
  values: SendFormValues;
  errors: SendFormErrors;
  disabled: boolean;
  onChange: (next: SendFormValues) => void;
}

/** "Embroidery (Label chunariya) → Handwork (Ramesh)": what was already done on finished pieces. */
export const doneText = (t: T, source: GiveSource): string =>
  (source.done ?? []).map((d) => [d.type ?? t('Job work'), d.by && `(${d.by})`].filter(Boolean).join(' ')).join(' → ');

/** Pieces per item and size for one company: some of them, or all with one button. */
export const OutsourceLines = ({ lines, renewed = {}, sent, values, errors, disabled, onChange }: OutsourceLinesProps) => {
  const t = useT();
  // Finished pieces are kept apart, so choosing all new pieces never sends finished ones for more work by accident.
  const groups = [
    { title: 'New pieces', rows: lines.filter((l) => !l.done) },
    { title: 'Finished, can go for more work', rows: lines.filter((l) => l.done) },
  ].filter((g) => g.rows.length > 0);
  return (
    <div className="flex flex-col gap-5">
      {errors.form && (
        <p role="alert" className="rounded-md bg-danger-50 px-3 py-2 text-label text-danger">
          {tm(t, errors.form)}
        </p>
      )}
      {groups.map(({ title, rows }) => {
        const open = rows.filter((l) => !sent[l.key]);
        return (
    <section key={title} aria-label={t(title)} className="flex flex-col gap-2">
      <div className="flex items-center justify-between gap-3">
        <h3 className="text-label text-ink">{t(title)}</h3>
        <Button
          size="sm"
          disabled={disabled || open.length === 0}
          onClick={() => onChange({ ...values, ...Object.fromEntries(open.map((l) => [l.key, String(l.notAssigned)])) })}
        >
          {t('Choose all')}
        </Button>
      </div>
      <Table label={t(title)}>
        <THead>
          <tr>
            <TH>{t('Item')}</TH>
            <TH>{t('Size')}</TH>
            <TH className="text-right">{t('Waiting')}</TH>
            <TH className="text-right">{t('Send now')}</TH>
          </tr>
        </THead>
        <TBody>
          {rows.map((l) => {
            const id = `outsource-${l.key.replace(/\W+/g, '-')}`;
            const err = tm(t, errors.lines?.[l.key]);
            return (
              <TR key={l.key} className="align-top">
                <TD>
                  {t(l.item)}
                  {(renewed[l.key] ?? 0) > 0 && <span className="block text-caption font-normal text-ink-muted">{t('{n} renewed', { n: formatNumber(renewed[l.key]) })}</span>}
                  {l.done && <span className="block text-caption font-normal text-ink-muted">{t('Done: {work}', { work: doneText(t, l) })}</span>}
                </TD>
                <TD className="whitespace-nowrap">{l.size ?? <span className="text-ink-muted">–</span>}</TD>
                <TD className="tabular text-right">{formatNumber(l.notAssigned)}</TD>
                <TD className="text-right">
                  {sent[l.key] ? (
                    <Badge tone="ok">{t('{n} sent', { n: formatNumber(Number(sent[l.key])) })}</Badge>
                  ) : (
                    <Input
                      id={id}
                      inputMode="numeric"
                      autoComplete="off"
                      placeholder="0"
                      value={values[l.key] ?? ''}
                      disabled={disabled}
                      invalid={Boolean(err)}
                      aria-label={t('{item} {size}: pieces to send', { item: t(l.item), size: l.size ?? '' }).replace(/\s+:/, ':').replace(/\s{2,}/g, ' ')}
                      aria-describedby={err ? `${id}-error` : undefined}
                      className="tabular ml-auto w-24"
                      onChange={(e) => onChange({ ...values, [l.key]: e.target.value.trim() })}
                    />
                  )}
                  {err && (
                    <p id={`${id}-error`} className="mt-1 text-caption text-danger">
                      {err}
                    </p>
                  )}
                </TD>
              </TR>
            );
          })}
        </TBody>
      </Table>
    </section>
        );
      })}
    </div>
  );
};
