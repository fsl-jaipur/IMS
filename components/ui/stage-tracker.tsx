import { STAGES } from '@/lib/constants';
import { cn } from '@/lib/cn';
import { stageLabel } from '@/lib/logic';
import { useT } from '@/lib/i18n';

/**
 * Four segments, one per department (Cutting → Stitching → Hand Job → Finishing).
 * `stage` is the index of the furthest department reached, -1 when nothing is cut yet.
 * Always shown next to a Badge naming the stage.
 */
export const StageTracker = ({ stage, className }: { stage: number; className?: string }) => {
  const t = useT();
  const label =
    stage < 0
      ? t('Not started')
      : t('Stage {n} of {total}: {name}', { n: stage + 1, total: STAGES.length, name: stageLabel(stage, t) });

  return (
    <span role="img" aria-label={label} className={cn('flex w-24 items-center gap-0.5', className)}>
      {STAGES.map((s, i) => (
        <span
          key={s.code}
          className={cn(
            'h-1.5 rounded-pill',
            i < stage && 'flex-1 bg-production-500',
            i === stage && 'flex-[2] bg-production-700',
            i > stage && 'flex-1 bg-surface-100',
          )}
        />
      ))}
    </span>
  );
};
