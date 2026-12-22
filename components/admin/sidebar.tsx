'use client';

import { LogOut } from 'lucide-react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useState } from 'react';
import { api } from '@/lib/api';
import { cn } from '@/lib/cn';
import { useAuthStore } from '@/lib/auth-store';
import { ROLE_LABEL } from '@/lib/constants';
import { initials } from '@/lib/format';
import { NAV_SECTIONS, canSee } from './nav-items';
import { useT } from '@/lib/i18n';

const isActive = (pathname: string, href: string) =>
  href === '/' ? pathname === '/' : pathname === href || pathname.startsWith(`${href}/`);

export const Sidebar = ({ onNavigate }: { onNavigate?: () => void }) => {
  const pathname = usePathname();
  const router = useRouter();
  const user = useAuthStore((s) => s.user);
  const logout = useAuthStore((s) => s.logout);
  const t = useT();

  const [loggingOut, setLoggingOut] = useState(false);

  const handleLogout = async () => {
    setLoggingOut(true);
    try {
      await api.logout(); // clears the httpOnly login cookie
    } catch {
      /* offline or already expired: still sign out of this screen */
    } finally {
      logout(true);
      router.replace('/login');
    }
  };

  return (
    <div className="on-dark flex h-full w-sidebar flex-col bg-sidebar text-sidebar-ink">
      <div className="flex h-16 items-center gap-2.5 px-5">
        <span aria-hidden className="flex h-7 w-7 items-center justify-center rounded-sm bg-brand text-caption text-white">
          L
        </span>
        <span className="text-heading text-white">{t('Label Chunariya IMS')}</span>
      </div>

      <nav aria-label={t('Main')} className="scrollbar-none flex-1 overflow-y-auto px-3 py-2">
        {NAV_SECTIONS.map((section) => {
          const items = section.items.filter((item) => canSee(item, user?.role));
          if (items.length === 0) return null;
          return (
            <div key={section.title} className="mb-6">
              <p className="px-2 pb-2 text-caption uppercase tracking-wider text-sidebar-muted">{t(section.title)}</p>
              <ul className="flex flex-col gap-0.5">
                {items.map(({ href, label, icon: Icon }) => {
                  const active = isActive(pathname, href);
                  return (
                    <li key={href}>
                      <Link
                        href={href}
                        onClick={onNavigate}
                        aria-current={active ? 'page' : undefined}
                        className={cn(
                          'flex h-9 items-center gap-2.5 rounded-md px-2 text-label transition-colors',
                          active ? 'bg-brand text-white' : 'text-sidebar-ink hover:bg-sidebar-active',
                        )}
                      >
                        <Icon aria-hidden size={18} strokeWidth={1.8} />
                        {t(label)}
                      </Link>
                    </li>
                  );
                })}
              </ul>
            </div>
          );
        })}
      </nav>

      <div className="flex items-center gap-3 border-t border-sidebar-active px-5 py-4">
        <span aria-hidden className="flex h-8 w-8 shrink-0 items-center justify-center rounded-pill bg-sidebar-active text-caption text-white">
          {user ? initials(user.fullName) : '…'}
        </span>
        <div className="min-w-0 flex-1">
          <p className="truncate text-label text-white">
            {user?.fullName ?? ' '}
          </p>
          <p className="truncate text-caption text-sidebar-muted">{user ? t(ROLE_LABEL[user.role]) : ' '}</p>
        </div>
        <button
          type="button"
          onClick={handleLogout}
          disabled={loggingOut}
          aria-label={t('Log out')}
          title={t('Log out')}
          className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md text-sidebar-muted transition-colors hover:bg-sidebar-active hover:text-white disabled:opacity-50"
        >
          <LogOut aria-hidden size={16} strokeWidth={1.8} />
        </button>
      </div>
    </div>
  );
};
