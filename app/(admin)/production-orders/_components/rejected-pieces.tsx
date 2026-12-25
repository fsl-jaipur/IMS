'use client';

import { RotateCcw, Undo2 } from 'lucide-react';
import { useRef, useState } from 'react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardHeader } from '@/components/ui/card';
import { Input } from '@/components/ui/field';
import { IconButton } from '@/components/ui/icon-button';
import { api, errorMessage } from '@/lib/api';
import { cn } from '@/lib/cn';
import { formatDateTime, formatNumber } from '@/lib/format';
import { tn, useT } from '@/lib/i18n';
import { countStatus, splitEntries, type RejectedPiece, type RejectionEntry } from '@/lib/renewals';
import { newRequestKey } from './msg';

interface RejectedPiecesCardProps {
  productCode: string;
  path: string;
  entries: RejectionEntry[] | null;
  error: string | null;
  canEdit: boolean;
  /** `key` is the English message. */
  onSaved: (key: string, vars: Record<string, string | number>) => void;
}

/** Every rejected piece with its number. Tick the ones that are good again and renew them. */
export const RejectedPiecesCard = ({ productCode, path, entries, error, canEdit, onSaved }: RejectedPiecesCardProps) => {
  const t = useT();
  const [picked, setPicked] = useState<number[]>([]);
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState<unknown>(null);
  const [showUsed, setShowUsed] = useState(false);
  const requestKey = useRef(newRequestKey());

  if (error) {
    return (
      <Card className="mb-6">
        <CardHeader title={t('Rejected pieces')} />
        <p role="alert" className="px-4 pb-5 pt-2 text-body text-danger sm:px-6">{error}</p>
      </Card>
    );
  }
  if (!entries || entries.length === 0) return null;

  const { open, used } = splitEntries(entries);
  // A piece someone else renewed in the meantime is no longer chosen.
  const rejectedIds = new Set(entries.flatMap((e) => e.pieces.filter((p) => p.status === 'REJECTED').map((p) => p.pieceId)));
  const chosen = picked.filter((id) => rejectedIds.has(id));
  const waiting = countStatus(entries, 'RENEWED');

  const pick = (ids: number[]) => {
    setPicked(ids);
    setFailed(null);
    requestKey.current = newRequestKey();
  };
  const run = async (job: () => Promise<unknown>, done: () => void) => {
    if (busy) return;
    setBusy(true);
    setFailed(null);
    try {
      await job();
      requestKey.current = newRequestKey();
      done();
    } catch (e) {
      setFailed(e);
    } finally {
      setBusy(false);
    }
  };
  const renew = () =>
    run(
      () => api.renewPieces(productCode, path, { pieceIds: chosen, ...(note.trim() ? { note: note.trim() } : {}) }, requestKey.current),
      () => {
        setPicked([]);
        setNote('');
        onSaved(chosen.length === 1 ? '{code}: {n} piece renewed' : '{code}: {n} pieces renewed', { n: formatNumber(chosen.length) });
      },
    );
  const undo = (p: RejectedPiece) =>
    run(
      () => api.cancelRenew(productCode, path, [p.pieceId], newRequestKey()),
      () => onSaved('{code}: {piece} is rejected again', { piece: p.pieceNo }),
    );

  const entryRow = (e: RejectionEntry) => {
    const ids = e.pieces.filter((p) => p.status === 'REJECTED').map((p) => p.pieceId);
    const what = [e.part ? t(e.part) : e.item ? t(e.item) : '', e.size ?? ''].filter(Boolean).join(' ');
    return (
      <li key={e.rejectionId} className="px-4 py-3 sm:px-6">
        <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
          <p className="text-label text-ink">
            {what}
            {e.part === 'Kali' && ` · ${t('sets')}`}
            {e.reason && <span className="font-normal text-danger"> · {e.reason}</span>}
          </p>
          <p className="text-caption text-ink-muted">{[e.by, e.at && formatDateTime(e.at)].filter(Boolean).join(' · ')}</p>
        </div>
        <ul className="mt-2 flex flex-wrap gap-2">
          {e.pieces.map((p) => (
            <li key={p.pieceId}>
              {p.status === 'REJECTED' ? (
                <label
                  className={cn(
                    'inline-flex min-h-9 items-center gap-2 rounded-md border px-3 text-label',
                    canEdit && 'cursor-pointer',
                    chosen.includes(p.pieceId) ? 'border-brand bg-fabric-50 text-fabric-700' : 'border-border-strong text-ink',
                  )}
                >
                  {canEdit && (
                    <input
                      type="checkbox"
                      className="h-4 w-4 accent-brand"
                      checked={chosen.includes(p.pieceId)}
                      disabled={busy}
                      onChange={(ev) => pick(ev.target.checked ? [...chosen, p.pieceId] : chosen.filter((x) => x !== p.pieceId))}
                    />
                  )}
                  <span className="tabular">{p.pieceNo}</span>
                </label>
              ) : (
                <span
                  className="inline-flex min-h-9 items-center gap-2 rounded-md border border-border bg-surface-50 px-3 text-label text-ink-muted"
                  title={[p.note, p.renewedBy, p.renewedAt && formatDateTime(p.renewedAt)].filter(Boolean).join(' · ') || undefined}
                >
                  <span className="tabular">{p.pieceNo}</span>
                  <Badge tone={p.status === 'RENEWED' ? 'ok' : 'muted'}>{t(p.status === 'RENEWED' ? 'Renewed' : 'Used again')}</Badge>
                  {canEdit && p.status === 'RENEWED' && (
                    <IconButton label={t('Undo renew of {piece}', { piece: p.pieceNo })} disabled={busy} onClick={() => void undo(p)}>
                      <Undo2 size={16} strokeWidth={1.8} />
                    </IconButton>
                  )}
                </span>
              )}
            </li>
          ))}
          {canEdit && ids.length > 1 && (
            <li>
              <Button size="sm" disabled={busy} onClick={() => pick([...new Set([...chosen, ...ids])])}>
                {t('Choose all {n}', { n: formatNumber(ids.length) })}
              </Button>
            </li>
          )}
        </ul>
      </li>
    );
  };

  return (
    <Card className="mb-6">
      <CardHeader
        title={t('Rejected pieces')}
        subtitle={
          waiting > 0
            ? tn(t, waiting, '{n} renewed piece is waiting to be used', '{n} renewed pieces are waiting to be used', { n: formatNumber(waiting) })
            : canEdit
              ? t('Tick the pieces that are good again and renew them. Work goes on in this department.')
              : undefined
        }
      />
      {open.length === 0 && <p className="px-4 pb-3 pt-2 text-body text-ink-muted sm:px-6">{t('No rejected pieces are left here.')}</p>}
      <ul className="mt-2 divide-y divide-border">{open.map(entryRow)}</ul>
      {canEdit && chosen.length > 0 && (
        <div className="flex flex-wrap items-center gap-2 border-t border-border bg-surface-50 px-4 py-3 sm:px-6">
          <Input
            aria-label={t('What was done to the pieces?')}
            autoComplete="off"
            maxLength={200}
            placeholder={t('What was done? e.g. Stain washed')}
            value={note}
            disabled={busy}
            className="min-w-0 flex-1 basis-56"
            onChange={(ev) => {
              setNote(ev.target.value);
              requestKey.current = newRequestKey();
            }}
          />
          <Button variant="primary" loading={busy} onClick={() => void renew()}>
            {!busy && <RotateCcw aria-hidden size={16} strokeWidth={1.8} />}
            {tn(t, chosen.length, 'Renew {n} piece', 'Renew {n} pieces', { n: formatNumber(chosen.length) })}
          </Button>
        </div>
      )}
      {failed !== null && (
        <p role="alert" className="mx-4 mb-3 mt-3 rounded-md bg-danger-50 px-3 py-2 text-label text-danger sm:mx-6">
          {errorMessage(failed)}
        </p>
      )}
      {used.length > 0 && (
        <div className="border-t border-border px-4 py-3 sm:px-6">
          <Button size="sm" aria-expanded={showUsed} onClick={() => setShowUsed((x) => !x)}>
            {showUsed ? t('Hide pieces used again') : t('Show pieces used again ({n})', { n: formatNumber(used.reduce((n, e) => n + e.pieces.length, 0)) })}
          </Button>
        </div>
      )}
      {showUsed && <ul className="divide-y divide-border border-t border-border">{used.map(entryRow)}</ul>}
    </Card>
  );
};
