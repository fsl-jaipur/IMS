'use client';

import { Lock } from 'lucide-react';
import Link from 'next/link';
import type { ReactNode } from 'react';
import { Card } from '@/components/ui/card';
import { useAuthStore } from '@/lib/auth-store';
import { ROLE_LABEL } from '@/lib/constants';
import { homeFor } from '@/lib/logic';
import type { Role } from '@/lib/types';
import { PageHeader } from './page-header';

/** Shows its children only to the listed roles (ADMIN always). Others see a short explanation. */
export const RequireRole = ({ roles, title, children }: { roles: Role[]; title: string; children: ReactNode }) => {
  const user = useAuthStore((s) => s.user);
  if (!user) return null;
  if (user.role === 'ADMIN' || roles.includes(user.role)) return <>{children}</>;
  const others = roles.filter((r) => r !== 'ADMIN');

  return (
    <>
      <PageHeader title={title} subtitle={`Signed in as ${ROLE_LABEL[user.role]}`} />
      <Card className="max-w-2xl p-6">
        <span aria-hidden className="flex h-10 w-10 items-center justify-center rounded-md bg-surface-100 text-ink-muted">
          <Lock size={20} strokeWidth={1.8} />
        </span>
        <h2 className="mt-4 text-title text-ink">You don’t have access to this screen</h2>
        <p className="mt-1 text-body text-ink-muted">
          {others.length > 0
            ? `It is for ${others.map((r) => ROLE_LABEL[r]).join(', ')} and Admin logins.`
            : 'It is for Admin logins only.'}{' '}
          Ask an admin if you need it.
        </p>
        <Link href={homeFor(user.role)} className="mt-6 inline-block text-label text-fabric-700 underline underline-offset-2">
          Go to my home screen
        </Link>
      </Card>
    </>
  );
};
