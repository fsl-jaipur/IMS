import type { Metadata } from 'next';
import { ComingNext } from '@/components/admin/coming-next';

export const metadata: Metadata = { title: 'Reports' };

export default function ReportsPage() {
  return (
    <ComingNext
      title="Reports"
      summary="Rejections and production history, filtered by product, department and date."
      points={[
        'Every rejection with its reason, worker and who recorded it',
        'Full history of one product: who did what, when, and how many',
        'Already in the backend: GET /api/dashboard/rejections and /api/production/{productCode}/history',
      ]}
    />
  );
}
