import { RequireRole } from '@/components/admin/require-role';
import { PRODUCT_EDIT_ROLES } from '@/lib/constants';
import { ProductsView } from './_components/products-view';

// The tab title is set by PageHeader, in the chosen language.

// Products show every department's numbers, so department managers do not open this page.
export default function ProductsPage() {
  return (
    <RequireRole roles={PRODUCT_EDIT_ROLES} title="Products">
      <ProductsView />
    </RequireRole>
  );
}
