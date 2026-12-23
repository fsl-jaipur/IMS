import { describe, expect, it } from 'vitest';
import { validateQtyLines } from './cutting';
import {
  DEPARTMENTS,
  deptSummary,
  fullSetsIn,
  kaliSets,
  maxBy,
  rejectable,
  sortLines,
  validateAssign,
  validateRejectLines,
  validateWork,
  validateWorker,
} from './departments';
import type { Assignment, DeptRow, Incoming } from './types';

const row = (o: Partial<DeptRow>, item: DeptRow['item'] = 'Top', size: DeptRow['size'] = 'M'): DeptRow => ({
  item, size, received: 0, assigned: 0, processed: 0, rejected: 0, transferred: 0, inDepartment: 0, notYetDone: 0, doneNotSent: 0, packedReady: 0, ...o,
});
const sent = (item: Incoming['item'], size: Incoming['size'], total: number, received: number): Incoming => ({ item, size, sent: total, received, notYetReceived: total - received });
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
  it('Stitching: pieces keep their size; a Dupatta has none', () => {
    // Cutting sent 100 Tops in M. Stitching received 90, rejected 3 of them, gave 60 out
    // (40 done, 2 rejected on the assignment) and sent 30 on.
    const s = deptSummary(
      DEPARTMENTS.STITCHING,
      {
        summary: [row({ received: 90, rejected: 5, assigned: 60, processed: 40, transferred: 30, notYetDone: 45 })],
        incoming: [sent('Dupatta', null, 15, 0), sent('Top', 'M', 100, 90)],
        assignments: [assignment({ assignedQty: 60, completedQty: 40, rejectedQty: 2, openQty: 18 })],
      },
      ['M', 'L'],
    );
    expect(s.lines.map((l) => l.key)).toEqual(['Top|M', 'Dupatta|']);
    const [m, dupatta] = s.lines;
    expect(m).toMatchObject({ toReceive: 10, received: 90, notAssigned: 27, withWorkers: 18, done: 40, rejected: 5, sent: 30, ready: 10 });
    expect(dupatta).toMatchObject({ size: null, toReceive: 15, received: 0 });
    expect(s.totals).toMatchObject({ toReceive: 25, notAssigned: 27, withWorkers: 18, done: 40, rejected: 5, sent: 30, ready: 10 });
    expect(rejectable(DEPARTMENTS.STITCHING, m)).toBe(27);
  });

  it('old entries: pieces that arrived without a size and were given out in one are not counted twice', () => {
    const s = deptSummary(DEPARTMENTS.STITCHING, {
      summary: [row({ received: 9, sizedOut: 7, notYetDone: 2 }, 'Bottom', null), row({ received: 7, assigned: 7, notYetDone: 7 }, 'Bottom', 'M')],
      incoming: [],
      assignments: [assignment({ item: 'Bottom', size: 'M', assignedQty: 7, openQty: 7 })],
    });
    expect(s.lines.map((l) => [l.key, l.notAssigned, l.withWorkers])).toEqual([['Bottom|', 2, 0], ['Bottom|M', 0, 7]]);
  });

  it('Job Work: per size, in the size order', () => {
    const s = deptSummary(
      DEPARTMENTS.JOB_WORK,
      { summary: [row({ received: 30, assigned: 10, processed: 10, notYetDone: 20 })], incoming: [sent('Top', 'XL', 20, 0)], assignments: [] },
      ['M', 'L', 'XL'],
    );
    expect(s.lines.map((l) => [l.key, l.toReceive, l.notAssigned])).toEqual([['Top|M', 0, 20], ['Top|XL', 20, 0]]);
  });

  it('Finishing: waiting and finished, nothing to send on', () => {
    const s = deptSummary(DEPARTMENTS.FINISHING, {
      summary: [row({ received: 45, processed: 30, rejected: 1, notYetDone: 14 })],
      incoming: [sent('Top', 'M', 50, 45)],
      assignments: [],
    });
    expect(s.totals).toMatchObject({ toReceive: 5, received: 45, waiting: 14, done: 30, rejected: 1, ready: 0 });
    expect(maxBy(s.lines, (l) => l.waiting)).toEqual({ 'Top|M': 14 });
  });
});

