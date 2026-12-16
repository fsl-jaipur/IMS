'use client';

import { useEffect } from 'react';
import { Button } from '@/components/ui/button';
import { AUTH_STORAGE_KEY } from '@/lib/constants';

export default function Error({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => {
    console.error(error);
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
        <h1 className="text-title text-ink">Something went wrong</h1>
        <p className="mt-1 text-body text-ink-muted">
          The screen could not be shown. Try again, or log in again if it keeps happening.
        </p>
        <div className="mt-5 flex gap-2">
          <Button variant="primary" onClick={reset}>
            Try again
          </Button>
          <Button onClick={logInAgain}>Log in again</Button>
        </div>
      </div>
    </main>
  );
}
