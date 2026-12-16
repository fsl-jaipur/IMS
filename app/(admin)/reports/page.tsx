import type { Metadata } from 'next';
import { ComingNext } from '@/components/admin/coming-next';

export const metadata: Metadata = { title: 'Reports' };

export default function ReportsPage() {
  return (
    <ComingNext
      title="Reports"
      summary="Look back at fabric use, output and quality across batches."
      points={[
        'Fabric used per piece against plan, by lot',
        'Rejection and rework rates by stage and supervisor',
        'Finished sets by product and week',
      ]}
    />
  );
}
