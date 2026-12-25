'use client';

import { Inbox, Send, XCircle } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardHeader } from '@/components/ui/card';
import { STAGE_NAME } from '@/lib/constants';
import { formatNumber } from '@/lib/format';
import { useT } from '@/lib/i18n';
import type { MoveLine, Sender } from '@/lib/moves';

interface ReturnedPiecesCardProps {
  /** On their way back, not received yet. */
  senders: Sender[];
  /** Received again and waiting in Cutting. */
  waiting: MoveLine[];
  canEdit: boolean;
  onReceive: () => void;
  /** Left out when the backend names no department to send to. */
  onSend?: () => void;
  onReject: () => void;
}

const sum = (lines: MoveLine[]) => lines.reduce((n, l) => n + l.max, 0);

/** Pieces other departments sent back to Cutting. They count per piece, apart from the parts cut. */
export const ReturnedPiecesCard = ({ senders, waiting, canEdit, onReceive, onSend, onReject }: ReturnedPiecesCardProps) => {
  const t = useT();
  if (senders.length === 0 && waiting.length === 0) return null;
  const list = (lines: MoveLine[]) => lines.map((l) => `${t(l.item)}${l.size ? ` ${l.size}` : ''} ${formatNumber(l.max)}`).join(' · ');
  return (
    <Card className="mb-6">
      <CardHeader title={t('Pieces sent back to Cutting')} subtitle={t('They are counted per piece and do not change the parts cut.')} />
      <ul className="mt-2 divide-y divide-border">
        {senders.map((s) => (
          <li key={s.from ?? 'unknown'} className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6">
            <div className="min-w-0">
              <p className="text-label text-ink">{t('{n} on the way from {dept}', { n: formatNumber(s.pieces), dept: t(s.from ? STAGE_NAME[s.from] : 'Stitching') })}</p>
              <p className="tabular text-caption text-ink-muted">{list(s.lines)}</p>
            </div>
          </li>
        ))}
        {waiting.length > 0 && (
          <li className="px-4 py-3 sm:px-6">
            <p className="text-label text-ink">{t('{n} waiting in Cutting', { n: formatNumber(sum(waiting)) })}</p>
            <p className="tabular text-caption text-ink-muted">{list(waiting)}</p>
          </li>
        )}
      </ul>
      {canEdit && (
        <div className="flex flex-wrap gap-2 border-t border-border px-4 py-3 sm:px-6">
          <Button variant={senders.length > 0 ? 'primary' : 'secondary'} disabled={senders.length === 0} onClick={onReceive}>
            <Inbox aria-hidden size={16} strokeWidth={1.8} />
            {t('Receive pieces')}
          </Button>
          {onSend && (
            <Button disabled={waiting.length === 0} onClick={onSend}>
              <Send aria-hidden size={16} strokeWidth={1.8} />
              {t('Send pieces')}
            </Button>
          )}
          <Button disabled={waiting.length === 0} onClick={onReject}>
            <XCircle aria-hidden size={16} strokeWidth={1.8} />
            {t('Reject pieces')}
          </Button>
        </div>
      )}
    </Card>
  );
};
