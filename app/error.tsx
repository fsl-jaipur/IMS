'use client';

import { usePathname } from 'next/navigation';
import { useEffect } from 'react';
import { Button } from '@/components/ui/button';
import { AUTH_STORAGE_KEY } from '@/lib/constants';
import { hydrateLanguage, tEn, useT } from '@/lib/i18n';

export default function Error({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  const pathname = usePathname();
  const tApp = useT();
  // The login page is always English.
  const t = pathname?.startsWith('/login') ? tEn : tApp;

  useEffect(() => {
    console.error(error);
    void hydrateLanguage();
  }, [error]);

  const logInAgain = () => {
    try {
      localStorage.removeItem(AUTH_STORAGE_KEY);
    } finally {
      window.location.assign('/login');
    }
  };

  return (
    <main className="flex min-h-screen items-center justify-center p-6">
      <div className="max-w-md rounded-lg border border-border bg-surface-0 p-6 shadow-card">
        <h1 className="text-title text-ink">{t('Something went wrong')}</h1>
        <p className="mt-1 text-body text-ink-muted">
          {t('The screen could not be shown. Try again, or log in again if it keeps happening.')}
        </p>
        <div className="mt-5 flex gap-2">
          <Button variant="primary" onClick={reset}>
            {t('Try again')}
          </Button>
          <Button onClick={logInAgain}>{t('Log in again')}</Button>
        </div>
      </div>
    </main>
  );
}
