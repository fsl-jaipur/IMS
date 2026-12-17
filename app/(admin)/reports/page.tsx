import { ComingNext } from '@/components/admin/coming-next';

// The tab title is set by PageHeader, in the chosen language.

export default function ReportsPage() {
  return (
    <ComingNext
      title="Reports"
      summary="Rejections and production history, filtered by product, department and date."
      points={[
        'Every rejection with its reason, worker and who recorded it',
        'Full history of one product: who did what, when, and how many',
      ]}
      endpoints={['GET /api/dashboard/rejections', 'GET /api/production/{productCode}/history']}
    />
  );
}
