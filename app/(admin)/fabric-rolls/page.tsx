import type { Metadata } from 'next';
import { ComingNext } from '@/components/admin/coming-next';

export const metadata: Metadata = { title: 'Raw material' };

export default function RawMaterialPage() {
  return (
    <ComingNext
      title="Raw material"
      summary="Receive each product's fabric as three bundles: Top, Bottom and Dupatta."
      points={[
        'Meters received per bundle, with rejected meters and a reason',
        'A second delivery adds to the meters already received',
        'Meters used in cutting and meters left, per bundle',
        'Already in the backend: POST /api/products/{productCode}/raw-materials',
      ]}
    />
  );
}
