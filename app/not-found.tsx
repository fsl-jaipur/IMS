'use client';

import Link from 'next/link';
import { useEffect } from 'react';
import { hydrateLanguage, useLanguageStore, useT } from '@/lib/i18n';

export default function NotFound() {
  const t = useT();
  const ready = useLanguageStore((s) => s.hydrated);
  useEffect(() => {
    void hydrateLanguage();
  }, []);

  return (
    <main className="flex min-h-screen items-center justify-center p-6">
      <div className={`max-w-md rounded-lg border border-border bg-surface-0 p-6 shadow-card ${ready ? '' : 'invisible'}`}>
        <p className="text-caption text-ink-muted">404</p>
        <h1 className="mt-1 text-title text-ink">{t('Page not found')}</h1>
        <p className="mt-1 text-body text-ink-muted">{t('This page does not exist.')}</p>
        <Link
          href="/"
          className="mt-5 inline-flex h-9 items-center rounded-md bg-brand px-4 text-label text-white hover:bg-brand-hover"
        >
          {t('Go to the dashboard')}
        </Link>
      </div>
    </main>
  );
}
