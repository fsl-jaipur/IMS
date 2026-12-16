'use client';

import { Pencil, Trash2 } from 'lucide-react';
import { useEffect, useRef } from 'react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { IconButton } from '@/components/ui/icon-button';
import { TBody, TD, TH, THead, TR, Table } from '@/components/ui/table';
import { cn } from '@/lib/cn';
import { formatPhone, initials } from '@/lib/format';
import type { Manager, Tone } from '@/lib/types';

const AVATAR = [
  'bg-fabric-50 text-fabric-700',
  'bg-production-50 text-production-700',
  'bg-warning-50 text-warning',
  'bg-success-50 text-success',
];

const areaTone = (area: string): Tone => {
  if (area === 'Fabric inward') return 'fabric';
  if (area === 'Finished goods') return 'ok';
  return 'production';
};

export const removeButtonId = (id: string) => `remove-${id}`;

const COLUMNS = 6;

interface ConfirmRowProps {
  manager: Manager;
  onCancel: () => void;
  onConfirm: () => void;
}

const ConfirmRow = ({ manager, onCancel, onConfirm }: ConfirmRowProps) => {
  const cancelRef = useRef<HTMLButtonElement>(null);
  const textId = `confirm-${manager.id}`;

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
            <strong className="font-semibold">Remove {manager.name}?</strong> They lose access right away. Stage
            history they entered stays.
          </p>
          <div className="flex gap-2">
            <Button ref={cancelRef} size="sm" onClick={onCancel}>
              Cancel
            </Button>
            <Button size="sm" variant="danger" onClick={onConfirm}>
              Remove
            </Button>
          </div>
        </div>
      </td>
    </tr>
  );
};

interface ManagersTableProps {
  managers: Manager[];
  highlightId: string | null;
  confirmingId: string | null;
  onEdit: (m: Manager) => void;
  onAskRemove: (m: Manager) => void;
  onCancelRemove: () => void;
  onConfirmRemove: (m: Manager) => void;
}

export const ManagersTable = ({
  managers,
  highlightId,
  confirmingId,
  onEdit,
  onAskRemove,
  onCancelRemove,
  onConfirmRemove,
}: ManagersTableProps) => (
  <Table label="Managers">
    <THead>
      <tr>
        <TH>Manager</TH>
        <TH>Role</TH>
        <TH>Looks after</TH>
        <TH>Phone</TH>
        <TH>Status</TH>
        <TH>
          <span className="sr-only">Actions</span>
        </TH>
      </tr>
    </THead>
    <TBody>
      {managers.map((m, i) =>
        confirmingId === m.id ? (
          <ConfirmRow
            key={m.id}
            manager={m}
            onCancel={onCancelRemove}
            onConfirm={() => onConfirmRemove(m)}
          />
        ) : (
          <TR key={m.id} className={cn(highlightId === m.id && 'animate-highlight')}>
            <TD>
              <div className="flex min-w-[200px] items-center gap-3">
                <span
                  aria-hidden
                  className={cn(
                    'flex h-9 w-9 shrink-0 items-center justify-center rounded-pill text-caption',
                    AVATAR[i % AVATAR.length],
                  )}
                >
                  {initials(m.name)}
                </span>
                <div className="min-w-0">
                  <p className="text-label text-ink">{m.name}</p>
                  {m.email && <p className="truncate text-caption font-normal text-ink-muted">{m.email}</p>}
                </div>
              </div>
            </TD>
            <TD className="whitespace-nowrap">{m.role}</TD>
            <TD>
              <ul className="flex min-w-[160px] flex-wrap gap-1">
                {m.areas.map((a) => (
                  <li key={a}>
                    <Badge tone={areaTone(a)} dot={false}>
                      {a}
                    </Badge>
                  </li>
                ))}
              </ul>
            </TD>
            <TD className="tabular whitespace-nowrap">{formatPhone(m.phone)}</TD>
            <TD>
              <Badge tone={m.status === 'Active' ? 'ok' : 'warn'}>{m.status}</Badge>
            </TD>
            <TD>
              <div className="flex justify-end gap-1 whitespace-nowrap">
                <IconButton label={`Edit ${m.name}`} onClick={() => onEdit(m)}>
                  <Pencil size={16} strokeWidth={1.8} />
                </IconButton>
                <IconButton
                  id={removeButtonId(m.id)}
                  label={`Remove ${m.name}`}
                  variant="danger"
                  onClick={() => onAskRemove(m)}
                >
                  <Trash2 size={16} strokeWidth={1.8} />
                </IconButton>
              </div>
            </TD>
          </TR>
        ),
      )}
    </TBody>
  </Table>
);
