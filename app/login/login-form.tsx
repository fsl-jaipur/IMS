'use client';

import { LogIn } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useEffect, useState, type FormEvent } from 'react';
import { Button } from '@/components/ui/button';
import { Field, Input, describedBy } from '@/components/ui/field';
import { api, errorMessage } from '@/lib/api';
import { hydrateAuth, useAuthStore } from '@/lib/auth-store';
import { homeFor } from '@/lib/logic';

/** Where to go after login: the page the user asked for (?next=/products), or their home screen. */
const target = (role: Parameters<typeof homeFor>[0]): string => {
  const next = new URLSearchParams(window.location.search).get('next');
  return next && next.startsWith('/') && !next.startsWith('//') ? next : homeFor(role);
};

export const LoginForm = () => {
  const router = useRouter();
  const hydrated = useAuthStore((s) => s.hydrated);
  const token = useAuthStore((s) => s.token);
  const user = useAuthStore((s) => s.user);
  const setSession = useAuthStore((s) => s.setSession);

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    void hydrateAuth();
    // The login page is always English, whatever language was chosen inside the app.
    document.documentElement.lang = 'en-IN';
    document.documentElement.classList.remove('lang-hi');
  }, []);

  // Already logged in: go straight in.
  useEffect(() => {
    if (hydrated && token && user) router.replace(target(user.role));
  }, [hydrated, token, user, router]);

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!email.trim() || !password) {
      setError('Enter your email and password.');
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const { token: newToken, user: newUser } = await api.login(email.trim(), password);
      // Saving the session triggers the redirect effect above, which sends the user on.
      setSession(newToken, { ...newUser, userId: Number(newUser.userId) });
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
            K
          </span>
          <span className="text-title text-ink">Kurta IMS</span>
        </div>

        <div className="rounded-lg border border-border bg-surface-0 p-6 shadow-card">
          <h1 className="text-title text-ink">Log in</h1>
          <p className="mt-1 text-body text-ink-muted">Use the email and password your admin gave you.</p>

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
            <Button variant="primary" type="submit" disabled={busy} className="mt-1 w-full">
              <LogIn aria-hidden size={16} strokeWidth={1.8} />
              {busy ? 'Logging in…' : 'Log in'}
            </Button>
          </form>
        </div>
      </div>
    </main>
  );
};
