import { StatCard } from '@/components/ui/stat-card';
import { STAGES } from '@/lib/constants';
import { plural } from '@/lib/format';
import { uncoveredStages } from '@/lib/logic';
import type { Manager } from '@/lib/types';

export const ManagerStats = ({ managers }: { managers: Manager[] }) => {
  const invited = managers.filter((m) => m.status === 'Invited').length;
  const supervisors = managers.filter((m) => m.role === 'Stage supervisor').length;
  const uncovered = uncoveredStages(managers);

  return (
    <section aria-label="Team figures" className="mb-6 grid gap-4 sm:grid-cols-3">
      <StatCard
        tone="fabric"
        label="Managers"
        value={String(managers.length)}
        note={invited > 0 ? `${invited} ${plural(invited, 'invite')} pending` : 'No invites pending'}
      />
      <StatCard
        tone="production"
        label="Stage supervisors"
        value={String(supervisors)}
        note={`Covering ${STAGES.length - uncovered.length} of ${STAGES.length} stages`}
      />
      <StatCard
        tone={uncovered.length > 0 ? 'warn' : 'ok'}
        label="Stages without a supervisor"
        value={String(uncovered.length)}
        note={uncovered.length > 0 ? uncovered.join(', ') : 'Every stage has a supervisor'}
        noteTone={uncovered.length > 0 ? 'warn' : 'default'}
      />
    </section>
  );
};
