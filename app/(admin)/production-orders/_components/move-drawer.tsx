'use client';

import { useState } from 'react';
import { Field, Input, Select, describedBy } from '@/components/ui/field';
import { api } from '@/lib/api';
import { cn } from '@/lib/cn';
import { STAGE_NAME } from '@/lib/constants';
import { formatNumber } from '@/lib/format';
import { useT } from '@/lib/i18n';
import type { MoveLine } from '@/lib/moves';
import type { StageCode } from '@/lib/types';
import { QtyLinesDrawer } from './qty-lines-drawer';

interface MoveDrawerProps {
  open: boolean;
  productCode: string;
  /** The department that sends: cutting | stitching | job-work | finishing. */
  path: string;
  /** Where the pieces may go. */
  targets: StageCode[];
  /** Chosen on opening. null = the user has to choose. */
  suggested: StageCode | null;
  /** Pieces finished here. */
  finished: MoveLine[];
  /** Pieces that arrived and nobody works on. */
  untouched: MoveLine[];
  onClose: () => void;
  onSaved: (pieces: number, to: StageCode) => void;
}

const sum = (lines: MoveLine[]) => lines.reduce((n, l) => n + l.max, 0);

/** Send pieces to any department: forward, back, or past one. */
export const MoveDrawer = ({ open, productCode, path, targets, suggested, finished, untouched, onClose, onSaved }: MoveDrawerProps) => {
  const t = useT();
  const [to, setTo] = useState<StageCode | ''>(suggested && targets.includes(suggested) ? suggested : targets.length === 1 ? targets[0] : '');
  const [toError, setToError] = useState(false);
  const [workDone, setWorkDone] = useState(finished.length > 0);
  const [reason, setReason] = useState('');
  const lines = workDone ? finished : untouched;
  const both = finished.length > 0 && untouched.length > 0;

  return (
    <QtyLinesDrawer
      open={open}
      formId="move-form"
      idPrefix="move"
      title="Send pieces · {code}"
      titleVars={{ code: productCode }}
      description="Choose where the pieces go. That department then marks them as received."
      maxLabel={workDone ? 'Ready' : 'Waiting'}
      inputLabel="Send now"
      inputAria="{item} {size}: pieces to send"
      fillLabel="Choose all"
      totalLabel={workDone ? '{n} pieces ready to send' : '{n} pieces nobody works on'}
      submitLabel="Send {n} pieces"
      emptySubmitLabel="Send pieces"
      overKey="Only {n} can be sent"
      emptyKey="Enter the pieces to send"
      lines={lines}
      linesId={workDone ? 'finished' : 'untouched'}
      requestContext={`${to}|${workDone}|${reason.trim()}`}
      checkTop={() => {
        if (to) return true;
        setToError(true);
        document.getElementById('move-to')?.focus();
        return false;
      }}
      top={
        <>
          <Field id="move-to" label={t('Send to')} required error={toError ? t('Choose the department') : undefined}>
            <Select
              id="move-to"
              value={to}
              invalid={toError}
              aria-required="true"
              aria-describedby={describedBy('move-to', undefined, toError ? 'error' : undefined)}
              onChange={(e) => {
                setTo(e.target.value as StageCode | '');
                setToError(false);
              }}
            >
              <option value="">{t('Choose')}</option>
              {targets.map((c) => (
                <option key={c} value={c}>
                  {t(STAGE_NAME[c])}
                </option>
              ))}
            </Select>
          </Field>
          {both && (
            <fieldset>
              <legend className="mb-1.5 text-label text-ink">{t('Which pieces?')}</legend>
              <div className="inline-flex flex-wrap rounded-md border border-border-strong p-0.5">
                {([true, false] as const).map((done) => (
                  <label
                    key={String(done)}
                    className={cn(
                      'inline-flex min-h-8 cursor-pointer items-center rounded-sm px-3 text-label',
                      workDone === done ? 'bg-brand text-white' : 'text-ink hover:bg-surface-100',
                    )}
                  >
                    <input type="radio" name="move-pieces" className="sr-only" checked={workDone === done} onChange={() => setWorkDone(done)} />
                    {t(done ? 'Finished here ({n})' : 'Not worked on here ({n})', { n: formatNumber(sum(done ? finished : untouched)) })}
                  </label>
                ))}
              </div>
            </fieldset>
          )}
          {!workDone && <p className="text-caption text-ink-muted">{t('These pieces go on without work here. Pieces with a worker or company cannot be sent.')}</p>}
          <Field id="move-reason" label={t('Reason')} optional>
            <Input id="move-reason" autoComplete="off" maxLength={200} placeholder={t('e.g. Stitch again')} value={reason} onChange={(e) => setReason(e.target.value)} />
          </Field>
        </>
      }
      submit={(entries, key) =>
        api.transferPieces(productCode, path, entries, key, { toDepartment: to as StageCode, workDone, ...(reason.trim() ? { reason: reason.trim() } : {}) })
      }
      onClose={onClose}
      onSaved={(n) => onSaved(n, to as StageCode)}
    />
  );
};
