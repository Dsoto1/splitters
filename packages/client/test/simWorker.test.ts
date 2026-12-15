import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { FromSimHost, ToSimHost } from '../src/game/matchHost.ts';

// The match worker's entry (simWorker.ts) as it runs: its message queue, with a stand-in core (a host that records
// every command it is handed, and can be told to throw in one). A command that throws must not take the next one
// with it (GPT audit WK02): every command after it is handled, once, in order.

/** What the stand-in host was handed, in order ('1' for input 1, 'ready', 'seat 1'…). */
let calls: string[] = [];
/** Throw (once) when handed this command. */
let throwOn: string | null = null;
let posted: FromSimHost[] = [];
/** A navmesh warm-up the test finishes itself (null: done at once). */
let warmHeld: Promise<void> | null = null;

const label = (m: Exclude<ToSimHost, { k: 'start' }>): string => (m.k === 'input' ? String(m.inputs[0]!.seq) : m.k === 'seat' ? `seat ${m.i}` : m.k);

/** The stand-in core (simWorkerCore.ts). */
function fakeCore() {
  class MatchHost {
    setHidden(): void {}
    start(): Promise<void> {
      return startHeld ? new Promise(() => undefined) : Promise.resolve();
    }
  }
  return {
    MatchHost,
    sinkTo: () => ({}),
    initPhysics: () => Promise.resolve(),
    loadMatch: () => Promise.resolve({ initNavigation: () => undefined }),
    warmNav: () => warmHeld ?? Promise.resolve(),
    dispatchToHost: (_h: unknown, m: Exclude<ToSimHost, { k: 'start' }>) => {
      const c = label(m);
      calls.push(c);
      if (c === throwOn) {
        throwOn = null;
        throw new Error(`receiver of ${c} threw`);
      }
    },
  };
}
vi.mock('../src/game/simWorkerCore.ts', () => fakeCore());

interface Scope {
  onmessage: ((e: { data: ToSimHost }) => void) | null;
  postMessage(m: FromSimHost): void;
  close(): void;
  reportError(err: unknown): void;
}
/** What the worker reported as its error (the page raises it as its own). */
let reported: string[] = [];
/** The stand-in match's start: resolved (welcomed) unless a test holds it. */
let startHeld = false;
let scope: Scope;

async function loadWorker(coreFails = false): Promise<(m: ToSimHost) => void> {
  vi.resetModules();
  if (coreFails)
    vi.doMock('../src/game/simWorkerCore.ts', () => {
      throw new Error('core 404');
    });
  scope = { onmessage: null, postMessage: (m) => void posted.push(m), close: () => undefined, reportError: (err) => void reported.push((err as Error).message) };
  (globalThis as Record<string, unknown>).self = scope;
  await import('../src/game/simWorker.ts');
  return (m) => scope.onmessage!({ data: m });
}

const input = (seq: number): ToSimHost => ({ k: 'input', inputs: [{ seq } as never] });
const start: ToSimHost = { k: 'start', map: {} as never, opts: {} as never, hidden: false };
/** Every queued message handled (the queue is promises: a few turns of the microtask queue). */
const settle = () => new Promise((r) => setTimeout(r, 10));

beforeEach(() => {
  calls = [];
  throwOn = null;
  posted = [];
  warmHeld = null;
  reported = [];
  startHeld = false;
  vi.spyOn(console, 'error').mockImplementation(() => undefined);
});
afterEach(() => {
  vi.restoreAllMocks();
  vi.doMock('../src/game/simWorkerCore.ts', () => fakeCore());
  delete (globalThis as Record<string, unknown>).self;
});

