'use client';

import { useMemo } from 'react';
import { buildAlerts, piecesInWork, stageTotals } from '@/lib/logic';
import { useDataStore } from '@/lib/store';
import type { Batch } from '@/lib/types';

/** All dashboard figures, derived from the store in one place. */
export const useDashboardData = () => {
  const batches = useDataStore((s) => s.batches);
  const products = useDataStore((s) => s.products);
  const lots = useDataStore((s) => s.lots);
  const selectedBatchId = useDataStore((s) => s.selectedBatchId);

  return useMemo(() => {
    const productById = new Map(products.map((p) => [p.id, p]));
    const selected = batches.find((b) => b.id === selectedBatchId) ?? null;
    const sum = (fn: (b: Batch) => number) => batches.reduce((acc, b) => acc + fn(b), 0);

    return {
      batches,
      products,
      lots,
      productById,
      selected,
      alerts: buildAlerts({ batches, products, lots }),
      stageTotals: stageTotals(batches),
      totals: {
        metersLeft: lots.reduce((acc, l) => acc + l.metersLeft, 0),
        activeBatches: batches.length,
        lots: lots.length,
        rolls: lots.reduce((acc, l) => acc + l.rolls, 0),
        openOrders: new Set(batches.map((b) => b.orderId)).size,
        lotsInWork: new Set(batches.map((b) => b.lot)).size,
        piecesInWork: sum(piecesInWork),
        finishedSets: sum((b) => b.finishedSets),
        rework: sum((b) => b.rework),
        rejected: sum((b) => b.rejected),
      },
    };
  }, [batches, products, lots, selectedBatchId]);
};

export type DashboardData = ReturnType<typeof useDashboardData>;
