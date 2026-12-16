'use client';

import { Menu } from 'lucide-react';
import { usePathname } from 'next/navigation';
import { useEffect, useState, type ReactNode } from 'react';
import { IconButton } from '@/components/ui/icon-button';
import { Toaster } from '@/components/ui/toaster';
import { hydrateDataStore, useDataStore } from '@/lib/store';
import { PageSkeleton } from './page-skeleton';
import { Sidebar } from './sidebar';

/**
 * Fixed sidebar from lg up; an off-canvas menu below. Pages render only after
 * the demo data has been read from localStorage, so nothing flashes or mismatches.
 */
export const AppShell = ({ children }: { children: ReactNode }) => {
  const hydrated = useDataStore((s) => s.hydrated);
  const [menuOpen, setMenuOpen] = useState(false);
  const pathname = usePathname();

  useEffect(() => {
    void hydrateDataStore();
  }, []);

  useEffect(() => setMenuOpen(false), [pathname]);

  useEffect(() => {
    if (!menuOpen) return;
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setMenuOpen(false);
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [menuOpen]);

  return (
    <div className="min-h-screen">
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-md focus:bg-surface-0 focus:px-3 focus:py-2"
      >
        Skip to content
      </a>

      <aside className="fixed inset-y-0 left-0 z-30 hidden lg:block">
        <Sidebar />
      </aside>

      {menuOpen && (
        <div className="fixed inset-0 z-40 lg:hidden">
          <div aria-hidden className="absolute inset-0 bg-scrim" onClick={() => setMenuOpen(false)} />
          <aside className="relative h-full w-sidebar animate-slide-in shadow-overlay">
            <Sidebar onNavigate={() => setMenuOpen(false)} />
          </aside>
        </div>
      )}

      <div className="lg:pl-sidebar">
        <div className="sticky top-0 z-20 flex h-14 items-center gap-2 border-b border-border bg-surface-0 px-4 lg:hidden">
          <IconButton label="Open menu" onClick={() => setMenuOpen(true)} aria-expanded={menuOpen}>
            <Menu size={20} strokeWidth={1.8} />
          </IconButton>
          <span className="text-heading text-ink">Kurta IMS</span>
        </div>

        <main id="main" className="mx-auto w-full max-w-[1600px] px-4 py-6 sm:px-6 lg:px-8">
          {hydrated ? children : <PageSkeleton />}
        </main>
      </div>

      <Toaster />
    </div>
  );
};
