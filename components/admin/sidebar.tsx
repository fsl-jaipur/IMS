'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { cn } from '@/lib/cn';
import { useDataStore } from '@/lib/store';
import { toast } from '@/lib/toast-store';
import { NAV_SECTIONS } from './nav-items';

const isActive = (pathname: string, href: string) =>
  href === '/' ? pathname === '/' : pathname === href || pathname.startsWith(`${href}/`);

export const Sidebar = ({ onNavigate }: { onNavigate?: () => void }) => {
  const pathname = usePathname();
  const reset = useDataStore((s) => s.reset);

  const handleReset = () => {
    reset();
    toast('Demo data reset');
  };

  return (
    <div className="on-dark flex h-full w-sidebar flex-col bg-sidebar text-sidebar-ink">
      <div className="flex h-16 items-center gap-2.5 px-5">
        <span aria-hidden className="flex h-7 w-7 items-center justify-center rounded-sm bg-brand text-caption text-white">
          K
        </span>
        <span className="text-heading text-white">Kurta IMS</span>
      </div>

      <nav aria-label="Main" className="flex-1 overflow-y-auto px-3 py-2">
        {NAV_SECTIONS.map((section) => (
          <div key={section.title} className="mb-6">
            <p className="px-2 pb-2 text-caption uppercase tracking-wider text-sidebar-muted">{section.title}</p>
            <ul className="flex flex-col gap-0.5">
              {section.items.map(({ href, label, icon: Icon }) => {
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
                      {label}
                    </Link>
                  </li>
                );
              })}
            </ul>
          </div>
        ))}
      </nav>

      <div className="flex items-center gap-3 border-t border-sidebar-active px-5 py-4">
        <span aria-hidden className="flex h-8 w-8 shrink-0 items-center justify-center rounded-pill bg-sidebar-active text-caption text-white">
          AD
        </span>
        <div className="min-w-0">
          <p className="truncate text-label text-white">Admin · Owner access</p>
          <button
            type="button"
            onClick={handleReset}
            className="text-caption text-sidebar-muted underline underline-offset-2 hover:text-white"
          >
            Reset demo data
          </button>
        </div>
      </div>
    </div>
  );
};
