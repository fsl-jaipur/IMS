import type { Metadata } from 'next';
import { ComingNext } from '@/components/admin/coming-next';

export const metadata: Metadata = { title: 'Fabric & rolls' };

export default function FabricRollsPage() {
  return (
    <ComingNext
      title="Fabric & rolls"
      summary="Receive supplier fabric as lots and register every roll with its meters."
      points={[
        'Fabric inward: a lot (e.g. LC1001) with supplier, fabric and total meters',
        'Roll registration: a code per roll (e.g. R-1001-04) and its meters',
        'Stock by lot, with low-stock warnings under 200 m',
      ]}
    />
  );
}
