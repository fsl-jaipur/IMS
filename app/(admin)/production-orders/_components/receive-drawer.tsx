'use client';

import { useState } from 'react';
import { Field, Select } from '@/components/ui/field';
import { api } from '@/lib/api';
import { STAGE_NAME } from '@/lib/constants';
import { formatNumber } from '@/lib/format';
import { useT } from '@/lib/i18n';
import type { Sender } from '@/lib/moves';
import { QtyLinesDrawer } from './qty-lines-drawer';

interface ReceiveDrawerProps {
  open: boolean;
  productCode: string;
  path: string;
  /** What is on its way here, per sending department. */
  senders: Sender[];
  /** English name of the department before this one, for a backend that does not name the sender. */
  usualSender: string;
  /** Tell the backend who sent them. Only a backend that lets pieces go to any department takes that field. */
  nameSender: boolean;
  onClose: () => void;
  onSaved: (pieces: number) => void;
}

/** Receive pieces: from one sending department at a time, so the count can be checked with them. */
export const ReceiveDrawer = ({ open, productCode, path, senders, usualSender, nameSender, onClose, onSaved }: ReceiveDrawerProps) => {
  const t = useT();
  const [index, setIndex] = useState(0);
  const sender = senders[index] ?? senders[0];
  const nameOf = (s: Sender | undefined) => t(s?.from ? STAGE_NAME[s.from] : usualSender);

  return (
    <QtyLinesDrawer
      open={open}
      formId="receive-pieces-form"
      idPrefix="recv"
      title="Receive pieces · {code}"
      titleVars={{ code: productCode }}
      description="Count the pieces that arrived from {dept} and enter them here."
      descriptionVars={{ dept: nameOf(sender) }}
      maxLabel="Sent, not received"
      inputLabel="Received now"
      inputAria="{item} {size}: pieces received"
      fillLabel="Receive all"
      totalLabel="{n} pieces waiting to be received"
      submitLabel="Receive {n} pieces"
      emptySubmitLabel="Receive pieces"
      overKey="Only {n} were sent and not received yet"
      emptyKey="Enter the pieces received"
      lines={sender?.lines ?? []}
      linesId={String(index)}
      top={
        senders.length > 1 ? (
          <Field id="receive-from" label={t('Sent by')}>
            <Select id="receive-from" value={String(index)} onChange={(e) => setIndex(Number(e.target.value))}>
              {senders.map((s, i) => (
                <option key={s.from ?? 'unknown'} value={String(i)}>
                  {t(s.pieces === 1 ? '{dept} · 1 piece' : '{dept} · {n} pieces', { dept: nameOf(s), n: formatNumber(s.pieces) })}
                </option>
              ))}
            </Select>
          </Field>
        ) : undefined
      }
      submit={(entries, key) => api.receivePieces(productCode, path, entries, key, nameSender ? (sender?.from ?? null) : null)}
      onClose={onClose}
      onSaved={onSaved}
    />
  );
};
