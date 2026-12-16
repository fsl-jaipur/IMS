import type { Metadata } from 'next';
import { ComingNext } from '@/components/admin/coming-next';

export const metadata: Metadata = { title: 'Departments' };

export default function DepartmentsPage() {
  return (
    <ComingNext
      title="Departments"
      summary="One screen per department for its manager to record pieces by item and size (M, ML, XL, XXL)."
      points={[
        'Cutting: pieces cut per size, rejections with a reason, send to Stitching',
        'Stitching: receive, assign to tailors, record their finished pieces, send to Hand Job',
        'Hand Job: receive, assign, record finished pieces, send to Finishing',
        'Finishing: receive, mark finished and packed, record rejections',
        'Already in the backend: /api/production/{productCode}/…',
      ]}
    />
  );
}
