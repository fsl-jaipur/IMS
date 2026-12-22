import { FABRICS } from '@/lib/constants';
import type { T } from '@/lib/i18n';
import type { Msg } from '@/lib/cutting';

/** Translates a rule message; item and fabric names inside it are translated too. */
export const tm = (t: T, m: Msg | undefined): string | undefined => {
  if (!m) return undefined;
  const vars = m.vars
    ? Object.fromEntries(
        Object.entries(m.vars).map(([k, v]) => [k, typeof v === 'string' && (FABRICS as string[]).includes(v) ? t(v) : v]),
      )
    : undefined;
  return t(m.key, vars);
};

/** One key per save: a retried request (double click, lost response) is counted once. */
export const newRequestKey = () =>
  typeof crypto !== 'undefined' && 'randomUUID' in crypto
    ? crypto.randomUUID()
    : `rq-${Date.now()}-${Math.random().toString(36).slice(2)}`;
