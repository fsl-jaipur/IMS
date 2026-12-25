import { STAGES } from './constants';
import type { DeptConfig, DeptLine } from './departments';
import type { Incoming, Item, Size, StageCode } from './types';

/**
 * Pieces can go from any department to any other one. The backend says where they may go (`canSendTo`); an older
 * backend leaves it out, and then pieces only go to the next department, as before. What is finished in Finishing
 * never leaves it.
 */

/** 'JOB_WORK', 'Job Work' or 'job-work' → JOB_WORK. */
export const stageCodeOf = (v: unknown): StageCode | null => {
  if (typeof v !== 'string') return null;
  const clean = v.trim().toUpperCase().replace(/[\s-]+/g, '_');
  return STAGES.find((s) => s.code === clean)?.code ?? null;
};

/** Where this department may send pieces, in the order of the departments. null = a backend without the choice. */
export const readSendTo = (raw: unknown, own: StageCode): StageCode[] | null => {
  if (!Array.isArray(raw)) return null;
  const codes = raw.map(stageCodeOf);
  return STAGES.map((s) => s.code).filter((c) => c !== own && codes.includes(c));
};

export interface MoveLine {
  item: Item;
  size: Size | null;
  max: number;
}
export interface Sender {
  /** null = the backend does not say (older one): it is the department before. */
  from: StageCode | null;
  lines: MoveLine[];
  pieces: number;
}

/** What is on its way here, per sending department. */
export const sendersOf = (incoming: Incoming[]): Sender[] => {
  const by = new Map<StageCode | null, Map<string, MoveLine>>();
  for (const r of incoming) {
    const max = Math.max(0, Number(r.notYetReceived) || 0);
    if (max === 0) continue;
    const from = stageCodeOf(r.fromStage);
    const lines = by.get(from) ?? new Map<string, MoveLine>();
    const key = `${r.item}|${r.size ?? ''}`;
    lines.set(key, { item: r.item, size: r.size ?? null, max: (lines.get(key)?.max ?? 0) + max });
    by.set(from, lines);
  }
  const pos = (c: StageCode | null) => (c === null ? -1 : STAGES.findIndex((s) => s.code === c));
  return [...by.entries()]
    .sort(([a], [b]) => pos(a) - pos(b))
    .map(([from, lines]) => ({ from, lines: [...lines.values()], pieces: [...lines.values()].reduce((n, l) => n + l.max, 0) }));
};

/** Pieces finished here, or pieces that arrived and nobody works on yet. */
export const movable = (config: DeptConfig, lines: DeptLine[], workDone: boolean): MoveLine[] =>
  lines
    .map((l) => ({ item: l.item, size: l.size, max: workDone ? l.ready : config.usesWorkers ? l.notAssigned : l.waiting }))
    .filter((l) => l.max > 0);
