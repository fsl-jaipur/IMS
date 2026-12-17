'use client';

import { useCallback, useMemo, useState } from 'react';
import { useApiData } from '@/hooks/use-api-data';
import { useLiveUpdates } from '@/hooks/use-live-updates';
import { api } from '@/lib/api';
import { useT } from '@/lib/i18n';
import { buildAlerts } from '@/lib/logic';
import type { Overview } from '@/lib/types';

/**
 * All dashboard figures in one place.
 * `all` covers every product (for the table and picker); `focus` is the selected product,
 * or everything when no product is selected. Both reload when any department saves an entry.
 */
export const useDashboardData = () => {
  const [selectedCode, setSelectedCode] = useState<string | null>(null);
  const t = useT();

  const all = useApiData(() => api.overview(), []);
  const one = useApiData<Overview | null>(
    () => (selectedCode ? api.overview(selectedCode) : Promise.resolve(null)),
    [selectedCode],
  );

  const reloadAll = useCallback(() => {
    void all.reload();
    if (selectedCode) void one.reload();
  }, [all, one, selectedCode]);
  const live = useLiveUpdates(reloadAll);

  const focus: Overview | null = selectedCode ? one.data : all.data;

  const derived = useMemo(() => {
    if (!focus) return null;
    return {
      alerts: buildAlerts(focus, t),
      inTransitPieces: focus.inTransit.reduce((sum, t) => sum + t.pieces, 0),
      selected: selectedCode ? (all.data?.products.find((p) => p.productCode === selectedCode) ?? null) : null,
    };
  }, [focus, selectedCode, all.data, t]);

  return {
    all: all.data,
    focus,
    derived,
    selectedCode,
    select: (code: string | null) => setSelectedCode(code),
    loading: all.loading || (selectedCode !== null && one.loading && !one.data),
    error: all.error ?? one.error,
    reload: reloadAll,
    live,
  };
};

export type DashboardData = ReturnType<typeof useDashboardData>;
