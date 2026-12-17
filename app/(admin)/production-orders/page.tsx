import { ComingNext } from '@/components/admin/coming-next';

// The tab title is set by PageHeader, in the chosen language.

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
      ]}
      endpoints={['/api/production/{productCode}/…']}
    />
  );
}
