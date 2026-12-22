'use client';

import { useEffect, useState } from 'react';
import { PageHeader } from '@/components/admin/page-header';
import { useAuthStore } from '@/lib/auth-store';
import { cn } from '@/lib/cn';
import { DASHBOARD_ROLES, ROLE_STAGE, STAGES } from '@/lib/constants';
import { useT } from '@/lib/i18n';
import { DEPARTMENTS } from '@/lib/departments';
import type { StageCode } from '@/lib/types';
import { RawMaterialView } from '../../fabric-rolls/_components/raw-material-view';
import { CuttingView } from './cutting-view';
import { DepartmentView } from './department-view';

/** Raw material is the first department: the store that receives material and gives it to Cutting. */
type Dept = 'RAW_MATERIAL' | StageCode;

const PATH: Record<Dept, string> = {
  RAW_MATERIAL: 'raw-material',
  CUTTING: 'cutting',
  STITCHING: 'stitching',
  JOB_WORK: 'job-work',
  FINISHING: 'finishing',
};

const TABS: { code: Dept; name: string }[] = [{ code: 'RAW_MATERIAL', name: 'Raw material' }, ...STAGES];

const readDept = (): Dept | null => {
  if (typeof window === 'undefined') return null;
  const p = new URLSearchParams(window.location.search).get('dept');
  return (Object.keys(PATH) as Dept[]).find((k) => PATH[k] === p) ?? null;
};

/** One tab per department, starting with Raw material. A department manager starts on their own department. */
export const DepartmentsView = () => {
  const t = useT();
  const role = useAuthStore((s) => s.user?.role);
  // Raw material is for Admin and Account manager only (as the backend allows).
  const seesRaw = !!role && DASHBOARD_ROLES.includes(role);
  const tabs = seesRaw ? TABS : TABS.filter((d) => d.code !== 'RAW_MATERIAL');
  // Unknown until the link and role are read: showing a default tab first would load its data for nothing.
  const [dept, setDept] = useState<Dept | null>(null);

  useEffect(() => {
    const asked = readDept();
    const allowed = asked && (asked !== 'RAW_MATERIAL' || seesRaw) ? asked : null;
    setDept(allowed ?? (role ? ROLE_STAGE[role] : undefined) ?? (seesRaw ? 'RAW_MATERIAL' : 'CUTTING'));
  }, [role, seesRaw]);

  const choose = (code: Dept) => {
    setDept(code);
    const url = new URL(window.location.href);
    url.searchParams.set('dept', PATH[code]);
    window.history.replaceState(null, '', url);
  };

  return (
    <>
      <PageHeader title={t('Departments')} subtitle={t('Raw material is received and sent to Cutting. Cutting records parts and complete sets. Sizes start in Stitching, when pieces are given to a tailor.')} />

      {/* Phones: one row of small tabs that scrolls sideways. From sm up they wrap. */}
      <div
        role="tablist"
        aria-label={t('Departments')}
        className="scrollbar-none -mx-4 mb-4 flex gap-1.5 overflow-x-auto px-4 sm:mx-0 sm:mb-6 sm:flex-wrap sm:gap-2 sm:overflow-visible sm:px-0"
      >
        {tabs.map((s, i) => {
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
                'inline-flex h-8 shrink-0 items-center gap-2 whitespace-nowrap rounded-pill border px-3 text-caption transition-colors sm:h-9 sm:px-4 sm:text-label',
                selected ? 'border-production-700 bg-production-50 text-production-700' : 'border-border-strong bg-surface-0 text-ink hover:bg-surface-100',
              )}
            >
              {i + 1}. {t(s.name)}
            </button>
          );
        })}
      </div>

      <div id="department-panel" role="tabpanel" aria-labelledby={`tab-${dept}`}>
        {dept === null ? null : dept === 'RAW_MATERIAL' ? (
          <RawMaterialView />
        ) : dept === 'CUTTING' ? (
          <CuttingView />
        ) : (
          <DepartmentView key={dept} config={DEPARTMENTS[dept]} />
        )}
      </div>
    </>
  );
};
