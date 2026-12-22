'use client';

import { StatCard } from '@/components/ui/stat-card';
import { STAGES, STAGE_NAME } from '@/lib/constants';
import { tn, useT } from '@/lib/i18n';
import { uncoveredStages } from '@/lib/logic';
import type { User } from '@/lib/types';

export const ManagerStats = ({ managers }: { managers: User[] }) => {
  const active = managers.filter((m) => m.isActive);
  const removed = managers.length - active.length;
  const departmentManagers = active.filter((m) => m.role.endsWith('_MANAGER') && m.role !== 'ACCOUNT_MANAGER').length;
  const uncovered = uncoveredStages(managers);
  const t = useT();

  return (
    <section aria-label={t('Team figures')} className="mb-6 grid grid-cols-3 gap-2 sm:gap-4">
      <StatCard
        compact
        tone="fabric"
        label={t('Active logins')}
        value={String(active.length)}
        note={removed > 0 ? tn(t, removed, '{n} removed login', '{n} removed logins') : t('No removed logins')}
      />
      <StatCard
        compact
        tone="production"
        label={t('Department managers')}
        value={String(departmentManagers)}
        note={t('Covering {a} of {b} departments', { a: STAGES.length - uncovered.length, b: STAGES.length })}
      />
      <StatCard
        compact
        tone={uncovered.length > 0 ? 'warn' : 'ok'}
        label={t('Departments without a manager')}
        value={String(uncovered.length)}
        note={uncovered.length > 0 ? uncovered.map((s) => t(STAGE_NAME[s])).join(', ') : t('Every department has a manager')}
        noteTone={uncovered.length > 0 ? 'warn' : 'default'}
      />
    </section>
  );
};
