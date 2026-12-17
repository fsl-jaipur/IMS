'use client';

import { useT } from '@/lib/i18n';

/** Shown while the login is checked or the first data is loading. */
export const PageSkeleton = () => {
  const t = useT();
  return (
    <div aria-busy="true" aria-label={t('Loading')} className="animate-pulse">
      <div className="h-8 w-64 rounded-md bg-surface-100" />
      <div className="mt-2 h-4 w-96 max-w-full rounded-md bg-surface-100" />
      <div className="mt-8 grid grid-cols-2 gap-4 lg:grid-cols-4">
        {[0, 1, 2, 3].map((i) => (
          <div key={i} className="h-28 rounded-lg bg-surface-100" />
        ))}
      </div>
      <div className="mt-6 h-72 rounded-lg bg-surface-100" />
    </div>
  );
};
