'use client';

import { Drawer } from '@/components/ui/drawer';
import { Button } from '@/components/ui/button';
import { useApiData } from '@/hooks/use-api-data';
import { api } from '@/lib/api';
import { useT } from '@/lib/i18n';
import { CuttingTransfers } from './cutting-transfers';
import { RawMaterialDeliveries } from './raw-material-deliveries';

interface RawMaterialLogDrawerProps {
  open: boolean;
  productCode: string;
  onClose: () => void;
  /** Called after a correction, so the table behind can reload. */
  onChanged: () => void;
}

/** The Raw material department's log of one product: deliveries received and fabric sent to Cutting, each with a correction. */
export const RawMaterialLogDrawer = ({ open, productCode, onClose, onChanged }: RawMaterialLogDrawerProps) => {
  const t = useT();
  // The bundles tell each delivery's unit.
  const { data, reload } = useApiData(() => api.rawMaterial(productCode), [productCode]);
  const changed = () => {
    void reload();
    onChanged();
  };
  return (
    <Drawer
      open={open}
      onClose={onClose}
      title={t('Raw material log · {code}', { code: productCode })}
      description={t('What was received and what was sent to Cutting, latest first. Use the pencil to correct an entry.')}
      footer={<Button onClick={onClose}>{t('Close')}</Button>}
    >
      <div className="flex flex-col gap-6">
        <RawMaterialDeliveries productCode={productCode} bundles={data?.rawMaterials ?? []} headingId="log-deliveries-title" canEdit onChanged={changed} />
        <CuttingTransfers productCode={productCode} headingId="log-transfers-title" canEdit onChanged={changed} />
      </div>
    </Drawer>
  );
};
