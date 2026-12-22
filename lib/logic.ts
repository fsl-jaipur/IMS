import { DASHBOARD_ROLES, LOW_FABRIC_METERS, ROLE_STAGE, STAGES } from './constants';
import { formatMeters, formatNumber } from './format';
import { tEn, tn, type T } from './i18n';
import type { Alert, Overview, ProductProgress, Role, StageCode, User } from './types';

/** Index 0..3 of the furthest department a product has reached; -1 if nothing is cut yet. */
export const furthestStage = (p: Pick<ProductProgress, 'cut' | 'inStitching' | 'inJobWork' | 'inFinishing' | 'packedReady'>): number => {
  if (p.inFinishing > 0 || p.packedReady > 0) return 3;
  if (p.inJobWork > 0) return 2;
  if (p.inStitching > 0) return 1;
  if (p.cut > 0) return 0;
  return -1;
};

export const stageLabel = (index: number, tr: T = tEn): string => tr(index < 0 ? 'Not cut yet' : STAGES[index].name);

/** Pieces in a department right now, per product row. */
export const piecesIn = (p: ProductProgress): number => p.inStitching + p.inJobWork + p.inFinishing;

/**
 * Builds the "Needs attention" list from the dashboard overview. Most urgent first.
 * `tr` translates the text; product IDs and the reasons people typed stay as entered.
 */
export const buildAlerts = (
  o: Pick<Overview, 'inTransit' | 'recentRejections' | 'bundles'>,
  tr: T = tEn,
  limit = 8,
): Alert[] => {
  const alerts: Alert[] = [];

  for (const t of o.inTransit) {
    alerts.push({
      id: `transit-${t.productCode}-${t.fromStage}-${t.item}-${t.size}`,
      tone: 'warn',
      title: tn(tr, t.pieces, '{n} piece not received by {stage}', '{n} pieces not received by {stage}', {
        n: formatNumber(t.pieces),
        stage: tr(t.toStage ?? 'next department'),
      }),
      detail: t.size
        ? tr('{code} · {item} {size} · sent by {stage}', { code: t.productCode, item: tr(t.item), size: t.size, stage: tr(t.fromStage) })
        : tr('{code} · {item} · sent by {stage}', { code: t.productCode, item: tr(t.item), stage: tr(t.fromStage) }),
      productCode: t.productCode,
    });
  }

  for (const r of o.recentRejections.slice(0, 5)) {
    const amount =
      r.pieces != null
        ? tn(tr, r.pieces, '{n} piece', '{n} pieces', { n: formatNumber(r.pieces) })
        : formatMeters(r.meters ?? 0);
    // Cutting rejections name the part (no size); later departments name the item and size.
    const what = [r.part ? tr(r.part) : r.item ? tr(r.item) : null, r.size].filter(Boolean).join(' ');
    alerts.push({
      id: `rej-${r.productCode}-${r.stage}-${r.at}-${r.reason}`,
      tone: 'bad',
      title: tr('{amount} rejected in {stage}', { amount, stage: tr(r.stage) }),
      detail: `${r.productCode}${what ? ` · ${what}` : ''} · ${r.reason}`,
      productCode: r.productCode,
    });
  }

  for (const b of o.bundles) {
    if (b.receivedMeters > 0 && b.usedMeters > 0 && b.remainingMeters < LOW_FABRIC_METERS) {
      alerts.push({
        id: `low-${b.productCode}-${b.item}`,
        tone: 'fabric',
        title: tr('{item} fabric running low', { item: tr(b.item) }),
        detail: tr('{code} · {left} left of {total}', {
          code: b.productCode,
          left: formatMeters(b.remainingMeters),
          total: formatMeters(b.receivedMeters),
        }),
        productCode: b.productCode,
      });
    }
  }

  const order: Record<Alert['tone'], number> = { bad: 0, warn: 1, fabric: 2 };
  return alerts.sort((a, b) => order[a.tone] - order[b.tone]).slice(0, limit);
};

export const canSeeDashboard = (role: Role | undefined): boolean => !!role && DASHBOARD_ROLES.includes(role);

/** Product history (audit log, GET /production/:code/history): Admin only, as the backend allows. */
export const canSeeHistory = (role: Role | undefined): boolean => role === 'ADMIN';

/** Home page for a role: the dashboard for admins and account managers, products for everyone else. */
/** First screen after login: the dashboard, a department manager's own department, else Products. */
export const homeFor = (role: Role | undefined): string =>
  canSeeDashboard(role) ? '/' : role && ROLE_STAGE[role] ? '/production-orders' : '/products';

/** Departments with no active manager login (an admin does not count). */
export const uncoveredStages = (users: User[]): StageCode[] => {
  const covered = new Set(
    users.filter((u) => u.isActive).map((u) => ROLE_STAGE[u.role]).filter(Boolean) as StageCode[],
  );
  return STAGES.map((s) => s.code).filter((code) => !covered.has(code));
};

/** Product IDs: letters, numbers, - and _ (same rule as the backend). */
export const PRODUCT_CODE_PATTERN = /^[A-Za-z0-9][A-Za-z0-9_-]*$/;
