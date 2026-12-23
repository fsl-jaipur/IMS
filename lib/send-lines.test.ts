import { describe, expect, it } from 'vitest';
import { lineSender } from './send-lines';

const fail = (status: number) => Object.assign(new Error('x'), { status });
const lines = [{ id: 'a', body: 1 }, { id: 'b', body: 2 }, { id: 'c', body: 3 }];
/** Answers in order: null = saved, a number = that error. */
const setup = (answers: (number | null)[]) => {
  const calls: [number, string][] = [];
  let k = 0;
  const sender = lineSender<number>(async (body, key) => {
    calls.push([body, key]);
    const a = answers.shift() ?? null;
    if (a !== null) throw fail(a);
  }, () => `key${++k}`);
  return { sender, calls };
};

describe('lineSender', () => {
  it('sends every line, each with its own key', async () => {
    const { sender, calls } = setup([]);
    expect(await sender.run(lines)).toEqual({ sent: ['a', 'b', 'c'], error: null });
    expect(calls).toEqual([[1, 'key1'], [2, 'key2'], [3, 'key3']]);
  });
  it('stops at a refused line and says what went', async () => {
    const { sender, calls } = setup([null, 400]);
    const r = await sender.run(lines);
    expect(r.sent).toEqual(['a']);
    expect(r.error).toMatchObject({ status: 400 });
    expect(calls).toHaveLength(2);
  });
  it('tries a lost line again with the same key, and takes 409 as saved', async () => {
    const { sender, calls } = setup([null, 0, 409, null]);
    expect((await sender.run(lines)).sent).toEqual(['a']);
    expect(await sender.run(lines.slice(1))).toEqual({ sent: ['b', 'c'], error: null });
    expect(calls.map((c) => c[1])).toEqual(['key1', 'key2', 'key2', 'key3']);
  });
  it('does not take a first 409 as saved', async () => {
    const { sender } = setup([409]);
    expect((await sender.run(lines)).error).toMatchObject({ status: 409 });
  });
  it('uses a new key once a line was changed', async () => {
    const { sender, calls } = setup([0]);
    await sender.run(lines.slice(0, 1));
    sender.changed('a');
    await sender.run([{ id: 'a', body: 9 }]);
    expect(calls).toEqual([[1, 'key1'], [9, 'key2']]);
  });
});
