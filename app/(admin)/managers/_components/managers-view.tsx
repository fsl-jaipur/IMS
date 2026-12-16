'use client';

import { Plus, Users } from 'lucide-react';
import { useCallback, useState } from 'react';
import { PageHeader } from '@/components/admin/page-header';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { EmptyState } from '@/components/ui/empty-state';
import { useHighlight } from '@/hooks/use-highlight';
import { UNDO_TOAST_MS } from '@/lib/constants';
import { plural } from '@/lib/format';
import { useDataStore } from '@/lib/store';
import { toast } from '@/lib/toast-store';
import type { Manager } from '@/lib/types';
import { ManagerDrawer } from './manager-drawer';
import { ManagerStats } from './manager-stats';
import { ManagersTable, removeButtonId } from './managers-table';

const ADD_BUTTON_ID = 'add-manager';

const focusById = (id: string) => requestAnimationFrame(() => document.getElementById(id)?.focus());

export const ManagersView = () => {
  const managers = useDataStore((s) => s.managers);
  const addManager = useDataStore((s) => s.addManager);
  const updateManager = useDataStore((s) => s.updateManager);
  const removeManager = useDataStore((s) => s.removeManager);
  const restoreManager = useDataStore((s) => s.restoreManager);

  const [drawer, setDrawer] = useState<{ open: boolean; manager: Manager | null; key: number }>({
    open: false,
    manager: null,
    key: 0,
  });
  const [confirmingId, setConfirmingId] = useState<string | null>(null);
  const [highlightId, flash] = useHighlight();

  const openDrawer = (manager: Manager | null) => {
    setConfirmingId(null);
    setDrawer((d) => ({ open: true, manager, key: d.key + 1 }));
  };
  const closeDrawer = () => setDrawer((d) => ({ ...d, open: false }));

  const handleSave = (manager: Manager, isNew: boolean, linkSent: boolean) => {
    if (isNew) {
      addManager(manager);
      toast(linkSent ? `${manager.name} added · login link sent` : `${manager.name} added`);
    } else {
      updateManager(manager);
      toast(`${manager.name} updated`);
    }
    closeDrawer();
    flash(manager.id);
  };

  const cancelRemove = useCallback(() => {
    if (confirmingId) focusById(removeButtonId(confirmingId));
    setConfirmingId(null);
  }, [confirmingId]);

  const confirmRemove = (m: Manager) => {
    const position = managers.findIndex((x) => x.id === m.id);
    const next = managers[position + 1] ?? managers[position - 1];
    const removed = removeManager(m.id);
    setConfirmingId(null);
    focusById(next ? removeButtonId(next.id) : ADD_BUTTON_ID);
    if (!removed) return;
    toast(`${m.name} removed`, {
      duration: UNDO_TOAST_MS,
      action: {
        label: 'Undo',
        onClick: () => {
          restoreManager(removed.manager, removed.index);
          flash(removed.manager.id);
        },
      },
    });
  };

  return (
    <>
      <PageHeader
        title="Managers"
        subtitle={`${managers.length} ${plural(managers.length, 'person', 'people')} can update stages on the floor`}
        actions={
          <Button id={ADD_BUTTON_ID} variant="primary" onClick={() => openDrawer(null)}>
            <Plus aria-hidden size={16} strokeWidth={1.8} />
            Add manager
          </Button>
        }
      />

      <ManagerStats managers={managers} />

      <Card>
        {managers.length > 0 ? (
          <ManagersTable
            managers={managers}
            highlightId={highlightId}
            confirmingId={confirmingId}
            onEdit={openDrawer}
            onAskRemove={(m) => setConfirmingId(m.id)}
            onCancelRemove={cancelRemove}
            onConfirmRemove={confirmRemove}
          />
        ) : (
          <EmptyState
            icon={<Users size={20} strokeWidth={1.8} />}
            title="No managers yet"
            message="Add the people who record pieces on the floor."
            action={<Button onClick={() => openDrawer(null)}>Add manager</Button>}
          />
        )}
      </Card>

      <ManagerDrawer
        key={drawer.key}
        open={drawer.open}
        manager={drawer.manager}
        managers={managers}
        onClose={closeDrawer}
        onSave={handleSave}
      />
    </>
  );
};
