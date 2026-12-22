'use client';

import { Pencil, RotateCcw, UserX } from 'lucide-react';
import { useEffect, useRef } from 'react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { IconButton } from '@/components/ui/icon-button';
import { TBody, TD, TH, THead, TR, Table } from '@/components/ui/table';
import { cn } from '@/lib/cn';
import { ROLE_LABEL, ROLE_STAGE, STAGE_NAME } from '@/lib/constants';
import { formatPhone, initials } from '@/lib/format';
import { useT, type T } from '@/lib/i18n';
import type { Tone, User } from '@/lib/types';
import { Loader } from '@/components/ui/loader';

const AVATAR = [
  'bg-fabric-50 text-fabric-700',
  'bg-production-50 text-production-700',
  'bg-warning-50 text-warning',
  'bg-success-50 text-success',
];

/** What the login looks after, shown as a badge. */
const area = (u: User, t: T): { label: string; tone: Tone } => {
  if (u.role === 'ADMIN') return { label: t('Everything'), tone: 'ok' };
  if (u.role === 'ACCOUNT_MANAGER') return { label: t('Products & fabric'), tone: 'fabric' };
  const stage = ROLE_STAGE[u.role];
  return { label: stage ? t(STAGE_NAME[stage]) : '—', tone: 'production' };
};

export const removeButtonId = (id: number) => `remove-${id}`;

const COLUMNS = 6;

interface ConfirmRowProps {
  manager: User;
  onCancel: () => void;
  onConfirm: () => void;
}

const ConfirmRow = ({ manager, onCancel, onConfirm }: ConfirmRowProps) => {
  const cancelRef = useRef<HTMLButtonElement>(null);
  const textId = `confirm-${manager.userId}`;
  const t = useT();

  useEffect(() => {
    cancelRef.current?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onCancel();
      }
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [onCancel]);

  return (
    <tr className="bg-danger-50">
      <td colSpan={COLUMNS} className="px-4 py-3 sm:px-6">
        <div role="group" aria-labelledby={textId} className="flex flex-wrap items-center justify-between gap-3">
          <p id={textId} className="text-body text-ink">
            <strong className="font-semibold">{t('Remove {name}?', { name: manager.fullName })}</strong>{' '}
            {t('They can’t log in any more. Entries they made stay in the history.')}
          </p>
          <div className="flex gap-2">
            <Button ref={cancelRef} size="sm" onClick={onCancel}>
              {t('Cancel')}
            </Button>
            <Button size="sm" variant="danger" onClick={onConfirm}>
              {t('Remove')}
            </Button>
          </div>
        </div>
      </td>
    </tr>
  );
};

interface ManagersTableProps {
  managers: User[];
  currentUserId: number | undefined;
  highlightId: number | null;
  confirmingId: number | null;
  busyId: number | null;
  onEdit: (m: User) => void;
  onAskRemove: (m: User) => void;
  onCancelRemove: () => void;
  onConfirmRemove: (m: User) => void;
  onReactivate: (m: User) => void;
}

export const ManagersTable = ({
  managers,
  currentUserId,
  highlightId,
  confirmingId,
  busyId,
  onEdit,
  onAskRemove,
  onCancelRemove,
  onConfirmRemove,
  onReactivate,
}: ManagersTableProps) => {
  const t = useT();
  return (
  <Table label={t('Managers')}>
    <THead>
      <tr>
        <TH>{t('Manager')}</TH>
        <TH>{t('Role')}</TH>
        <TH>{t('Looks after')}</TH>
        <TH>{t('Phone')}</TH>
        <TH>{t('Status')}</TH>
        <TH>
          <span className="sr-only">{t('Actions')}</span>
        </TH>
      </tr>
    </THead>
    <TBody>
      {managers.map((m, i) => {
        if (confirmingId === m.userId) {
          return (
            <ConfirmRow key={m.userId} manager={m} onCancel={onCancelRemove} onConfirm={() => onConfirmRemove(m)} />
          );
        }
        const a = area(m, t);
        const isSelf = m.userId === currentUserId;
        return (
          <TR
            key={m.userId}
            className={cn(highlightId === m.userId && 'animate-highlight', !m.isActive && 'opacity-60')}
          >
            <TD>
              <div className="flex min-w-[200px] items-center gap-3">
                <span
                  aria-hidden
                  className={cn(
                    'flex h-9 w-9 shrink-0 items-center justify-center rounded-pill text-caption',
                    AVATAR[i % AVATAR.length],
                  )}
                >
                  {initials(m.fullName)}
                </span>
                <div className="min-w-0">
                  <p className="text-label text-ink">
                    {m.fullName}
                    {isSelf && <span className="font-normal text-ink-muted"> ({t('you')})</span>}
                  </p>
                  <p className="truncate text-caption font-normal text-ink-muted">
                    {m.email}
                  </p>
                </div>
              </div>
            </TD>
            <TD className="whitespace-nowrap">{ROLE_LABEL[m.role] ? t(ROLE_LABEL[m.role]) : m.role}</TD>
            <TD>
              <Badge tone={a.tone} dot={false}>
                {a.label}
              </Badge>
            </TD>
            <TD className="tabular whitespace-nowrap">{m.phone ? formatPhone(m.phone) : <span className="text-ink-muted">—</span>}</TD>
            <TD>
              <Badge tone={m.isActive ? 'ok' : 'muted'}>{m.isActive ? t('Active') : t('Removed')}</Badge>
            </TD>
            <TD>
              <div className="flex justify-end gap-1 whitespace-nowrap">
                <IconButton label={t('Edit {name}', { name: m.fullName })} onClick={() => onEdit(m)} disabled={busyId === m.userId}>
                  <Pencil size={16} strokeWidth={1.8} />
                </IconButton>
                {m.isActive ? (
                  !isSelf && (
                    <IconButton
                      id={removeButtonId(m.userId)}
                      label={t('Remove {name}', { name: m.fullName })}
                      variant="danger"
                      disabled={busyId === m.userId}
                      onClick={() => onAskRemove(m)}
                    >
                      {busyId === m.userId ? <Loader variant="inline" label={t('Saving…')} /> : <UserX size={16} strokeWidth={1.8} />}
                    </IconButton>
                  )
                ) : (
                  <IconButton
                    id={removeButtonId(m.userId)}
                    label={t('Give {name} access again', { name: m.fullName })}
                    disabled={busyId === m.userId}
                    onClick={() => onReactivate(m)}
                  >
                    {busyId === m.userId ? <Loader variant="inline" label={t('Saving…')} /> : <RotateCcw size={16} strokeWidth={1.8} />}
                  </IconButton>
                )}
              </div>
            </TD>
          </TR>
        );
      })}
    </TBody>
  </Table>
  );
};