describe('match worker queue', () => {
  // GPT's three rows: the control, then a throw in input 1's receiver followed by Ready…, and by 2, 3, 4, Ready.
  const rows: { name: string; thrown: string | null; sent: ToSimHost[]; want: string[] }[] = [
    { name: 'control', thrown: null, sent: [input(1), { k: 'ready' }, input(2), input(3), input(4), { k: 'ready' }], want: ['1', 'ready', '2', '3', '4', 'ready'] },
    { name: '1 throws, Ready, 2, 3, 4, Ready', thrown: '1', sent: [input(1), { k: 'ready' }, input(2), input(3), input(4), { k: 'ready' }], want: ['1', 'ready', '2', '3', '4', 'ready'] },
    { name: '1 throws, 2, 3, 4, Ready', thrown: '1', sent: [input(1), input(2), input(3), input(4), { k: 'ready' }], want: ['1', '2', '3', '4', 'ready'] },
  ];
  for (const row of rows) {
    it(`hands every command on once, in order: ${row.name}`, async () => {
      const send = await loadWorker();
      throwOn = row.thrown;
      send(start);
      for (const m of row.sent) send(m);
      await settle();
      expect(calls).toEqual(row.want);
      // A command that threw is no failure of the match: nothing tells the page it failed.
      expect(posted.filter((m) => m.k === 'failed')).toEqual([]);
      // It is reported, once.
      expect(reported).toEqual(row.thrown ? [`receiver of ${row.thrown} threw`] : []);
    });
  }

  it('takes a seat change and Ready after a fault, and keeps going after a second one', async () => {
    const send = await loadWorker();
    send(start);
    throwOn = '1';
    send(input(1));
    send({ k: 'seat', i: 1, name: 'P2' });
    send({ k: 'ready' });
    await settle();
    throwOn = 'seat 1';
    send({ k: 'seat', i: 1, name: 'P2' });
    send({ k: 'ready' });
    send(input(2));
    await settle();
    expect(calls).toEqual(['1', 'seat 1', 'ready', 'seat 1', 'ready', '2']);
    expect(reported).toEqual(['receiver of 1 threw', 'receiver of seat 1 threw']);
  });

  it('only logs a fault before the welcome (a worker error then would start the match again on the page)', async () => {
    startHeld = true;
    const send = await loadWorker();
    send(start);
    throwOn = '1';
    send(input(1));
    send({ k: 'ready' });
    await settle();
    expect(calls).toEqual(['1', 'ready']);
    expect(reported).toEqual([]);
    expect(console.error).toHaveBeenCalledTimes(1);
  });

  it("still answers a start whose match code didn't load", async () => {
    const send = await loadWorker(true);
    send(input(1));
    send(start);
    send({ k: 'ready' });
    await settle();
    expect(calls).toEqual([]);
    expect(posted.filter((m) => m.k !== 'stage')).toEqual([{ k: 'failed', error: expect.stringMatching(/^the match code didn't load: /) }]);
  });
});

describe("the match worker's start stages (WK03 progress)", () => {
  const stages = () => posted.flatMap((m) => ((m as { k: string }).k === 'stage' ? [(m as unknown as { stage: string }).stage] : []));

  it('a start with no warm-up waiting says it is starting at once', async () => {
    const send = await loadWorker();
    send(start);
    await settle();
    expect(stages()).toEqual(['physics']);
  });

  it("a start behind a one-tap Play warm-up says so, then says when the warm-up is over", async () => {
    let finish!: () => void;
    warmHeld = new Promise((r) => (finish = r));
    const send = await loadWorker();
    send({ k: 'warm' });
    send({ k: 'warmnav', map: {} as never, rules: {} as never });
    await settle();
    // Nothing said while nobody waits for a match (the worker is a spare).
    expect(stages()).toEqual([]);
    send(start);
    await settle();
    expect(stages()).toEqual(['warmup']);
    finish();
    await settle();
    expect(stages()).toEqual(['warmup', 'warmed']);
  });

  it('a warm-up that ended before the start: just starting', async () => {
    const send = await loadWorker();
    send({ k: 'warmnav', map: {} as never, rules: {} as never });
    await settle();
    send(start);
    await settle();
    expect(stages()).toEqual(['physics']);
  });
});
