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
import { t as tNow, tn, useT } from '@/lib/i18n';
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
  const t = useT();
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
      toast(() => tNow('{name} added · they can log in now', { name: user.fullName }));
    } else {
      replace(user);
      toast(() => tNow('{name} updated', { name: user.fullName }));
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
      toast(() => errorMessage(err));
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
    toast(() => tNow('{name} removed', { name: m.fullName }), {
      duration: UNDO_TOAST_MS,
      action: {
        label: () => tNow('Undo'),
        onClick: async () => {
          if (await setActive(removed, true)) flash(removed.userId);
        },
      },
    });
  };

  const reactivate = async (m: User) => {
    if (await setActive(m, true)) {
      toast(() => tNow('{name} can log in again', { name: m.fullName }));
      flash(m.userId);
    }
  };

  if (loading && !data) return <PageSkeleton />;

  const activeCount = managers.filter((m) => m.isActive).length;

  return (
    <>
      <PageHeader
        title={t('Managers')}
        subtitle={tn(t, activeCount, '{n} person can log in', '{n} people can log in')}
        actions={
          <Button id={ADD_BUTTON_ID} variant="primary" onClick={() => openDrawer(null)}>
            <Plus aria-hidden size={16} strokeWidth={1.8} />
            {t('Add manager')}
          </Button>
        }
      />

      {error && !data ? (
        <Card>
          <EmptyState
            icon={<CloudOff size={20} strokeWidth={1.8} />}
            title={t('Could not load managers')}
            message={error}
            action={
              <Button onClick={reload}>
                <RefreshCw aria-hidden size={16} strokeWidth={1.8} />
                {t('Try again')}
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
                title={t('No managers yet')}
                message={t('Add the people who record pieces in each department.')}
                action={<Button onClick={() => openDrawer(null)}>{t('Add manager')}</Button>}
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
