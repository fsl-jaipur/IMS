'use client';

import { Spinner } from '@/components/ui/spinner';
import { useT } from '@/lib/i18n';

/** Shown while the login is checked or the first data is loading. */
export const PageSkeleton = () => {
  const t = useT();
  return (
    <div aria-busy="true" aria-label={t('Loading')} className="relative">
      <div className="animate-pulse">
        <div className="h-8 w-64 rounded-md bg-surface-100" />
        <div className="mt-2 h-4 w-96 max-w-full rounded-md bg-surface-100" />
        <div className="mt-8 grid grid-cols-2 gap-4 lg:grid-cols-4">
          {[0, 1, 2, 3].map((i) => (
            <div key={i} className="h-28 rounded-lg bg-surface-100" />
          ))}
        </div>
        <div className="mt-6 h-72 rounded-lg bg-surface-100" />
      </div>
      <div className="absolute inset-0 flex items-center justify-center">
        <div className="flex items-center gap-2 rounded-full bg-surface-0 px-4 py-2 text-label text-ink-muted shadow-sm ring-1 ring-border">
          <Spinner size={18} className="text-brand" />
          {t('Loading')}…
        </div>
      </div>
    </div>
  );
};
