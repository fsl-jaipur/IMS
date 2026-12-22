'use client';

import { useEffect, type ReactNode } from 'react';
import { useT } from '@/lib/i18n';

interface PageHeaderProps {
  /** Already translated. */
  title: string;
  subtitle: ReactNode;
  actions?: ReactNode;
}

export const PageHeader = ({ title, subtitle, actions }: PageHeaderProps) => {
  const t = useT();
  const brand = t('Label Chunariya IMS');
  // Browser tab title in the same language as the page.
  useEffect(() => {
    document.title = `${title} · ${brand}`;
  }, [title, brand]);

  return (
    <header className="mb-6 flex flex-wrap items-end justify-between gap-4">
      <div className="min-w-0">
        <h1 className="text-display text-ink">{title}</h1>
        <p className="mt-1 text-body text-ink-muted">{subtitle}</p>
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </header>
  );
};
