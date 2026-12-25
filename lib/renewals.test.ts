import { describe, expect, it } from 'vitest';
import { countStatus, readRejections, renewedFor, splitEntries } from './renewals';

const raw = {
  rejections: [
    { rejectionId: 1042, item: 'Top', size: 'M', part: null, reason: 'Stain', worker: 'Ramesh', companyName: null, at: '2026-12-24T10:00:00Z', pieces: [
      { pieceId: '501', pieceNo: 'R1042-1', status: 'RENEWED', renewedBy: 'a@b.c', renewedAt: '2026-12-24T11:00:00Z', note: 'washed' },
      { pieceId: 502, pieceNo: 'R1042-2', status: 'REJECTED' },
      { pieceId: 503, pieceNo: 'R1042-3', status: 'USED' },
    ] },
    { rejectionId: 1043, item: 'Dupatta', size: null, reason: 'Torn', worker: null, companyName: 'ABC', pieces: [{ pieceId: 504, status: 'USED' }] },
    { rejectionId: 1044, item: 'Top', size: 'M', part: 'Front', pieces: [{ pieceId: 505, status: 'RENEWED' }] },
  ],
};

describe('rejected pieces', () => {
  const list = readRejections(raw)!;
  it('reads every piece with its own number and state', () => {
    expect(list[0].pieces.map((p) => [p.pieceId, p.pieceNo, p.status])).toEqual([[501, 'R1042-1', 'RENEWED'], [502, 'R1042-2', 'REJECTED'], [503, 'R1042-3', 'USED']]);
    expect([list[0].by, list[1].by, list[1].pieces[0].pieceNo]).toEqual(['Ramesh', 'ABC', '#504']);
    expect(countStatus(list, 'REJECTED')).toBe(1);
  });
  it('refuses another shape or a state it does not know', () => {
    expect(readRejections({})).toBeNull();
    expect(readRejections({ rejections: [{ rejectionId: 1 }] })).toBeNull();
    expect(readRejections({ rejections: [{ rejectionId: 1, pieces: [{ pieceId: 1, status: 'LOST' }] }] })).toBeNull();
  });
  it('puts fully used rejections apart', () => {
    const { open, used } = splitEntries(list);
    expect([open.map((e) => e.rejectionId), used.map((e) => e.rejectionId)]).toEqual([['1042', '1044'], ['1043']]);
  });
  it('gives out renewed pieces of that item and size, never cut parts', () => {
    expect(renewedFor(list, 'Top', 'M').map((p) => p.pieceNo)).toEqual(['R1042-1']);
    expect(renewedFor(list, 'Top', 'L')).toEqual([]);
  });
});
