import { RequireRole } from '@/components/admin/require-role';
import { STOCK_ROLES } from '@/lib/constants';
import { StockView } from './_components/stock-view';

// The tab title is set by PageHeader, in the chosen language.

export default function StockPage() {
  return (
    <RequireRole roles={STOCK_ROLES} title="Stock">
      <StockView />
    </RequireRole>
  );
}
