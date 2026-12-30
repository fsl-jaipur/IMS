import { STAGE_NAME } from './constants';
import { formatNumber } from './format';
import type { T } from './i18n';
import type { Overview, ProductProgress, StageCode } from './types';

/** Where one style's pieces are now. Waiting = cut but not yet sent on from Cutting. */
export interface StyleSplit {
  waiting: number;
  stitching: number;
  jobWork: number;
  finishing: number;
  onTheWay: number;
  packed: number;
  rejected: number;
}

export const transitByProduct = (o: Pick<Overview, 'inTransit'>): Map<string, number> => {
  const m = new Map<string, number>();
  for (const x of o.inTransit) m.set(x.productCode, (m.get(x.productCode) ?? 0) + x.pieces);
  return m;
};

/** The backend names a rejection's stage by code (JOB_WORK) or by name (Job Work). */
const stageKey = (stage: string) => stage.trim().toUpperCase().replace(/\s+/g, '_');

/** Raw material rejections are counted apart: they are not pieces made here. */
export const isRawMaterial = (stage: string): boolean => stageKey(stage) === 'RAW_MATERIAL';

const AFTER_CUTTING: string[] = ['STITCHING', 'JOB_WORK', 'FINISHING'] satisfies StageCode[];

/** Pieces rejected in Stitching, Job Work or Finishing, per product: they left Cutting and are in no department. */
export const rejectedAfterCutting = (o: Pick<Overview, 'recentRejections'>): Map<string, number> => {
  const m = new Map<string, number>();
  for (const r of o.recentRejections) {
    if (AFTER_CUTTING.includes(stageKey(r.stage))) m.set(r.productCode, (m.get(r.productCode) ?? 0) + (r.pieces ?? 0));
  }
  return m;
};

/** Where every product's pieces are. The pieces waiting in Cutting are the backend's own number when it sends one. */
export const splitStyles = (o: Overview): Map<string, StyleSplit> => {
  const transit = transitByProduct(o);
  const rejected = rejectedAfterCutting(o);
  const cutting = stageOf(o, 'CUTTING')?.inDepartment;
  return new Map(
    o.products.map((p) => {
      const split = splitStyle(p, transit.get(p.productCode) ?? 0, rejected.get(p.productCode) ?? 0);
      // With a single product the department's total is that product's number.
      const exact = p.inCutting ?? (o.products.length === 1 ? cutting : undefined);
      return [p.productCode, exact === undefined ? split : { ...split, waiting: exact }];
    }),
  );
};

export const splitStyle = (p: ProductProgress, onTheWay: number, rejectedAfter = 0): StyleSplit => {
  const moved = p.inStitching + p.inJobWork + p.inFinishing + onTheWay + p.packedReady + rejectedAfter;
  return {
    waiting: Math.max(0, p.cut - moved),
    stitching: p.inStitching,
    jobWork: p.inJobWork,
    finishing: p.inFinishing,
    onTheWay,
    packed: p.packedReady,
    rejected: p.rejected,
  };
};

/** One short line: "23 stitching, 4 job work", "All 28 waiting in cutting", "Last 5 in finishing". */
export const describeSplit = (s: StyleSplit, cut: number, t: T): string => {
  if (cut === 0) return t('Not cut yet');
  const moving = s.stitching + s.jobWork + s.finishing + s.onTheWay;
  if (moving === 0 && s.packed === 0) return t('All {n} waiting in cutting', { n: formatNumber(s.waiting) });
  if (moving === 0) return t('All packed');
  if (s.packed > 0 && s.finishing === moving) return t('Last {n} in finishing', { n: formatNumber(s.finishing) });
  const parts: string[] = [];
  if (s.waiting > 0) parts.push(t('{n} in cutting', { n: formatNumber(s.waiting) }));
  if (s.stitching > 0) parts.push(t('{n} stitching', { n: formatNumber(s.stitching) }));
  if (s.jobWork > 0) parts.push(t('{n} job work', { n: formatNumber(s.jobWork) }));
  if (s.finishing > 0) parts.push(t('{n} finishing', { n: formatNumber(s.finishing) }));
  if (s.onTheWay > 0) parts.push(t('{n} on the way', { n: formatNumber(s.onTheWay) }));
  return parts.slice(-2).join(', ');
};

export const stageName = (code: string, t: T): string => t(STAGE_NAME[code as StageCode] ?? code);

