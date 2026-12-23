import { describe, expect, it } from 'vitest';
import { buildAlerts, canSeeDashboard, canSeeHistory, departmentsFor, furthestStage, homeFor, stageLabel, uncoveredStages } from './logic';
import type { User } from './types';

const progress = (p: Partial<Parameters<typeof furthestStage>[0]>) => ({
  cut: 0,
  inStitching: 0,
  inJobWork: 0,
  inFinishing: 0,
  packedReady: 0,
  ...p,
});

describe('furthestStage', () => {
  it('is -1 before anything is cut', () => {
    expect(furthestStage(progress({}))).toBe(-1);
    expect(stageLabel(-1)).toBe('Not cut yet');
  });
  it('follows the furthest department with pieces', () => {
    expect(furthestStage(progress({ cut: 10 }))).toBe(0);
    expect(furthestStage(progress({ cut: 10, inStitching: 4 }))).toBe(1);
    expect(furthestStage(progress({ cut: 10, inStitching: 4, inJobWork: 1 }))).toBe(2);
    expect(furthestStage(progress({ cut: 10, packedReady: 3 }))).toBe(3);
    expect(stageLabel(2)).toBe('Job Work');
  });
});

describe('buildAlerts', () => {
  const base = { inTransit: [], recentRejections: [], bundles: [] };

  it('is empty when nothing needs attention', () => {
    expect(buildAlerts(base)).toEqual([]);
  });

  it('puts rejections first, then pieces in transit, then low fabric', () => {
    const alerts = buildAlerts({
      inTransit: [{ productCode: 'K-1', fromStage: 'Cutting', toStage: 'Stitching', item: 'Top', size: 'M', pieces: 2 }],
      recentRejections: [
        { productCode: 'K-1', stage: 'Stitching', item: 'Top', size: 'M', pieces: 3, meters: null, reason: 'Wrong stitch', worker: null, by: 'a', at: '2026-12-16T10:00:00Z' },
      ],
      bundles: [
        { productCode: 'K-1', item: 'Top', bundleNumber: null, receivedMeters: 100, rejectedMeters: 0, usedMeters: 90, remainingMeters: 10, receivedAt: '' },
        { productCode: 'K-1', item: 'Bottom', bundleNumber: null, receivedMeters: 100, rejectedMeters: 0, usedMeters: 0, remainingMeters: 100, receivedAt: '' },
      ],
    });
    expect(alerts.map((a) => a.tone)).toEqual(['bad', 'warn', 'fabric']);
    expect(alerts[0].title).toBe('3 pieces rejected in Stitching');
    expect(alerts[1].title).toBe('2 pieces not received by Stitching');
    expect(alerts[2].detail).toContain('10 m left');
  });

  it('shows raw material rejections in meters', () => {
    const [a] = buildAlerts({
      ...base,
      recentRejections: [
        { productCode: 'K-2', stage: 'Raw material', item: 'Dupatta', size: null, pieces: null, meters: 4.5, reason: 'Torn', worker: null, by: 'a', at: '' },
      ],
    });
    expect(a.title).toBe('4.5 m rejected in Raw material');
    expect(a.detail).toBe('K-2 · Dupatta · Torn');
  });
});

describe('roles', () => {
  it('sends admins to the dashboard and every manager to their own department', () => {
    expect(homeFor('ADMIN')).toBe('/');
    expect(homeFor('ACCOUNT_MANAGER')).toBe('/production-orders');
    expect(homeFor('CUTTING_MANAGER')).toBe('/production-orders');
    expect(homeFor(undefined)).toBe('/products');
  });

  it('opens only their own department for every manager', () => {
    expect(departmentsFor('CUTTING_MANAGER')).toEqual(['CUTTING']);
    expect(departmentsFor('STITCHING_MANAGER')).toEqual(['STITCHING']);
    expect(departmentsFor('JOB_WORK_MANAGER')).toEqual(['JOB_WORK']);
    expect(departmentsFor('FINISHING_MANAGER')).toEqual(['FINISHING']);
    const all = ['RAW_MATERIAL', 'CUTTING', 'STITCHING', 'JOB_WORK', 'FINISHING'];
    expect(departmentsFor('ADMIN')).toEqual(all);
    expect(departmentsFor('ACCOUNT_MANAGER')).toEqual(['RAW_MATERIAL']);
    expect([canSeeDashboard('ADMIN'), canSeeDashboard('ACCOUNT_MANAGER'), canSeeHistory('ACCOUNT_MANAGER')]).toEqual([true, false, false]);
    expect(departmentsFor(undefined)).toEqual([]);
  });

  it('lists departments without an active manager', () => {
    const user = (role: User['role'], isActive = true): User => ({
      userId: 1, fullName: 'x', email: 'x@y.z', phone: null, role, isActive, createdAt: '',
    });
    expect(uncoveredStages([user('ADMIN'), user('CUTTING_MANAGER'), user('STITCHING_MANAGER', false)])).toEqual([
      'STITCHING',
      'JOB_WORK',
      'FINISHING',
    ]);
  });
});

describe('isKnownRole', () => {
  it('accepts current roles and refuses the old Hand Job and Hand Work roles', async () => {
    const { isKnownRole } = await import('./constants');
    expect(isKnownRole('JOB_WORK_MANAGER')).toBe(true);
    expect(isKnownRole('HAND_JOB_MANAGER')).toBe(false);
    expect(isKnownRole('HAND_WORK_MANAGER')).toBe(false);
    expect(isKnownRole(undefined)).toBe(false);
  });
});
