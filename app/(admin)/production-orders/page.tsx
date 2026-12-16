import type { Metadata } from 'next';
import { ComingNext } from '@/components/admin/coming-next';

export const metadata: Metadata = { title: 'Production orders' };

export default function ProductionOrdersPage() {
  return (
    <ComingNext
      title="Production orders"
      summary="Plan orders and split them into batches that move through the floor."
      points={[
        'Production order (e.g. PO-118) holding one or more products',
        'Production batch (e.g. B-2412-01): allocate rolls and fix the stages',
        'Stage updates from supervisors: good, rejected and rework pieces',
      ]}
    />
  );
}
