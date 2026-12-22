'use client';

import { useEffect, type ReactNode } from 'react';
import { cn } from '@/lib/cn';
import { useT } from '@/lib/i18n';
import { LanguageToggle } from './language-toggle';

interface PageHeaderProps {
  /** Already translated. */
  title: string;
  subtitle: ReactNode;
  actions?: ReactNode;
  /** Phones: actions take a row of their own at full width (for a search box that should stretch). */
  stretchActions?: boolean;
}

export const PageHeader = ({ title, subtitle, actions, stretchActions = false }: PageHeaderProps) => {
  const t = useT();
  const brand = t('Label Chunariya IMS');
  // Browser tab title in the same language as the page.
  useEffect(() => {
    document.title = `${title} · ${brand}`;
  }, [title, brand]);

  // From lg up there is no top bar: the language toggle sits at the top right of the page header.
  // Below lg it stays in the top bar, next to the menu button.
  return (
    <header className="mb-6 flex flex-wrap items-end justify-between gap-4">
      <div className="min-w-0">
        <h1 className="text-display text-ink">{title}</h1>
        <p className="mt-1 text-body text-ink-muted">{subtitle}</p>
      </div>
      <div
        className={cn(
          'flex flex-col gap-3 lg:self-stretch lg:justify-between',
          stretchActions ? 'w-full items-stretch sm:w-auto sm:items-end' : 'items-end',
        )}
      >
        <div className="hidden lg:flex lg:justify-end">
          <LanguageToggle />
        </div>
        {actions && <div className="flex flex-wrap items-center justify-end gap-2">{actions}</div>}
      </div>
    </header>
  );
};
