'use client';

import { Menu } from 'lucide-react';
import { usePathname, useRouter } from 'next/navigation';
import { useEffect, useState, type ReactNode } from 'react';
import { IconButton } from '@/components/ui/icon-button';
import { cn } from '@/lib/cn';
import { Toaster } from '@/components/ui/toaster';
import { api } from '@/lib/api';
import { hydrateAuth, useAuthStore } from '@/lib/auth-store';
import { RELOGIN_FLAG_KEY, isKnownRole } from '@/lib/constants';
import { hydrateLanguage, useLanguageStore, useT } from '@/lib/i18n';
import { LanguageToggle } from './language-toggle';
import { Sidebar } from './sidebar';
import { Loader } from '@/components/ui/loader';

/**
 * Fixed sidebar from lg up; an off-canvas menu below. The language toggle sits in the top bar below lg,
 * and in each page header from lg up (no top bar there, to save space).
 * Pages render only for a logged-in user (anyone else is sent to /login) and only once the saved
 * language is known, so a refresh never shows one language and then switches to the other.
 */
export const AppShell = ({ children }: { children: ReactNode }) => {
  const hydrated = useAuthStore((s) => s.hydrated);
  const loggedIn = useAuthStore((s) => Boolean(s.user));
  const signedOut = useAuthStore((s) => s.signedOut);
  const setUser = useAuthStore((s) => s.setUser);
  const role = useAuthStore((s) => s.user?.role);
  const logout = useAuthStore((s) => s.logout);
  const knownRole = isKnownRole(role);
  const langReady = useLanguageStore((s) => s.hydrated);
  const lang = useLanguageStore((s) => s.lang);
  const t = useT();
  const [menuOpen, setMenuOpen] = useState(false);
  const pathname = usePathname();
  const router = useRouter();

  useEffect(() => {
    void hydrateAuth();
    void hydrateLanguage();
  }, []);

  // Apply the chosen language to the whole page (screen readers, Hindi font). Undone when leaving the app,
  // so the login page is always plain English.
  useEffect(() => {
    if (!langReady) return;
    const html = document.documentElement;
    html.lang = lang === 'hi' ? 'hi' : 'en-IN';
    html.classList.toggle('lang-hi', lang === 'hi');
    return () => {
      html.lang = 'en-IN';
      html.classList.remove('lang-hi');
    };
  }, [lang, langReady]);

  // Not logged in or the session expired: go to the login page, then come back here.
  // After Log out on purpose, the next login starts at that person's home screen instead.
  useEffect(() => {
    if (hydrated && !loggedIn) {
      const next = !signedOut && pathname && pathname !== '/' ? `?next=${encodeURIComponent(pathname)}` : '';
      router.replace(`/login${next}`);
    }
  }, [hydrated, loggedIn, signedOut, pathname, router]);

  // Refresh the user's name and role from the server once per session (an admin may have changed them).
  useEffect(() => {
    if (!hydrated || !loggedIn) return;
    api
      .me()
      .then(setUser)
      .catch(() => {
        /* a 401 already logs out; a network error keeps the saved user */
      });
  }, [hydrated, loggedIn, setUser]);

  // A login made before a role was renamed (e.g. Hand Work → Job Work) still carries the old role, which no
  // screen knows. End it (the backend clears its cookie) and ask for a fresh login, which carries the new role.
  useEffect(() => {
    if (!hydrated || !role || knownRole) return;
    try {
      sessionStorage.setItem(RELOGIN_FLAG_KEY, '1');
    } catch {
      /* private mode: the login page just shows no note */
    }
    void api
      .logout()
      .catch(() => undefined)
      .finally(() => logout(true));
  }, [hydrated, role, knownRole, logout]);

  useEffect(() => setMenuOpen(false), [pathname]);

  useEffect(() => {
    if (!menuOpen) return;
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setMenuOpen(false);
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [menuOpen]);

  const ready = hydrated && langReady && loggedIn && knownRole;

  return (
    <div className="min-h-screen">
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-md focus:bg-surface-0 focus:px-3 focus:py-2"
      >
        {t('Skip to content')}
      </a>

      {ready && (
        <aside className="fixed inset-y-0 left-0 z-30 hidden lg:block">
          <Sidebar />
        </aside>
      )}

      {/* Small screens: the menu stays mounted and slides in from the left (and back out), the page dims behind it.
          Hidden (visibility) once closed, so its links are out of the tab order. */}
      {ready && (
        <div
          className={cn(
            'fixed inset-0 z-40 transition-[visibility] duration-500 lg:hidden',
            menuOpen ? 'visible' : 'pointer-events-none invisible',
          )}
          aria-hidden={!menuOpen}
        >
          <div
            aria-hidden
            className={cn('absolute inset-0 bg-scrim transition-opacity duration-500 ease-in-out', menuOpen ? 'opacity-100' : 'opacity-0')}
            onClick={() => setMenuOpen(false)}
          />
          <aside
            className={cn(
              'relative h-full w-sidebar shadow-overlay transition-transform duration-500 ease-[cubic-bezier(0.4,0,0.2,1)] will-change-transform',
              menuOpen ? 'translate-x-0' : '-translate-x-full',
            )}
          >
            <Sidebar onNavigate={() => setMenuOpen(false)} />
          </aside>
        </div>
      )}

      <div className="lg:pl-sidebar">
        {/* Phones and tablets only: the menu button and language toggle. From lg up the toggle is in the page header. */}
        <div className="sticky top-0 z-20 flex h-14 items-center gap-2 border-b border-border bg-surface-0 px-4 sm:px-6 lg:hidden">
          <div className="flex items-center gap-2">
            <IconButton label={t('Open menu')} onClick={() => setMenuOpen(true)} aria-expanded={menuOpen}>
              <Menu size={20} strokeWidth={1.8} />
            </IconButton>
            <span className="text-heading text-ink">{t('Label Chunariya IMS')}</span>
          </div>
          <div className="ml-auto">{ready && <LanguageToggle />}</div>
        </div>

        <main id="main" className="mx-auto w-full max-w-[1600px] px-4 py-6 sm:px-6 lg:px-8">
          {ready ? children : <Loader variant="page" />}
        </main>
      </div>

      {ready && <Toaster />}
    </div>
  );
};
