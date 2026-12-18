import { describe, expect, it } from 'vitest';
import { validateQtyLines } from './cutting';
import {
  DEPARTMENTS,
  deptSummary,
  maxBy,
  rejectable,
  sortLines,
  validateAssign,
  validateRejectLines,
  validateWork,
  validateWorker,
} from './departments';
import type { Assignment, StageRow } from './types';

const row = (stage: StageRow['stage'], o: Partial<StageRow>, item: StageRow['item'] = 'Top', size: StageRow['size'] = 'M'): StageRow => ({
  stage,
  stageName: stage,
  item,
  size,
  received: 0,
  assigned: 0,
  processed: 0,
  rejected: 0,
  transferred: 0,
  inDepartment: 0,
  notYetDone: 0,
  doneNotSent: 0,
  packedReady: 0,
  ...o,
});
const assignment = (o: Partial<Assignment>): Assignment => ({
  assignmentId: 1,
  productCode: 'K-1',
  stage: 'STITCHING',
  item: 'Top',
  size: 'M',
  employeeId: 1,
  employeeName: 'Rekha',
  employeeCode: null,
  assignedQty: 0,
  completedQty: 0,
  rejectedQty: 0,
  openQty: 0,
  status: 'ASSIGNED',
  assignedAt: '2026-12-17T00:00:00Z',
  completedAt: null,
  ...o,
});

describe('deptSummary', () => {
  it('Stitching: sets arrive with no size, move into a size when given to a tailor', () => {
    // Cutting sent 100 Top sets. Stitching received 90 (no size), rejected 3 of them, gave 60 out as M
    // (40 done, 2 rejected on the assignment) and sent 30 M on.
    const s = deptSummary(
      DEPARTMENTS.STITCHING,
      [
        row('CUTTING', { processed: 100, transferred: 100 }, 'Top', null),
        row('STITCHING', { received: 90, rejected: 3, sizedOut: 60 }, 'Top', null),
        row('STITCHING', { received: 60, assigned: 60, processed: 40, rejected: 2, transferred: 30 }, 'Top', 'M'),
      ],
      [assignment({ assignedQty: 60, completedQty: 40, rejectedQty: 2, openQty: 18 })],
      ['M', 'L', 'XL', 'XXL'],
    );
    expect(s.lines.map((l) => l.key)).toEqual(['Top|', 'Top|M']);
    const pool = s.lines[0];
    expect(pool).toMatchObject({ pool: true, size: null, toReceive: 10, received: 90, sizedOut: 60, notAssigned: 27, withWorkers: 0, rejected: 3 });
    const m = s.lines[1];
    expect(m).toMatchObject({ pool: false, toReceive: 0, received: 60, notAssigned: 0, withWorkers: 18, done: 40, rejected: 2, sent: 30, ready: 10 });
    // Received is counted once, even though 60 moved into size M.
    expect(s.totals).toMatchObject({ toReceive: 10, received: 90, notAssigned: 27, withWorkers: 18, done: 40, rejected: 5, sent: 30, ready: 10 });
    expect(rejectable(DEPARTMENTS.STITCHING, pool)).toBe(27);
    expect(rejectable(DEPARTMENTS.STITCHING, m)).toBe(0);
  });

  it('Job Work: per size, in the size order', () => {
    const s = deptSummary(
      DEPARTMENTS.JOB_WORK,
      [
        row('STITCHING', { processed: 20, transferred: 20 }, 'Top', 'XL'),
        row('STITCHING', { processed: 30, transferred: 30 }, 'Top', 'M'),
        row('JOB_WORK', { received: 30, assigned: 10 }, 'Top', 'M'),
      ],
      [],
      ['M', 'L', 'XL', 'XXL'],
    );
    expect(s.lines.map((l) => [l.key, l.toReceive, l.notAssigned])).toEqual([
      ['Top|M', 0, 20],
      ['Top|XL', 20, 0],
    ]);
  });

  it('Finishing: waiting and packed, nothing to send on', () => {
    const s = deptSummary(DEPARTMENTS.FINISHING, [
      row('JOB_WORK', { processed: 50, transferred: 50 }),
      row('FINISHING', { received: 45, processed: 30, rejected: 1 }),
    ]);
    expect(s.totals).toMatchObject({ toReceive: 5, received: 45, waiting: 14, done: 30, rejected: 1, ready: 0 });
    expect(maxBy(s.lines, (l) => l.waiting)).toEqual({ 'Top|M': 14 });
  });
});

