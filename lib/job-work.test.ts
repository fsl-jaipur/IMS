import { describe, expect, it } from 'vitest';
import { DEPARTMENTS, deptSummary } from './departments';
import { alreadyDone, checkNewType, giveSources, validateGive, workDone } from './job-work';
import type { Assignment, DeptRow } from './types';

const asg = (o: Partial<Assignment>): Assignment => ({
  assignmentId: 1, productCode: 'K-1', stage: 'JOB_WORK', item: 'Top', size: 'M', employeeId: null, employeeName: null, employeeCode: null,
  assignedQty: 9, completedQty: 9, rejectedQty: 0, openQty: 0, status: 'COMPLETED', assignedAt: '', completedAt: null, workType: 'OUTSOURCE', ...o,
});
const row = (o: Partial<DeptRow>): DeptRow => ({
  item: 'Top', size: 'M', received: 0, assigned: 0, processed: 0, rejected: 0, transferred: 0, inDepartment: 0, notYetDone: 0, doneNotSent: 0, packedReady: 0, ...o,
});
const lines = (rows: DeptRow[], assignments: Assignment[]) => deptSummary(DEPARTMENTS.JOB_WORK, { summary: rows, incoming: [], assignments }, ['M', 'L']).lines;

const embroidery = asg({ assignmentId: 1, companyName: 'Label chunariya', jobWorkTypeName: 'Embroidery', availableToReassign: 9 });

describe('giveSources', () => {
  const here = lines([row({ received: 12, processed: 9, notYetDone: 3 })], [embroidery]);
  it('offers new pieces, and finished ones for more work', () => {
    expect(giveSources(here, [embroidery], true)).toEqual([
      { key: 'Top|M', item: 'Top', size: 'M', notAssigned: 3 },
      { key: 'from-1', item: 'Top', size: 'M', notAssigned: 9, fromAssignmentId: 1, done: [{ type: 'Embroidery', by: 'Label chunariya' }], finishedHere: 9 },
    ]);
    // A backend without more work: new pieces only.
    expect(giveSources(here, [embroidery], false)).toHaveLength(1);
  });
  it('never offers pieces that already went to Finishing', () => {
    const sent = lines([row({ received: 9, processed: 9, transferred: 5 })], [embroidery]);
    expect(giveSources(sent, [embroidery], true).map((x) => x.notAssigned)).toEqual([4]);
    const all = lines([row({ received: 9, processed: 9, transferred: 9 })], [embroidery]);
    expect(giveSources(all, [embroidery], true)).toEqual([]);
  });
});

describe('workDone', () => {
  it('lists every work of a piece, first one first', () => {
    const hand = asg({ assignmentId: 2, workType: 'IN_HOUSE', employeeName: 'Ramesh', jobWorkTypeName: 'Handwork', fromAssignmentId: 1 });
    expect(workDone([hand, embroidery], 2)).toEqual([{ type: 'Embroidery', by: 'Label chunariya' }, { type: 'Handwork', by: 'Ramesh' }]);
    // Broken data must not hang the screen.
    expect(workDone([asg({ assignmentId: 3, fromAssignmentId: 3 })], 3)).toHaveLength(1);
  });
});

describe('validateGive', () => {
  const second = asg({ assignmentId: 2, companyName: 'ABC', jobWorkTypeName: 'Handwork', completedQty: 5, availableToReassign: 5 });
  // 14 finished, 6 of them already sent on: 8 are still here.
  const sources = giveSources(lines([row({ received: 16, processed: 14, transferred: 6, notYetDone: 2 })], [embroidery, second]), [embroidery, second], true);
  it('takes several sources at once', () => {
    const r = validateGive({ 'Top|M': '2', 'from-1': '4' }, sources);
    expect(r.entries?.map((e) => [e.source.key, e.qty])).toEqual([['Top|M', 2], ['from-1', 4]]);
  });
  it('stays within each source and within what is still here', () => {
    expect(validateGive({ 'Top|M': '3' }, sources).errors?.lines?.['Top|M']).toEqual({ key: 'Only {n} waiting to be assigned', vars: { n: 2 } });
    expect(validateGive({ 'from-1': '6', 'from-2': '3' }, sources).errors?.lines).toEqual({ 'from-2': { key: 'Only {n} finished pieces are still here', vars: { n: 8 } } });
    expect(validateGive({ 'from-1': '1.5' }, sources).errors?.lines?.['from-1']).toEqual({ key: 'Use whole pieces (0 or more)' });
    expect(validateGive({}, sources).errors).toEqual({ form: { key: 'Enter the pieces to send' } });
  });
  it('knows when a work was already done', () => {
    expect(alreadyDone(sources[1], ' embroidery ')).toBe(true);
    expect(alreadyDone(sources[1], 'Handwork')).toBe(false);
    expect(alreadyDone(sources[0], 'Embroidery')).toBe(false);
  });
});

describe('checkNewType', () => {
  const types = [{ typeId: 1, name: 'Manual Embroidery' }];
  it('uses an existing type instead of adding it twice', () => {
    expect(checkNewType('manual  embroidery', types).existing?.typeId).toBe(1);
    expect(checkNewType('Zari', types)).toEqual({ existing: undefined });
    expect(checkNewType(' ', types).error?.key).toBe('Enter the type of work');
    expect(checkNewType('x'.repeat(51), types).error?.key).toBe('Keep the type of work under 50 characters');
  });
});
