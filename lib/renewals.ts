import type { Item, Part, Size } from './types';

/**
 * Rejected pieces, one by one (GET /:department/:productCode/rejections). A rejected piece can be renewed: it is good
 * again and work goes on in the same department, from giving it out to sending it on.
 */
export type PieceStatus = 'REJECTED' | 'RENEWED' | 'USED';
export interface RejectedPiece {
  pieceId: number;
  /** What is written on the screen: "R1042-1". */
  pieceNo: string;
  status: PieceStatus;
  renewedBy: string | null;
  renewedAt: string | null;
  note: string | null;
}
export interface RejectionEntry {
  rejectionId: string;
  item: Item | null;
  size: Size | null;
  /** Cutting only. A Kali "piece" is one set. */
  part: Part | null;
  reason: string | null;
  /** Tailor, worker or company. */
  by: string | null;
  at: string | null;
  pieces: RejectedPiece[];
}

const text = (v: unknown): string | null => (typeof v === 'string' && v.trim() ? v : null);
const STATUSES: PieceStatus[] = ['REJECTED', 'RENEWED', 'USED'];

/** null when the answer has another shape: better a message than a list that hides rejected pieces. */
export const readRejections = (raw: unknown): RejectionEntry[] | null => {
  const rows = (raw as { rejections?: unknown } | null)?.rejections;
  if (!Array.isArray(rows)) return null;
  const out: RejectionEntry[] = [];
  for (const r of rows as Record<string, unknown>[]) {
    if (!r || !Array.isArray(r.pieces)) return null;
    const pieces: RejectedPiece[] = [];
    for (const p of r.pieces as Record<string, unknown>[]) {
      const pieceId = Number(p?.pieceId);
      if (!Number.isFinite(pieceId) || !STATUSES.includes(p.status as PieceStatus)) return null;
      pieces.push({
        pieceId,
        pieceNo: text(p.pieceNo) ?? `#${pieceId}`,
        status: p.status as PieceStatus,
        renewedBy: text(p.renewedBy),
        renewedAt: text(p.renewedAt),
        note: text(p.note),
      });
    }
    out.push({
      rejectionId: String(r.rejectionId),
      item: (text(r.item) as Item | null) ?? null,
      size: text(r.size),
      part: (text(r.part) as Part | null) ?? null,
      reason: text(r.reason),
      by: text(r.companyName) ?? text(r.worker),
      at: text(r.at),
      pieces,
    });
  }
  return out;
};

export const countStatus = (entries: RejectionEntry[], status: PieceStatus): number =>
  entries.reduce((n, e) => n + e.pieces.filter((p) => p.status === status).length, 0);

/** Entries that still need a look first (rejected, or renewed and waiting); the ones fully used are apart. */
export const splitEntries = (entries: RejectionEntry[]): { open: RejectionEntry[]; used: RejectionEntry[] } => ({
  open: entries.filter((e) => e.pieces.some((p) => p.status !== 'USED')),
  used: entries.filter((e) => e.pieces.length > 0 && e.pieces.every((p) => p.status === 'USED')),
});

/** Renewed pieces of an item and size that wait to be given out. */
export const renewedFor = (entries: RejectionEntry[], item: Item, size: Size | null): RejectedPiece[] =>
  entries.filter((e) => e.item === item && (e.size ?? null) === size && !e.part).flatMap((e) => e.pieces.filter((p) => p.status === 'RENEWED'));
