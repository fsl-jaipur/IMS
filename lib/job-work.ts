import { lineKey, msg, WHOLE, type Msg, type SendFormErrors, type SendFormValues } from './cutting';
import type { DeptLine } from './departments';
import type { Assignment, Item, JobWorkType, Size } from './types';

/**
 * Pieces that can be given out in Job Work: new ones, and pieces that came back finished and go for more work
 * (Embroidery at one company, then Handwork at another). A piece is only ever at one place.
 */
export interface GiveSource {
  key: string;
  item: Item;
  size: Size | null;
  /** Most that can be given from here. */
  notAssigned: number;
  /** More work only: the finished assignment the pieces come from. */
  fromAssignmentId?: number;
  /** More work only: what was done already, first one first. */
  done?: { type: string | null; by: string | null }[];
  /** More work only: finished pieces of this item and size still in Job Work, all assignments together. */
  finishedHere?: number;
}

export const sourceKey = (assignmentId: number): string => `from-${assignmentId}`;

const byName = (a: Assignment): string | null => (a.workType === 'OUTSOURCE' ? a.companyName : a.employeeName) ?? null;

/** Everything done on the pieces of an assignment, first work first, itself last. */
export const workDone = (assignments: Assignment[], id: number): { type: string | null; by: string | null }[] => {
  const chain: { type: string | null; by: string | null }[] = [];
  const seen = new Set<number>();
  for (let a = assignments.find((x) => x.assignmentId === id); a && !seen.has(a.assignmentId); ) {
    seen.add(a.assignmentId);
    chain.unshift({ type: a.jobWorkTypeName ?? null, by: byName(a) });
    const from = a.fromAssignmentId;
    a = from == null ? undefined : assignments.find((x) => x.assignmentId === from);
  }
  return chain;
};

/** New pieces first, then finished ones that can go for more work. `moreWork` is false on a backend without it. */
export const giveSources = (lines: DeptLine[], assignments: Assignment[], moreWork: boolean): GiveSource[] => [
  ...lines.filter((l) => l.notAssigned > 0).map(({ key, item, size, notAssigned }) => ({ key, item, size, notAssigned })),
  ...(moreWork ? assignments : []).flatMap((a): GiveSource[] => {
    const finishedHere = lines.find((l) => l.key === lineKey(a.item, a.size))?.ready ?? 0;
    const max = Math.min(Number(a.availableToReassign) || 0, finishedHere);
    if (max <= 0) return [];
    return [{ key: sourceKey(a.assignmentId), item: a.item, size: a.size, notAssigned: max, fromAssignmentId: a.assignmentId, done: workDone(assignments, a.assignmentId), finishedHere }];
  }),
];

/** Checks the pieces typed per source: never more than are there. */
export const validateGive = (
  v: SendFormValues,
  sources: GiveSource[],
): { errors: SendFormErrors; entries?: undefined } | { errors?: undefined; entries: { source: GiveSource; qty: number }[] } => {
  const lines: Record<string, Msg> = {};
  const entries: { source: GiveSource; qty: number }[] = [];
  for (const source of sources) {
    const raw = (v[source.key] ?? '').trim();
    if (!raw) continue;
    if (!WHOLE.test(raw)) lines[source.key] = msg('Use whole pieces (0 or more)');
    else if (Number(raw) > source.notAssigned) lines[source.key] = msg('Only {n} waiting to be assigned', { n: source.notAssigned });
    else if (Number(raw) > 0) entries.push({ source, qty: Number(raw) });
  }
  // Some finished pieces may already have gone to Finishing: together they cannot be more than are still here.
  const used = new Map<string, number>();
  for (const { source, qty } of entries) {
    if (source.finishedHere === undefined) continue;
    const key = lineKey(source.item, source.size);
    const total = (used.get(key) ?? 0) + qty;
    used.set(key, total);
    if (total > source.finishedHere) lines[source.key] = msg('Only {n} finished pieces are still here', { n: source.finishedHere });
  }
  if (Object.keys(lines).length) return { errors: { lines } };
  if (entries.length === 0) return { errors: { form: msg('Enter the pieces to send') } };
  return { entries };
};

const same = (a: string, b: string) => a.trim().replace(/\s+/g, ' ').toLowerCase() === b.trim().replace(/\s+/g, ' ').toLowerCase();

/** A new kind of job work: its name, or the existing one with the same name. */
export const checkNewType = (name: string, types: JobWorkType[]): { error?: Msg; existing?: JobWorkType } => {
  const clean = name.trim();
  if (clean.length < 2) return { error: msg('Enter the type of work') };
  if (clean.length > 50) return { error: msg('Keep the type of work under 50 characters') };
  return { existing: types.find((x) => same(x.name, clean)) };
};

/** True when the chosen work was already done on these pieces. */
export const alreadyDone = (source: GiveSource, typeName: string): boolean => (source.done ?? []).some((d) => d.type !== null && same(d.type, typeName));
