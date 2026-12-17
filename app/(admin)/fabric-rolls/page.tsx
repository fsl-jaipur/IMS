import { RequireRole } from '@/components/admin/require-role';
import { DASHBOARD_ROLES } from '@/lib/constants';
import { RawMaterialView } from './_components/raw-material-view';

// The tab title is set by PageHeader, in the chosen language.

export default function RawMaterialPage() {
  return (
    <RequireRole roles={DASHBOARD_ROLES} title="Raw material">
      <RawMaterialView />
    </RequireRole>
  );
}
