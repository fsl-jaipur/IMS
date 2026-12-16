import {
  ALL_STAGES_AREA,
  LOW_STOCK_METERS,
  SKU_PREFIX,
  STAGES,
} from './constants';
import { formatMeters, formatShortDate } from './format';
import type {
  Alert,
  Batch,
  BatchStage,
  FabricLot,
  Manager,
  Product,
  ProductCategory,
  Size,
  Stage,
} from './types';

/**
 * A set needs one piece of every size, so the number of complete sets is the
 * smallest count across the sizes. A size with no entry counts as 0.
 */
export const completeSets = (
  piecesBySize: Partial<Record<Size, number>>,
  sizes: Size[] = Object.keys(piecesBySize) as Size[],
): number => {
  if (sizes.length === 0) return 0;
  return Math.max(0, Math.min(...sizes.map((size) => Math.floor(piecesBySize[size] ?? 0))));
};

/** -1 for "Production batch" (not cut yet), else 0..5. */
export const stageIndex = (stage: BatchStage): number =>
  stage === 'Production batch' ? -1 : STAGES.indexOf(stage);

/**
 * Pieces at stage i count as (i + 1) / 7 done; finished sets count as fully
 * done pieces (sets × sizes per set). Result is a whole percent, 0..100.
 */
export const batchProgress = (batch: Batch, sizesPerSet: number): number => {
  if (batch.plannedPieces <= 0) return 0;
  const steps = STAGES.length + 1;
  const inWork = STAGES.reduce(
    (sum, stage, i) => sum + (batch.piecesAt[stage] ?? 0) * ((i + 1) / steps),
    0,
  );
  const done = batch.finishedSets * Math.max(sizesPerSet, 0);
  const pct = ((done + inWork) / batch.plannedPieces) * 100;
  return Math.min(100, Math.max(0, Math.round(pct)));
};

export const piecesInWork = (batch: Batch): number =>
  STAGES.reduce((sum, stage) => sum + (batch.piecesAt[stage] ?? 0), 0);

export const stageTotals = (batches: Batch[]): Record<Stage, number> =>
  STAGES.reduce(
    (acc, stage) => {
      acc[stage] = batches.reduce((sum, b) => sum + (b.piecesAt[stage] ?? 0), 0);
      return acc;
    },
    {} as Record<Stage, number>,
  );

interface AlertInput {
  batches: Batch[];
  products: Product[];
  lots: FabricLot[];
}

const ALERT_ORDER: Record<Alert['tone'], number> = { bad: 0, warn: 1, fabric: 2 };

export const buildAlerts = ({ batches, products, lots }: AlertInput): Alert[] => {
  const productName = (id: string) => products.find((p) => p.id === id)?.name ?? 'Unknown product';
  const alerts: Alert[] = [];

  for (const b of batches) {
    if (b.blockedBy) {
      alerts.push({
        id: `blocked-${b.id}`,
        tone: 'bad',
        title: `Sets blocked in ${b.id}`,
        detail: `${b.blockedBy} · ${productName(b.productId)}`,
        batchId: b.id,
      });
    }
    if (b.rework > 0) {
      alerts.push({
        id: `rework-${b.id}`,
        tone: 'warn',
        title: `${b.rework.toLocaleString('en-IN')} pieces in rework`,
        detail: `${b.id} · sent back to Stitching from Quality check`,
        batchId: b.id,
      });
    }
    if (b.currentStage === 'Production batch' && b.rollsAllocated > 0) {
      alerts.push({
        id: `uncut-${b.id}`,
        tone: 'fabric',
        title: `${b.rollsAllocated} rolls allocated, not cut`,
        detail: `${b.id} · ${productName(b.productId)} · due ${formatShortDate(b.due)}`,
        batchId: b.id,
      });
    }
  }

  for (const lot of lots) {
    if (lot.metersLeft < LOW_STOCK_METERS) {
      alerts.push({
        id: `low-${lot.lot}`,
        tone: 'warn',
        title: `${lot.lot} is running low`,
        detail: `${formatMeters(lot.metersLeft)} of ${lot.fabric} left`,
      });
    }
  }

  return alerts.sort((a, b) => ALERT_ORDER[a.tone] - ALERT_ORDER[b.tone]);
};

const GENERIC_WORDS = new Set(['kurti', 'kurta', 'set', 'and', 'with', 'the', 'of']);
const VOWELS = new Set(['A', 'E', 'I', 'O', 'U']);

const skuCode = (name: string): string => {
  const words = name
    .toUpperCase()
    .replace(/[^A-Z\s-]/g, '')
    .split(/[\s-]+/)
    .filter(Boolean);
  if (words.length === 0) return 'NEW';
  const meaningful = words.filter((w) => !GENERIC_WORDS.has(w.toLowerCase()));
  const source = meaningful.length > 0 ? meaningful : words;

  let code = source.map((w) => w[0]).join('').slice(0, 3);
  if (code.length < 3) {
    const rest = source[0].slice(1).split('');
    const consonants = rest.filter((c) => !VOWELS.has(c));
    for (const c of [...consonants, ...rest]) {
      if (code.length >= 3) break;
      code += c;
    }
  }
  return code.padEnd(3, 'X');
};

/**
 * "<category prefix>-<3 letters from the name>-<running number>".
 * The number is one more than the highest number already used in that category.
 */
export const suggestSku = (name: string, category: ProductCategory, existing: string[]): string => {
  const prefix = SKU_PREFIX[category];
  const taken = new Set(existing.map((s) => s.toUpperCase()));
  const highest = existing.reduce((max, sku) => {
    const match = sku.toUpperCase().match(new RegExp(`^${prefix}-[A-Z]+-(\\d+)$`));
    return match ? Math.max(max, Number(match[1])) : max;
  }, 0);

  const code = skuCode(name);
  let n = highest + 1;
  let sku = `${prefix}-${code}-${String(n).padStart(2, '0')}`;
  while (taken.has(sku)) {
    n += 1;
    sku = `${prefix}-${code}-${String(n).padStart(2, '0')}`;
  }
  return sku;
};

/** Stages no Stage supervisor looks after. A Production manager does not count. */
export const uncoveredStages = (managers: Manager[]): Stage[] => {
  const covered = new Set(
    managers.filter((m) => m.role === 'Stage supervisor').flatMap((m) => m.areas),
  );
  return STAGES.filter((stage) => !covered.has(stage));
};

export const isStage = (area: string): area is Stage => (STAGES as string[]).includes(area);
export const isAllStages = (area: string): boolean => area === ALL_STAGES_AREA;
