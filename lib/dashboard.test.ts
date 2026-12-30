import { describe, expect, it } from 'vitest';
import { buildAttention, describeSplit, isRawMaterial, splitStyle, splitStyles } from './dashboard';
import { tEn } from './i18n';
import type { Overview, ProductProgress, StageCode } from './types';

const product = (p: Partial<ProductProgress>): ProductProgress => ({
  productCode: 'P1',
  imageUrl: null,
  receivedAt: '2026-12-16',
  cut: 0,
  inStitching: 0,
  inJobWork: 0,
  inFinishing: 0,
  rejected: 0,
  packedReady: 0,
  lastUpdate: null,
  ...p,
});

const stage = (stage: StageCode, s: Record<string, number> = {}) => ({
  stage, stageName: stage, received: 0, assigned: 0, completed: 0, rejected: 0, sentOn: 0,
  inDepartment: 0, waitingOrInProgress: 0, doneNotSent: 0, packedReady: 0, ...s,
});

const overview = (o: Partial<Overview>): Overview =>
  ({
    generatedAt: '2026-12-22T12:00:00Z', productCode: null,
    totals: { totalCut: 0, inProduction: 0, totalRejected: 0, packedReady: 0 },
    cutByPart: [], cutSets: [], bySize: [], byStage: [], tailors: [], jobWorkWorkers: [],
    rejectionsByStage: [], recentRejections: [], inTransit: [], products: [],
    fabric: { receivedMeters: 0, rejectedMeters: 0, usedMeters: 0, remainingMeters: 0, bundles: 0 },
    bundles: [], ...o,
  }) as Overview;

describe('splitStyle and describeSplit', () => {
  it('counts what has not left Cutting as waiting', () => {
    const p = product({ cut: 28 });
    const s = splitStyle(p, 0);
    expect(s.waiting).toBe(28);
    expect(describeSplit(s, p.cut, tEn)).toBe('All 28 waiting in cutting');
  });
  it('names the last two places pieces are', () => {
    const p = product({ cut: 170, inStitching: 137 });
    expect(describeSplit(splitStyle(p, 25), p.cut, tEn)).toBe('137 stitching, 25 on the way');
  });
  it('says when only the last pieces are in Finishing', () => {
    const p = product({ cut: 300, inFinishing: 5, packedReady: 291 });
    expect(describeSplit(splitStyle(p, 0), p.cut, tEn)).toBe('Last 5 in finishing');
  });
  it('never goes below zero when rejections push the sum over the cut', () => {
    expect(splitStyle(product({ cut: 10, packedReady: 12 }), 0).waiting).toBe(0);
  });
});

describe('splitStyles', () => {
  const rejection = (stage: string, pieces: number | null, productCode = 'DEMO-001') =>
    ({ productCode, stage, item: 'Top', size: 'M', pieces, meters: null, reason: 'Stain', worker: null, by: 'a', at: '' }) as Overview['recentRejections'][number];
  // 57 cut, 20 in Stitching, 2 rejected after Cutting: 35 wait in Cutting. The other 9 never counted as cut.
  const o = overview({
    byStage: [stage('CUTTING', { inDepartment: 231 })],
    products: [product({ productCode: 'DEMO-001', cut: 57, inStitching: 20, rejected: 9 }), product({ productCode: 'KT-1002', cut: 196 })],
    recentRejections: [rejection('Stitching', 1), rejection('JOB_WORK', 1), rejection('Cutting', 7), rejection('Raw material', 2), rejection('Raw material', null)],
  });

  it('takes off pieces rejected after Cutting, and only those', () => {
    expect([...splitStyles(o).values()].map((s) => s.waiting)).toEqual([35, 196]);
  });
  it('gives the same numbers in Needs attention, adding up to its total', () => {
    const [a] = buildAttention(o, tEn);
    expect([a.count, a.detail]).toEqual([231, 'KT-1002 has 196, DEMO-001 has 35']);
  });
  it("uses the backend's own number when there is one", () => {
    const sent = { ...o, products: [{ ...o.products[0], inCutting: 30 }, o.products[1]] };
    expect(splitStyles(sent).get('DEMO-001')?.waiting).toBe(30);
    const one = { ...o, products: [o.products[0]], byStage: [stage('CUTTING', { inDepartment: 34 })] };
    expect(splitStyles(one).get('DEMO-001')?.waiting).toBe(34);
  });
  it('knows raw material by code or by name', () => {
    expect(['Raw material', 'RAW_MATERIAL', 'Cutting'].map(isRawMaterial)).toEqual([true, true, false]);
  });
});

describe('buildAttention', () => {
  it('is empty when nothing is stuck', () => {
    expect(buildAttention(overview({}), tEn)).toEqual([]);
  });
  it('leads each item with its number', () => {
    const items = buildAttention(
      overview({
        byStage: [stage('CUTTING', { inDepartment: 103 }), stage('STITCHING', { doneNotSent: 28, waitingOrInProgress: 123 })],
        // 123 not finished, 20 of them with a tailor: 103 have no tailor yet.
        tailors: [{ employeeId: 1, employeeName: 'Ramesh', assigned: 30, completed: 10, rejected: 0, open: 20 }],
        products: [product({ productCode: 'DEMO-103', cut: 75 }), product({ productCode: 'LC1612', cut: 28 })],
        jobWorkWorkers: [{ employeeId: null, employeeName: '', assigned: 61, completed: 50, rejected: 0, open: 11 }],
      }),
      tEn,
    );
    expect(items.map((i) => [i.id, i.count])).toEqual([
      ['cut-not-sent', 103],
      ['no-tailor', 103],
      ['stitched-not-sent', 28],
      ['job-work-unnamed', 11],
    ]);
    expect(items[0].detail).toBe('DEMO-103 has 75, LC1612 has 28');
    expect(items[3].detail).toBe('All open job work has no worker recorded');
  });
  it('flags styles cut with no fabric used', () => {
    const bundle = { productCode: 'LC1615', item: 'Top', unit: 'METERS', usedMeters: 0 } as Overview['bundles'][number];
    const [a] = buildAttention(overview({ products: [product({ productCode: 'LC1615', cut: 29, inStitching: 29 })], bundles: [bundle] }), tEn);
    expect(a.id).toBe('no-fabric-used');
    expect(a.productCode).toBe('LC1615');
  });
});
