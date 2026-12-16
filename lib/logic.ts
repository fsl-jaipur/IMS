import { DASHBOARD_ROLES, LOW_FABRIC_METERS, ROLE_STAGE, STAGES } from './constants';
import { formatMeters, formatNumber, plural } from './format';
import type { Alert, Overview, ProductProgress, Role, StageCode, User } from './types';

/** Index 0..3 of the furthest department a product has reached; -1 if nothing is cut yet. */
export const furthestStage = (p: Pick<ProductProgress, 'cut' | 'inStitching' | 'inHandJob' | 'inFinishing' | 'packedReady'>): number => {
  if (p.inFinishing > 0 || p.packedReady > 0) return 3;
  if (p.inHandJob > 0) return 2;
  if (p.inStitching > 0) return 1;
  if (p.cut > 0) return 0;
  return -1;
};

export const stageLabel = (index: number): string => (index < 0 ? 'Not cut yet' : STAGES[index].name);

/** Pieces in a department right now, per product row. */
export const piecesIn = (p: ProductProgress): number => p.inStitching + p.inHandJob + p.inFinishing;

/** Builds the "Needs attention" list from the dashboard overview. Most urgent first. */
export const buildAlerts = (o: Pick<Overview, 'inTransit' | 'recentRejections' | 'bundles'>, limit = 8): Alert[] => {
  const alerts: Alert[] = [];

  for (const t of o.inTransit) {
    alerts.push({
      id: `transit-${t.productCode}-${t.fromStage}-${t.item}-${t.size}`,
      tone: 'warn',
      title: `${formatNumber(t.pieces)} ${plural(t.pieces, 'piece')} not received by ${t.toStage ?? 'next department'}`,
      detail: `${t.productCode} · ${t.item} ${t.size} · sent by ${t.fromStage}`,
      productCode: t.productCode,
    });
  }

  for (const r of o.recentRejections.slice(0, 5)) {
    const amount = r.pieces != null ? `${formatNumber(r.pieces)} ${plural(r.pieces, 'piece')}` : formatMeters(r.meters ?? 0);
    const what = [r.item, r.size].filter(Boolean).join(' ');
    alerts.push({
      id: `rej-${r.productCode}-${r.stage}-${r.at}-${r.reason}`,
      tone: 'bad',
      title: `${amount} rejected in ${r.stage}`,
      detail: `${r.productCode}${what ? ` · ${what}` : ''} · ${r.reason}`,
      productCode: r.productCode,
    });
  }

  for (const b of o.bundles) {
    if (b.receivedMeters > 0 && b.usedMeters > 0 && b.remainingMeters < LOW_FABRIC_METERS) {
      alerts.push({
        id: `low-${b.productCode}-${b.item}`,
        tone: 'fabric',
        title: `${b.item} fabric running low`,
        detail: `${b.productCode} · ${formatMeters(b.remainingMeters)} left of ${formatMeters(b.receivedMeters)}`,
        productCode: b.productCode,
      });
    }
  }

  const order: Record<Alert['tone'], number> = { bad: 0, warn: 1, fabric: 2 };
  return alerts.sort((a, b) => order[a.tone] - order[b.tone]).slice(0, limit);
};

export const canSeeDashboard = (role: Role | undefined): boolean => !!role && DASHBOARD_ROLES.includes(role);

/** Home page for a role: the dashboard for admins and account managers, products for everyone else. */
export const homeFor = (role: Role | undefined): string => (canSeeDashboard(role) ? '/' : '/products');

/** Departments with no active manager login (an admin does not count). */
export const uncoveredStages = (users: User[]): StageCode[] => {
  const covered = new Set(
    users.filter((u) => u.isActive).map((u) => ROLE_STAGE[u.role]).filter(Boolean) as StageCode[],
  );
  return STAGES.map((s) => s.code).filter((code) => !covered.has(code));
};

/** Product IDs: letters, numbers, - and _ (same rule as the backend). */
export const PRODUCT_CODE_PATTERN = /^[A-Za-z0-9][A-Za-z0-9_-]*$/;
