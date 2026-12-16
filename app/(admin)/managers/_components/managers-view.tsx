'use client';

import { CloudOff, Plus, RefreshCw, Users } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { PageHeader } from '@/components/admin/page-header';
import { PageSkeleton } from '@/components/admin/page-skeleton';
import { RequireRole } from '@/components/admin/require-role';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { EmptyState } from '@/components/ui/empty-state';
import { useApiData } from '@/hooks/use-api-data';
import { useHighlight } from '@/hooks/use-highlight';
import { api, errorMessage } from '@/lib/api';
import { useAuthStore } from '@/lib/auth-store';
import { UNDO_TOAST_MS } from '@/lib/constants';
import { plural } from '@/lib/format';
import { toast } from '@/lib/toast-store';
import type { User } from '@/lib/types';
import { ManagerDrawer } from './manager-drawer';
import { ManagerStats } from './manager-stats';
import { ManagersTable, removeButtonId } from './managers-table';

const ADD_BUTTON_ID = 'add-manager';

const focusById = (id: string) => requestAnimationFrame(() => document.getElementById(id)?.focus());

export const ManagersView = () => (
  <RequireRole roles={['ADMIN']} title="Managers">
    <Managers />
  </RequireRole>
);

const Managers = () => {
  const currentUserId = useAuthStore((s) => s.user?.userId);
  const { data, error, loading, reload } = useApiData(() => api.listUsers(), []);
  const [managers, setManagers] = useState<User[]>([]);
  useEffect(() => {
    if (data) setManagers(data);
  }, [data]);

  const [drawer, setDrawer] = useState<{ open: boolean; manager: User | null; key: number }>({
    open: false,
    manager: null,
    key: 0,
  });
  const [confirmingId, setConfirmingId] = useState<number | null>(null);
  const [busyId, setBusyId] = useState<number | null>(null);
  const [highlightId, flashKey] = useHighlight();
  const highlightNumber = highlightId === null ? null : Number(highlightId);
  const flash = (id: number) => flashKey(String(id));

  const replace = (user: User) => setManagers((list) => list.map((m) => (m.userId === user.userId ? user : m)));

  const openDrawer = (manager: User | null) => {
    setConfirmingId(null);
    setDrawer((d) => ({ open: true, manager, key: d.key + 1 }));
  };
  const closeDrawer = () => setDrawer((d) => ({ ...d, open: false }));

  const handleSaved = (user: User, isNew: boolean) => {
    if (isNew) {
      setManagers((list) => [...list, user]);
      toast(`${user.fullName} added · they can log in now`);
    } else {
      replace(user);
      toast(`${user.fullName} updated`);
    }
    closeDrawer();
    flash(user.userId);
  };

  const cancelRemove = useCallback(() => {
    if (confirmingId !== null) focusById(removeButtonId(confirmingId));
    setConfirmingId(null);
  }, [confirmingId]);

  const setActive = async (m: User, isActive: boolean): Promise<User | null> => {
    setBusyId(m.userId);
    try {
      const user = await api.updateUser(m.userId, { isActive });
      replace(user);
      return user;
    } catch (err) {
      toast(errorMessage(err));
      return null;
    } finally {
      setBusyId(null);
    }
  };

  const confirmRemove = async (m: User) => {
    setConfirmingId(null);
    const removed = await setActive(m, false);
    focusById(removeButtonId(m.userId));
    if (!removed) return;
    toast(`${m.fullName} removed`, {
      duration: UNDO_TOAST_MS,
      action: {
        label: 'Undo',
        onClick: async () => {
          if (await setActive(removed, true)) flash(removed.userId);
        },
      },
    });
  };

  const reactivate = async (m: User) => {
    if (await setActive(m, true)) {
      toast(`${m.fullName} can log in again`);
      flash(m.userId);
    }
  };

  if (loading && !data) return <PageSkeleton />;

  const activeCount = managers.filter((m) => m.isActive).length;

  return (
    <>
      <PageHeader
        title="Managers"
        subtitle={`${activeCount} ${plural(activeCount, 'person', 'people')} can log in`}
        actions={
          <Button id={ADD_BUTTON_ID} variant="primary" onClick={() => openDrawer(null)}>
            <Plus aria-hidden size={16} strokeWidth={1.8} />
            Add manager
          </Button>
        }
      />

      {error && !data ? (
        <Card>
          <EmptyState
            icon={<CloudOff size={20} strokeWidth={1.8} />}
            title="Could not load managers"
            message={error}
            action={
              <Button onClick={reload}>
                <RefreshCw aria-hidden size={16} strokeWidth={1.8} />
                Try again
              </Button>
            }
          />
        </Card>
      ) : (
        <>
          <ManagerStats managers={managers} />
          <Card>
            {managers.length > 0 ? (
              <ManagersTable
                managers={managers}
                currentUserId={currentUserId}
                highlightId={highlightNumber}
                confirmingId={confirmingId}
                busyId={busyId}
                onEdit={openDrawer}
                onAskRemove={(m) => setConfirmingId(m.userId)}
                onCancelRemove={cancelRemove}
                onConfirmRemove={confirmRemove}
                onReactivate={reactivate}
              />
            ) : (
              <EmptyState
                icon={<Users size={20} strokeWidth={1.8} />}
                title="No managers yet"
                message="Add the people who record pieces in each department."
                action={<Button onClick={() => openDrawer(null)}>Add manager</Button>}
              />
            )}
          </Card>
        </>
      )}

      <ManagerDrawer
        key={drawer.key}
        open={drawer.open}
        manager={drawer.manager}
        managers={managers}
        currentUserId={currentUserId}
        onClose={closeDrawer}
        onSaved={handleSaved}
      />
    </>
  );
};
