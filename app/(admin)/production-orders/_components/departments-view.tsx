'use client';

import { Clock } from 'lucide-react';
import { useEffect, useState } from 'react';
import { PageHeader } from '@/components/admin/page-header';
import { Card } from '@/components/ui/card';
import { useAuthStore } from '@/lib/auth-store';
import { cn } from '@/lib/cn';
import { ROLE_STAGE, STAGES } from '@/lib/constants';
import { useT } from '@/lib/i18n';
import type { StageCode } from '@/lib/types';
import { CuttingView } from './cutting-view';

/** Departments with a screen so far. */
const BUILT: StageCode[] = ['CUTTING'];
const NEXT_POINTS: Partial<Record<StageCode, string>> = {
  STITCHING: 'Stitching: receive, assign to tailors, record their finished pieces, send to Hand Job',
  HAND_JOB: 'Hand Job: receive, assign, record finished pieces, send to Finishing',
  FINISHING: 'Finishing: receive, mark finished and packed, record rejections',
};
const PATH: Record<StageCode, string> = { CUTTING: 'cutting', STITCHING: 'stitching', HAND_JOB: 'hand-job', FINISHING: 'finishing' };

const readDept = (): StageCode | null => {
  if (typeof window === 'undefined') return null;
  const p = new URLSearchParams(window.location.search).get('dept');
  return (Object.keys(PATH) as StageCode[]).find((k) => PATH[k] === p) ?? null;
};

/** One tab per department. A department manager starts on their own department. */
export const DepartmentsView = () => {
  const t = useT();
  const role = useAuthStore((s) => s.user?.role);
  const [dept, setDept] = useState<StageCode>('CUTTING');

  useEffect(() => {
    setDept(readDept() ?? (role ? ROLE_STAGE[role] : undefined) ?? 'CUTTING');
  }, [role]);

  const choose = (code: StageCode) => {
    setDept(code);
    const url = new URL(window.location.href);
    url.searchParams.set('dept', PATH[code]);
    window.history.replaceState(null, '', url);
  };

  const name = STAGES.find((s) => s.code === dept)?.name ?? '';

  return (
    <>
      <PageHeader title={t('Departments')} subtitle={t('Record the pieces in each department, by item and size.')} />

      <div role="tablist" aria-label={t('Departments')} className="mb-6 flex flex-wrap gap-2">
        {STAGES.map((s, i) => {
          const selected = s.code === dept;
          return (
            <button
              key={s.code}
              type="button"
              role="tab"
              id={`tab-${s.code}`}
              aria-selected={selected}
              aria-controls="department-panel"
              onClick={() => choose(s.code)}
              className={cn(
                'inline-flex h-9 items-center gap-2 rounded-pill border px-4 text-label transition-colors',
                selected ? 'border-production-700 bg-production-50 text-production-700' : 'border-border-strong bg-surface-0 text-ink hover:bg-surface-100',
              )}
            >
              {i + 1}. {t(s.name)}
              {!BUILT.includes(s.code) && <span className="text-caption font-normal text-ink-muted">· {t('Coming next')}</span>}
            </button>
          );
        })}
      </div>

      <div id="department-panel" role="tabpanel" aria-labelledby={`tab-${dept}`}>
        {dept === 'CUTTING' ? (
          <CuttingView />
        ) : (
          <Card className="max-w-2xl p-6">
            <span aria-hidden className="flex h-10 w-10 items-center justify-center rounded-md bg-surface-100 text-ink-muted">
              <Clock size={20} strokeWidth={1.8} />
            </span>
            <h2 className="mt-4 text-title text-ink">{t('The {name} screen is coming next', { name: t(name) })}</h2>
            {NEXT_POINTS[dept] && <p className="mt-1 text-body text-ink-muted">{t(NEXT_POINTS[dept]!)}</p>}
          </Card>
        )}
      </div>
    </>
  );
};
