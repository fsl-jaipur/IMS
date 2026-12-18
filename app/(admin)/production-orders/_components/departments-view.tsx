'use client';

import { useEffect, useState } from 'react';
import { PageHeader } from '@/components/admin/page-header';
import { useAuthStore } from '@/lib/auth-store';
import { cn } from '@/lib/cn';
import { ROLE_STAGE, STAGES } from '@/lib/constants';
import { useT } from '@/lib/i18n';
import { DEPARTMENTS } from '@/lib/departments';
import type { StageCode } from '@/lib/types';
import { CuttingView } from './cutting-view';
import { DepartmentView } from './department-view';

const PATH: Record<StageCode, string> = { CUTTING: 'cutting', STITCHING: 'stitching', JOB_WORK: 'job-work', FINISHING: 'finishing' };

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

  return (
    <>
      <PageHeader title={t('Departments')} subtitle={t('Cutting records parts and complete sets. Sizes start in Stitching, when pieces are given to a tailor.')} />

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
            </button>
          );
        })}
      </div>

      <div id="department-panel" role="tabpanel" aria-labelledby={`tab-${dept}`}>
        {dept === 'CUTTING' ? <CuttingView /> : <DepartmentView key={dept} config={DEPARTMENTS[dept]} />}
      </div>
    </>
  );
};