export const stageOf = (o: Overview, code: StageCode) => o.byStage.find((s) => s.stage === code);

/** Pieces in Stitching not given to a tailor yet: not finished, and not open with any tailor. */
export const noTailorYet = (o: Overview): number =>
  Math.max(0, (stageOf(o, 'STITCHING')?.waitingOrInProgress ?? 0) - o.tailors.reduce((sum, w) => sum + w.open, 0));

export interface Attention {
  id: string;
  count: number;
  title: string;
  detail: string;
  productCode?: string;
}

/** What the factory should look at, biggest first. Every item carries the number it is about. */
export const buildAttention = (o: Overview, t: T): Attention[] => {
  const out: Attention[] = [];

  const waiting = [...splitStyles(o)]
    .map(([code, s]) => ({ code, n: s.waiting }))
    .filter((x) => x.n > 0)
    .sort((a, b) => b.n - a.n);
  const waitingTotal = stageOf(o, 'CUTTING')?.inDepartment ?? waiting.reduce((s, x) => s + x.n, 0);
  if (waitingTotal > 0) {
    out.push({
      id: 'cut-not-sent',
      count: waitingTotal,
      title: t('Cut pieces not sent to stitching'),
      detail: waiting
        .slice(0, 2)
        .map((x) => t('{code} has {n}', { code: x.code, n: formatNumber(x.n) }))
        .join(', '),
      productCode: waiting.length === 1 ? waiting[0].code : undefined,
    });
  }

  const noTailor = noTailorYet(o);
  if (noTailor > 0) {
    out.push({ id: 'no-tailor', count: noTailor, title: t('Pieces in stitching with no tailor'), detail: t('Received, not given out') });
  }

  const stitchedWaiting = stageOf(o, 'STITCHING')?.doneNotSent ?? 0;
  if (stitchedWaiting > 0) {
    out.push({ id: 'stitched-not-sent', count: stitchedWaiting, title: t('Stitched pieces not sent on'), detail: t('Done and still in stitching') });
  }

  const lost = o.inTransit.filter((x) => x.toStage === null);
  const lostPieces = lost.reduce((s, x) => s + x.pieces, 0);
  if (lostPieces > 0) {
    const first = lost[0];
    const what = [t(first.item), first.size ? t('size {size}', { size: first.size }) : null].filter(Boolean).join(', ');
    out.push({
      id: 'no-destination',
      count: lostPieces,
      title: t('Pieces sent with no destination'),
      detail: t('{code} · {what}, sent from {stage}', { code: first.productCode, what, stage: stageName(first.fromStage, t) }),
      productCode: lost.every((x) => x.productCode === first.productCode) ? first.productCode : undefined,
    });
  }

  const openJobWork = o.jobWorkWorkers.reduce((s, w) => s + w.open, 0);
  const unnamed = o.jobWorkWorkers.filter((w) => w.employeeId === null).reduce((s, w) => s + w.open, 0);
  if (unnamed > 0) {
    out.push({
      id: 'job-work-unnamed',
      count: unnamed,
      title: t('Job work pieces with no name'),
      detail: unnamed === openJobWork ? t('All open job work has no worker recorded') : t('{n} of {m} open pieces', { n: formatNumber(unnamed), m: formatNumber(openJobWork) }),
    });
  }

  const usedByCode = new Map<string, { used: number; meters: boolean }>();
  for (const b of o.bundles) {
    const cur = usedByCode.get(b.productCode) ?? { used: 0, meters: false };
    const meters = (b.unit ?? 'METERS') === 'METERS';
    usedByCode.set(b.productCode, { used: cur.used + (meters ? b.usedMeters : 0), meters: cur.meters || meters });
  }
  const noFabricUsed = o.products.filter((p) => {
    const u = usedByCode.get(p.productCode);
    return p.cut > 0 && u?.meters && u.used === 0;
  });
  if (noFabricUsed.length > 0) {
    out.push({
      id: 'no-fabric-used',
      count: noFabricUsed.length,
      title: t('Styles cut with 0 m fabric used'),
      detail: t('{codes}. Fabric left may read too high.', { codes: noFabricUsed.map((p) => p.productCode).join(', ') }),
      productCode: noFabricUsed.length === 1 ? noFabricUsed[0].productCode : undefined,
    });
  }

  return out;
};
