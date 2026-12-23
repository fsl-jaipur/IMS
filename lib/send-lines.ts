/**
 * Sends several lines one after another when the backend takes one per request. Stops at the first problem, so the
 * screen can say what went and what did not. Every line keeps its own request key until it is sent: trying again
 * can never save a line twice.
 */
export interface LineSender<T> {
  /** Sends the lines not sent yet. Resolves with the lines sent in this run, and the problem that stopped it. */
  run: (lines: { id: string; body: T }[]) => Promise<{ sent: string[]; error: unknown }>;
  /** A line was changed: it is a new request. */
  changed: (id: string) => void;
}

const statusOf = (e: unknown): number | undefined => (typeof e === 'object' && e !== null && 'status' in e ? Number((e as { status: unknown }).status) : undefined);

export const lineSender = <T>(send: (body: T, requestKey: string) => Promise<unknown>, newKey: () => string): LineSender<T> => {
  const keys = new Map<string, string>();
  /** No answer came back, so the backend may have saved it. */
  const unsure = new Set<string>();
  return {
    changed: (id) => {
      keys.delete(id);
      unsure.delete(id);
    },
    run: async (lines) => {
      const sent: string[] = [];
      for (const { id, body } of lines) {
        const key = keys.get(id) ?? newKey();
        keys.set(id, key);
        try {
          await send(body, key);
        } catch (error) {
          const status = statusOf(error);
          // Same key again after a lost answer: 409 means the first try was saved.
          if (!(status === 409 && unsure.has(id))) {
            if (status === undefined || status === 0 || status >= 500) unsure.add(id);
            return { sent, error };
          }
        }
        keys.delete(id);
        unsure.delete(id);
        sent.push(id);
      }
      return { sent, error: null };
    },
  };
};