describe('fullSetsIn', () => {
  const lines = (dupattas: number) =>
    deptSummary(DEPARTMENTS.STITCHING, {
      summary: [],
      incoming: [sent('Top', 'M', 9, 0), sent('Top', 'L', 7, 0), sent('Bottom', 'M', 9, 0), sent('Bottom', 'L', 7, 0), sent('Dupatta', null, dupattas, 0)],
      assignments: [],
    }).lines;
  it('counts sets the way Cutting does: 48 pieces are 16 sets', () => {
    expect(lines(16).reduce((t, l) => t + l.toReceive, 0)).toBe(48);
    expect(fullSetsIn(lines(16), ['Top', 'Bottom', 'Dupatta'], (l) => l.toReceive)).toBe(16);
    expect(fullSetsIn(lines(5), ['Top', 'Bottom', 'Dupatta'], (l) => l.toReceive)).toBe(5);
    expect(fullSetsIn(lines(5), ['Top', 'Bottom'], (l) => l.toReceive)).toBe(16);
  });
  it('is 0 when an item of the product is missing, and matches sizes', () => {
    const uneven = deptSummary(DEPARTMENTS.STITCHING, { summary: [], incoming: [sent('Top', 'M', 5, 0), sent('Bottom', 'L', 5, 0)], assignments: [] }).lines;
    expect(fullSetsIn(uneven, ['Top', 'Bottom'], (l) => l.toReceive)).toBe(0);
    expect(fullSetsIn([], ['Top', 'Bottom', 'Dupatta'], (l) => l.toReceive)).toBe(0);
    expect(fullSetsIn(uneven, ['Top', 'Bottom', 'Dupatta'], (l) => l.toReceive)).toBe(0);
  });
});

describe('kaliSets', () => {
  it('counts one Kali set per Top', () => {
    const rows = [row({ received: 9, processed: 4, inDepartment: 7, transferred: 2 }), row({ received: 5, inDepartment: 5 }, 'Top', 'L'), row({ received: 50 }, 'Bottom')];
    expect(kaliSets(rows)).toEqual({ received: 14, here: 12, done: 4, sent: 2 });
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
  const lines = [
    { key: 'Top|M', item: 'Top' as const, size: 'M', notAssigned: 10 },
    { key: 'Dupatta|', item: 'Dupatta' as const, size: null, notAssigned: 4 },
  ];

  it('Stitching: the pieces keep their size and a tailor is needed', () => {
    expect(validateAssign({ line: 'Top|M', employeeId: '', qty: '5' }, lines, true).errors).toEqual({ employeeId: { key: 'Choose a tailor' } });
    expect(validateAssign({ line: 'Top|M', employeeId: '7', qty: '5' }, lines, true).body).toEqual({ item: 'Top', size: 'M', employeeId: 7, qty: 5 });
    expect(validateAssign({ line: 'Top|M', employeeId: '7', qty: '11' }, lines, true).errors).toEqual({
      qty: { key: 'Only {n} waiting to be assigned', vars: { n: 10 } },
    });
  });

  it('sends a Dupatta without a size', () => {
    expect(validateAssign({ line: 'Dupatta|', employeeId: '7', qty: '4' }, lines, true).body).toEqual({ item: 'Dupatta', employeeId: 7, qty: 4 });
  });

  it('Job Work: the worker may be left empty', () => {
    expect(validateAssign({ line: 'Top|M', employeeId: '', qty: '5' }, lines, false).body).toEqual({ item: 'Top', size: 'M', qty: 5 });
    expect(validateAssign({ line: '', employeeId: '', qty: '5' }, lines, false).errors).toEqual({ line: { key: 'Choose the item and size' } });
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