describe('sortLines', () => {
  it('puts no size first, then the size order, unknown sizes last', () => {
    const sorted = sortLines(
      [
        { item: 'Bottom', size: 'M' },
        { item: 'Top', size: '3XL' },
        { item: 'Top', size: 'L' },
        { item: 'Top', size: null },
      ],
      ['M', 'L', 'XL'],
    );
    expect(sorted.map((l) => `${l.item} ${l.size}`)).toEqual(['Top null', 'Top L', 'Top 3XL', 'Bottom M']);
  });
});

describe('amount forms', () => {
  it('receive: no more than was sent', () => {
    expect(validateQtyLines({ 'Top|M': '11' }, [{ item: 'Top', size: 'M', max: 10 }], 'Only {n} were sent and not received yet').errors).toEqual({
      lines: { 'Top|M': { key: 'Only {n} were sent and not received yet', vars: { n: 10 } } },
    });
  });
});

describe('validateRejectLines', () => {
  const lines = [
    { item: 'Top' as const, size: null, max: 4 },
    { item: 'Top' as const, size: 'L', max: 3 },
  ];
  it('needs a reason and stays within what can be rejected', () => {
    const r = validateRejectLines(
      [
        { id: 1, line: 'Top|', qty: '5', reason: '' },
        { id: 2, line: 'Top|L', qty: '3', reason: 'Stain' },
        { id: 3, line: 'Top|XL', qty: '1', reason: 'Stain' },
      ],
      lines,
    );
    expect(r.errors).toEqual({
      rejects: {
        1: { qty: { key: 'Only {n} can be rejected here', vars: { n: 4 } }, reason: { key: 'Give a reason for the rejected pieces' } },
        3: { line: { key: 'No pieces can be rejected on this line' } },
      },
    });
    const ok = validateRejectLines(
      [
        { id: 1, line: 'Top|', qty: '2', reason: 'Torn' },
        { id: 2, line: 'Top|L', qty: '3', reason: ' Stain ' },
      ],
      lines,
    );
    // no size is left out of the request
    expect(ok.entries).toEqual([
      { item: 'Top', qty: 2, reason: 'Torn' },
      { item: 'Top', size: 'L', qty: 3, reason: 'Stain' },
    ]);
    expect(validateRejectLines([], lines).errors).toEqual({ form: { key: 'Add at least one line of rejected pieces' } });
  });
});

describe('validateAssign', () => {
  const pool = [{ key: 'Top|', item: 'Top' as const, size: null, notAssigned: 10 }];
  const sized = [{ key: 'Top|M', item: 'Top' as const, size: 'M', notAssigned: 10 }];

  it('Stitching: the size is chosen here and a tailor is needed', () => {
    expect(validateAssign({ line: 'Top|', size: '', employeeId: '', qty: '5' }, pool, true, true, ['M', 'L']).errors).toEqual({
      size: { key: 'Choose the size' },
      employeeId: { key: 'Choose a tailor' },
    });
    expect(validateAssign({ line: 'Top|', size: 'L', employeeId: '7', qty: '5' }, pool, true, true, ['M', 'L']).body).toEqual({
      item: 'Top',
      size: 'L',
      employeeId: 7,
      qty: 5,
    });
    expect(validateAssign({ line: 'Top|', size: 'L', employeeId: '7', qty: '11' }, pool, true, true, ['M', 'L']).errors).toEqual({
      qty: { key: 'Only {n} waiting to be assigned', vars: { n: 10 } },
    });
  });

  it('Job Work: the line already has its size; the worker may be left empty', () => {
    expect(validateAssign({ line: 'Top|M', size: '', employeeId: '', qty: '5' }, sized, false).body).toEqual({ item: 'Top', size: 'M', qty: 5 });
    expect(validateAssign({ line: '', size: '', employeeId: '', qty: '5' }, sized, false).errors).toEqual({
      line: { key: 'Choose the item and size' },
    });
  });
});

describe('validateWork', () => {
  it('adds finished and rejected pieces, with a reason for rejected', () => {
    expect(validateWork({ completed: '8', rejected: '2', reason: 'Torn' }, 10).body).toEqual({
      completedQty: 8,
      rejectedQty: 2,
      reason: 'Torn',
    });
    expect(validateWork({ completed: '8', rejected: '3', reason: '' }, 10).errors).toEqual({
      reason: { key: 'Give a reason for the rejected pieces' },
      form: { key: 'Only {n} pieces are still open with this worker', vars: { n: 10 } },
    });
    expect(validateWork({ completed: '', rejected: '', reason: '' }, 10).errors).toEqual({
      form: { key: 'Enter finished or rejected pieces' },
    });
  });
});

describe('validateWorker', () => {
  it('needs a name', () => {
    expect(validateWorker(' A ', '')).toEqual({ name: { key: 'Enter the name (at least 2 letters)' } });
    expect(validateWorker('Rekha', 'T-1')).toEqual({});
  });
});
