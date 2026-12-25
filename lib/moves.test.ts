import { describe, expect, it } from 'vitest';
import { DEPARTMENTS, deptSummary } from './departments';
import { movable, readSendTo, sendersOf, stageCodeOf } from './moves';
import type { DeptRow, Incoming } from './types';

const row = (over: Partial<DeptRow>): DeptRow => ({ item: 'Top', size: 'M', received: 0, assigned: 0, processed: 0, rejected: 0, transferred: 0, inDepartment: 0, notYetDone: 0, doneNotSent: 0, packedReady: 0, ...over });
const inc = (over: Partial<Incoming>): Incoming => ({ item: 'Top', size: 'M', sent: 0, received: 0, notYetReceived: 0, ...over });

describe('send to any department', () => {
  it('reads the departments in any spelling, never its own, and knows an older backend', () => {
    expect(['JOB_WORK', 'Job Work', 'job-work', 'x', null].map(stageCodeOf)).toEqual(['JOB_WORK', 'JOB_WORK', 'JOB_WORK', null, null]);
    expect(readSendTo(['FINISHING', 'STITCHING', 'CUTTING', 'PACKING'], 'STITCHING')).toEqual(['CUTTING', 'FINISHING']);
    expect(readSendTo(undefined, 'STITCHING')).toBeNull();
  });
  it('keeps what is on the way apart per sender, and adds it up for the department', () => {
    const incoming = [inc({ fromStage: 'JOB_WORK', notYetReceived: 2 }), inc({ fromStage: 'CUTTING', notYetReceived: 9 }), inc({ fromStage: 'CUTTING', notYetReceived: 1 }), inc({ size: 'L', fromStage: 'CUTTING' })];
    expect(sendersOf(incoming).map((s) => [s.from, s.pieces, s.lines.length])).toEqual([['CUTTING', 10, 1], ['JOB_WORK', 2, 1]]);
    expect(deptSummary(DEPARTMENTS.STITCHING, { summary: [], incoming, assignments: [] }).totals.toReceive).toBe(12);
  });
  it('counts pieces sent on without work: the example of the backend prompt', () => {
    // Job Work received 10 and sent 2 back untouched.
    const job = deptSummary(DEPARTMENTS.JOB_WORK, { summary: [row({ received: 10, transferred: 2, sentWithoutWork: 2, notYetDone: 8 })], incoming: [], assignments: [] });
    expect([job.totals.ready, job.totals.notAssigned]).toEqual([0, 8]);
    // Stitching got them back after sending all 10.
    const st = deptSummary(DEPARTMENTS.STITCHING, { summary: [row({ received: 12, processed: 10, transferred: 10, notYetDone: 2 })], incoming: [], assignments: [] });
    expect([st.totals.ready, st.totals.notAssigned]).toEqual([0, 2]);
  });
  it('offers finished pieces or untouched ones; Finishing only what is not finished', () => {
    const st = deptSummary(DEPARTMENTS.STITCHING, { summary: [row({ received: 10, processed: 6, notYetDone: 4 })], incoming: [], assignments: [] });
    expect(movable(DEPARTMENTS.STITCHING, st.lines, true)).toEqual([{ item: 'Top', size: 'M', max: 6 }]);
    expect(movable(DEPARTMENTS.STITCHING, st.lines, false)).toEqual([{ item: 'Top', size: 'M', max: 4 }]);
    const fin = deptSummary(DEPARTMENTS.FINISHING, { summary: [row({ received: 10, processed: 7, notYetDone: 3 })], incoming: [], assignments: [] });
    expect(movable(DEPARTMENTS.FINISHING, fin.lines, true)).toEqual([]);
    expect(movable(DEPARTMENTS.FINISHING, fin.lines, false)).toEqual([{ item: 'Top', size: 'M', max: 3 }]);
  });
});
