'use client';

import { Clock } from 'lucide-react';
import Link from 'next/link';
import { Card } from '@/components/ui/card';
import { useT } from '@/lib/i18n';
import { PageHeader } from './page-header';

interface ComingNextProps {
  /** English text; translated here. */
  title: string;
  summary: string;
  points: string[];
  /** Backend endpoints that already exist (shown as code, not translated). */
  endpoints?: string[];
}

/** Placeholder for screens that are planned next. */
export const ComingNext = ({ title, summary, points, endpoints = [] }: ComingNextProps) => {
  const t = useT();
  return (
    <>
      <PageHeader title={t(title)} subtitle={t('Coming next')} />
      <Card className="max-w-2xl p-6">
        <span aria-hidden className="flex h-10 w-10 items-center justify-center rounded-md bg-surface-100 text-ink-muted">
          <Clock size={20} strokeWidth={1.8} />
        </span>
        <h2 className="mt-4 text-title text-ink">{t('This screen is coming next')}</h2>
        <p className="mt-1 text-body text-ink-muted">{t(summary)}</p>
        <ul className="mt-4 list-disc space-y-1 pl-5 text-body text-ink">
          {points.map((p) => (
            <li key={p}>{t(p)}</li>
          ))}
          {endpoints.length > 0 && (
            <li>
              {t('Already in the backend:')}{' '}
              {endpoints.map((e, i) => (
                <span key={e}>
                  {i > 0 && ', '}
                  <code className="text-caption">{e}</code>
                </span>
              ))}
            </li>
          )}
        </ul>
        <Link href="/" className="mt-6 inline-block text-label text-fabric-700 underline underline-offset-2">
          {t('Back to the dashboard')}
        </Link>
      </Card>
    </>
  );
};
