'use client';

import { Badge } from '@/components/ui/badge';
import { Card, CardHeader } from '@/components/ui/card';
import { ProgressBar } from '@/components/ui/progress-bar';
import { LOW_FABRIC_METERS } from '@/lib/constants';
import { formatMeters, formatNumber } from '@/lib/format';
import { useT } from '@/lib/i18n';
import type { Overview } from '@/lib/types';

const SHOWN = 8;

/** Meters left per fabric bundle (Top / Bottom / Dupatta of each product), least left first. */
export const FabricStock = ({ fabric, bundles }: Pick<Overview, 'fabric' | 'bundles'>) => {
  const t = useT();
  return (
  <Card>
    <CardHeader
      title={t('Fabric stock')}
      subtitle={t('{left} left of {total}', { left: formatMeters(fabric.remainingMeters), total: formatMeters(fabric.receivedMeters) })}
    />
    {bundles.length === 0 ? (
      <p className="px-4 pb-5 pt-3 text-body text-ink-muted sm:px-6">{t('No fabric received yet.')}</p>
    ) : (
      <ul className="flex flex-col gap-4 px-4 pb-5 pt-4 sm:px-6">
        {bundles.slice(0, SHOWN).map((b) => {
          const usable = Math.max(0, b.receivedMeters - b.rejectedMeters);
          const low = b.usedMeters > 0 && b.remainingMeters < LOW_FABRIC_METERS;
          return (
            <li key={`${b.productCode}-${b.item}`}>
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <p className="flex items-center gap-2 text-label text-ink">
                    <span>{b.productCode}</span> · {t(b.item)}
                    {low && <Badge tone="warn">{t('Low')}</Badge>}
                  </p>
                  {b.bundleNumber && (
                    <p className="truncate text-caption font-normal text-ink-muted">
                      {t('Bundle {n}', { n: b.bundleNumber })}
                    </p>
                  )}
                </div>
                <p className="tabular shrink-0 text-caption text-ink">
                  {formatNumber(b.remainingMeters)} / {formatNumber(usable)} {t('m')}
                </p>
              </div>
              <ProgressBar
                className="mt-2"
                tone={low ? 'warning' : 'fabric'}
                value={b.remainingMeters}
                max={usable}
                label={t('{code} {item}: {a} of {b} meters left', {
                  code: b.productCode,
                  item: t(b.item),
                  a: formatNumber(b.remainingMeters),
                  b: formatNumber(usable),
                })}
              />
            </li>
          );
        })}
        {bundles.length > SHOWN && (
          <li className="text-caption font-normal text-ink-muted">{t('+ {n} more bundles', { n: bundles.length - SHOWN })}</li>
        )}
      </ul>
    )}
  </Card>
  );
};
