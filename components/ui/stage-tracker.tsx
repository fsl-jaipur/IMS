import { STAGES } from '@/lib/constants';
import { cn } from '@/lib/cn';
import { stageIndex } from '@/lib/logic';
import type { BatchStage } from '@/lib/types';

/** Six segments, one per production stage. Always shown next to a Badge naming the stage. */
export const StageTracker = ({ stage, className }: { stage: BatchStage; className?: string }) => {
  const current = stageIndex(stage);
  const label =
    current === -1 ? 'Not started' : `Stage ${current + 1} of ${STAGES.length}: ${stage}`;

  return (
    <span role="img" aria-label={label} className={cn('flex w-24 items-center gap-0.5', className)}>
      {STAGES.map((s, i) => (
        <span
          key={s}
          className={cn(
            'h-1.5 rounded-pill',
            i < current && 'flex-1 bg-production-500',
            i === current && 'flex-[2] bg-production-700',
            i > current && 'flex-1 bg-surface-100',
          )}
        />
      ))}
    </span>
  );
};
