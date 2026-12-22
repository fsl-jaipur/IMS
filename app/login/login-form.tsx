'use client';

import { LogIn } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useEffect, useState, type FormEvent } from 'react';
import { Button } from '@/components/ui/button';
import { Field, Input, describedBy } from '@/components/ui/field';
import { api, errorMessage } from '@/lib/api';
import { hydrateAuth, useAuthStore } from '@/lib/auth-store';
import { RELOGIN_FLAG_KEY, isKnownRole } from '@/lib/constants';
import { homeFor } from '@/lib/logic';

/** Where to go after login: the page the user asked for (?next=/products), or their home screen. */
const target = (role: Parameters<typeof homeFor>[0]): string => {
  const next = new URLSearchParams(window.location.search).get('next');
  return next && next.startsWith('/') && !next.startsWith('//') ? next : homeFor(role);
};

export const LoginForm = () => {
  const router = useRouter();
  const hydrated = useAuthStore((s) => s.hydrated);
  const user = useAuthStore((s) => s.user);
  const setSession = useAuthStore((s) => s.setSession);

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  // Shown once after the app ended a login whose role was renamed.
  const [relogin, setRelogin] = useState(false);

  useEffect(() => {
    try {
      if (sessionStorage.getItem(RELOGIN_FLAG_KEY)) {
        sessionStorage.removeItem(RELOGIN_FLAG_KEY);
        setRelogin(true);
      }
    } catch {
      /* private mode */
    }
    void hydrateAuth();
    // The login page is always English, whatever language was chosen inside the app.
    document.documentElement.lang = 'en-IN';
    document.documentElement.classList.remove('lang-hi');
  }, []);

  // Already logged in: go straight in.
  useEffect(() => {
    if (hydrated && user && isKnownRole(user.role)) router.replace(target(user.role));
  }, [hydrated, user, router]);

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!email.trim() || !password) {
      setError('Enter your email and password.');
      return;
    }
    setBusy(true);
    setError(null);
    try {
      // The backend sets the httpOnly login cookie; only the user's name and role are kept here.
      const newUser = await api.login(email.trim(), password);
      // Saving the session triggers the redirect effect above, which sends the user on.
      setSession(newUser);
    } catch (err) {
      setError(errorMessage(err, 'en')); // the login page is always English
      setBusy(false);
    }
  };

  return (
    <main className="flex min-h-screen items-center justify-center bg-surface-50 p-6">
      <div className="w-full max-w-sm">
        <div className="mb-6 flex items-center gap-2.5">
          <span aria-hidden className="flex h-8 w-8 items-center justify-center rounded-sm bg-brand text-label text-white">
            L
          </span>
          <span className="text-title text-ink">Label Chunariya IMS</span>
        </div>

        <div className="rounded-lg border border-border bg-surface-0 p-6 shadow-card">
          <h1 className="text-title text-ink">Log in</h1>
          <p className="mt-1 text-body text-ink-muted">Use the email and password your admin gave you.</p>
          {relogin && (
            <p role="status" className="mt-4 rounded-md bg-warning-50 px-3 py-2 text-label text-ink">
              Your access was updated. Please log in again.
            </p>
          )}

          <form noValidate onSubmit={handleSubmit} className="mt-5 flex flex-col gap-4">
            <Field id="login-email" label="Email" required>
              <Input
                id="login-email"
                type="email"
                autoComplete="username"
                autoFocus
                value={email}
                invalid={Boolean(error)}
                aria-required="true"
                aria-describedby={describedBy('login-email', undefined, error ?? undefined)}
                onChange={(e) => setEmail(e.target.value)}
              />
            </Field>
            <Field id="login-password" label="Password" required error={error ?? undefined}>
              <Input
                id="login-password"
                type="password"
                autoComplete="current-password"
                value={password}
                invalid={Boolean(error)}
                aria-required="true"
                aria-describedby={describedBy('login-password', undefined, error ?? undefined)}
                onChange={(e) => setPassword(e.target.value)}
              />
            </Field>
            <Button variant="primary" type="submit" loading={busy} className="mt-1 w-full">
              {!busy && <LogIn aria-hidden size={16} strokeWidth={1.8} />}
              {busy ? 'Logging in…' : 'Log in'}
            </Button>
          </form>
        </div>
      </div>
    </main>
  );
};
