import { Badge } from '@/components/ui/badge';
import { Card, CardHeader } from '@/components/ui/card';
import { ProgressBar } from '@/components/ui/progress-bar';
import { LOW_STOCK_METERS } from '@/lib/constants';
import { formatNumber } from '@/lib/format';
import type { FabricLot } from '@/lib/types';

export const FabricStock = ({ lots }: { lots: FabricLot[] }) => (
  <Card>
    <CardHeader title="Fabric stock" subtitle="Meters left by lot" />
    <ul className="flex flex-col gap-4 px-4 pb-5 pt-4 sm:px-6">
      {lots.map((lot) => {
        const low = lot.metersLeft < LOW_STOCK_METERS;
        return (
          <li key={lot.lot}>
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <p className="flex items-center gap-2 text-label text-ink">
                  {lot.lot}
                  {low && <Badge tone="warn">Low stock</Badge>}
                </p>
                <p className="truncate text-caption font-normal text-ink-muted">{lot.fabric}</p>
              </div>
              <p className="tabular shrink-0 text-caption text-ink">
                {formatNumber(lot.metersLeft)} / {formatNumber(lot.totalMeters)} m
              </p>
            </div>
            <ProgressBar
              className="mt-2"
              tone={low ? 'warning' : 'fabric'}
              value={lot.metersLeft}
              max={lot.totalMeters}
              label={`${lot.lot}: ${formatNumber(lot.metersLeft)} of ${formatNumber(lot.totalMeters)} meters left`}
            />
          </li>
        );
      })}
    </ul>
  </Card>
);
