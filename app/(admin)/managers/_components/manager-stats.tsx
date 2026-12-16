import { StatCard } from '@/components/ui/stat-card';
import { STAGES, STAGE_NAME } from '@/lib/constants';
import { plural } from '@/lib/format';
import { uncoveredStages } from '@/lib/logic';
import type { User } from '@/lib/types';

export const ManagerStats = ({ managers }: { managers: User[] }) => {
  const active = managers.filter((m) => m.isActive);
  const removed = managers.length - active.length;
  const departmentManagers = active.filter((m) => m.role.endsWith('_MANAGER') && m.role !== 'ACCOUNT_MANAGER').length;
  const uncovered = uncoveredStages(managers);

  return (
    <section aria-label="Team figures" className="mb-6 grid gap-4 sm:grid-cols-3">
      <StatCard
        tone="fabric"
        label="Active logins"
        value={String(active.length)}
        note={removed > 0 ? `${removed} removed ${plural(removed, 'login')}` : 'No removed logins'}
      />
      <StatCard
        tone="production"
        label="Department managers"
        value={String(departmentManagers)}
        note={`Covering ${STAGES.length - uncovered.length} of ${STAGES.length} departments`}
      />
      <StatCard
        tone={uncovered.length > 0 ? 'warn' : 'ok'}
        label="Departments without a manager"
        value={String(uncovered.length)}
        note={uncovered.length > 0 ? uncovered.map((s) => STAGE_NAME[s]).join(', ') : 'Every department has a manager'}
        noteTone={uncovered.length > 0 ? 'warn' : 'default'}
      />
    </section>
  );
};
