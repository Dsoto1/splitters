import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { DEFAULT_RULES, type ServerMessage } from '@tiletrigger/shared';
import { makeMap } from '../../shared/test/helpers.ts';
import { LocalTransport, TickWatch } from '../src/game/localTransport.ts';
import { MatchHost, dispatchToHost, sinkTo, type FromSimHost, type ToSimHost } from '../src/game/matchHost.ts';

// A match that stops after its welcome (GPT audit WK01): a loop that throws, or a worker that goes quiet, ends the
// match once through the transport's way out (the session's onClose, back to the menu with the reason), and never
// starts it again. An error elsewhere while the ticks go on (GPT's healthy control) ends nothing.

beforeAll(() => {
  const g = globalThis as Record<string, unknown>;
  g.window ??= globalThis;
  g.document ??= { hidden: false };
});

const yard = () => {
  const tiles = [];
  for (let x = 0; x < 8; x++) for (let y = 0; y < 2; y++) tiles.push({ id: `y${x}_${y}`, tile: 'core.yard', x, y, z: 0, rotation: 0 as const });
  return makeMap(tiles, [[0, 0, 4], [50, 0, 4], [10, 0, 10], [40, 0, 10]]);
};

const until = async (cond: () => boolean, ms = 20000) => {
  const end = Date.now() + ms;
  while (!cond()) {
    if (Date.now() > end) throw new Error('timed out');
    await new Promise((r) => setTimeout(r, 20));
  }
};

/** The match worker on this thread (as snapshotBinaryLocal.test.ts), which a test can silence or have raise an error. */
class FakeWorker {
  static last: FakeWorker | null = null;
  onmessage: ((e: { data: FromSimHost }) => void) | null = null;
  onerror: ((e: { message: string; preventDefault(): void }) => void) | null = null;
  host: MatchHost | null = null;
  /** Gone without a word (it closed itself, or the browser ended it): nothing more comes from it. */
  silent = false;
  terminated = 0;
  constructor() {
    FakeWorker.last = this;
  }

  postMessage(m: ToSimHost): void {
    const data = structuredClone(m);
    setTimeout(() => this.handle(data), 0);
  }

  private handle(m: ToSimHost): void {
    if (this.silent) return;
    const post = (out: FromSimHost) => {
      if (!this.silent) this.onmessage?.({ data: structuredClone(out) });
    };
    if (m.k === 'start') {
      this.host = new MatchHost(m.map, m.opts, sinkTo(post));
      void this.host.start().catch((err: Error) => post({ k: 'failed', error: err.message }));
      return;
    }
    if (this.host) dispatchToHost(this.host, m, post);
  }

  /** The worker closes itself: its match stops and nothing more is said. */
  goSilent(): void {
    this.silent = true;
    this.host?.stop();
  }

  terminate(): void {
    this.terminated++;
    this.silent = true;
    this.host?.stop();
  }
}

const open: LocalTransport[] = [];
afterEach(() => {
  open.splice(0).forEach((t) => t.close());
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  FakeWorker.last = null;
});

/** A match on a worker (or on this thread), welcomed, with its messages and closes counted. */
const start = async (thread: 'worker' | 'main', stallMs?: number) => {
  if (thread === 'worker') vi.stubGlobal('Worker', FakeWorker);
  const t = new LocalTransport(yard(), { name: 'Host', botFill: 2, difficulty: 'normal', rules: { ...DEFAULT_RULES['core.tdm'], teamSizes: [1, 1] } });
  if (stallMs) t.stallMs = stallMs;
  open.push(t);
  const got: ServerMessage[] = [];
  const closes: string[] = [];
  t.start(
    (m) => got.push(m),
    (reason) => closes.push(reason),
  );
  await until(() => got.some((m) => m.t === 'host'));
  expect(t.thread).toBe(thread);
  const ticks = () => got.filter((m): m is Extract<ServerMessage, { t: 'snapshot' }> => m.t === 'snapshot').map((m) => m.tick);
  const welcomes = () => got.filter((m) => m.t === 'welcome').length;
  return { t, got, closes, ticks, welcomes };
};

describe('a match that stops after its welcome', () => {
  for (const thread of ['worker', 'main'] as const) {
    it(`a loop that throws ends the match once, with the reason (${thread})`, async () => {
      const err = vi.spyOn(console, 'error').mockImplementation(() => undefined);
      const { closes, ticks, welcomes } = await start(thread);
      await until(() => ticks().length >= 3);
      // The step throws from the next tick on (GPT: a throw from step with the tick at 7).
      const hook = (window as unknown as { __sim?: { eval(src: string): Promise<unknown> } }).__sim!;
      await hook.eval(`(match) => { match.step = () => { throw new Error('step broke'); }; }`);
      await until(() => closes.length > 0, 5000);
      expect(closes).toEqual(['local match failed: the match stopped (step broke)']);
      expect(err).toHaveBeenCalled();
      // Nothing after: no second match, no second close.
      const n = ticks().length;
      await new Promise((r) => setTimeout(r, 300));
      expect(ticks().length).toBe(n);
      expect(welcomes()).toBe(1);
      expect(closes).toHaveLength(1);
      if (thread === 'worker') expect(FakeWorker.last!.terminated).toBe(1);
    });
  }

  it('a worker that goes quiet ends the match once its ticks have stood still long enough', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    const { closes, ticks, welcomes } = await start('worker', 1500);
    await until(() => ticks().length >= 3);
    FakeWorker.last!.goSilent();
    await until(() => closes.length > 0, 6000);
    expect(closes).toEqual(['local match failed: the match stopped running']);
    expect(welcomes()).toBe(1);
    expect(FakeWorker.last!.terminated).toBe(1);
  });

  it("an error elsewhere in the worker while its ticks go on doesn't end the match (the healthy control)", async () => {
    // The page raises a running match's worker error as its own (a timer that throws: caught here instead).
    const raised: unknown[] = [];
    const realTimeout = globalThis.setTimeout;
    vi.spyOn(globalThis, 'setTimeout').mockImplementation(((fn: () => void, ms?: number) => (String(fn).includes('throw error') ? (raised.push(fn), 0) : realTimeout(fn, ms))) as never);
    const { closes, ticks } = await start('worker', 1500);
    await until(() => ticks().length >= 3);
    FakeWorker.last!.onerror!({ message: 'a timer threw', preventDefault: () => undefined });
    const at = ticks().at(-1)!;
    // Longer than the stall limit, with the match ticking.
    await new Promise((r) => realTimeout(r, 3000));
    expect(raised).toHaveLength(1);
    expect(ticks().at(-1)!).toBeGreaterThan(at + 30);
    expect(closes).toEqual([]);
  });
});

describe('TickWatch', () => {
  it('a later tick is progress; the same tick again (a worker answering, not ticking) is not', () => {
    const w = new TickWatch(0, 10_000);
    w.saw(6, 500);
    for (let now = 1000; now <= 10_000; now += 1000) expect(w.stalled(now, false)).toBe(false);
    w.saw(6, 10_400);
    w.saw(5, 10_400);
    expect(w.stalled(11_000, false)).toBe(true);
  });

  it('ticking keeps it quiet', () => {
    const w = new TickWatch(0, 10_000);
    for (let now = 1000; now <= 60_000; now += 1000) {
      w.saw(now / 10, now);
      expect(w.stalled(now, false)).toBe(false);
    }
  });

  it('a hidden page waits, and the wait starts again once it is shown', () => {
    const w = new TickWatch(0, 10_000);
    for (let now = 1000; now <= 30_000; now += 1000) expect(w.stalled(now, true)).toBe(false);
    for (let now = 31_000; now <= 40_000; now += 1000) expect(w.stalled(now, false)).toBe(false);
    expect(w.stalled(41_000, false)).toBe(true);
  });

  it("a page that stalled itself (its looks far apart) doesn't count the time against the match", () => {
    const w = new TickWatch(0, 10_000);
    expect(w.stalled(1000, false)).toBe(false);
    // A 20 s load on the page: the match's snapshots wait in the page's queue meanwhile.
    expect(w.stalled(21_000, false)).toBe(false);
    w.saw(400, 21_050);
    for (let now = 22_000; now <= 31_000; now += 1000) expect(w.stalled(now, false)).toBe(false);
  });
});

describe('while the match loads', () => {
  it("a friend's link-up reports are kept once each, and nothing else is merged or moved (GPT audit WK03)", () => {
    // No match yet (start not called): everything waits in the transport, to be handed over (and replayed on a fallback).
    const t = new LocalTransport(yard(), { name: 'Host', botFill: 2, difficulty: 'normal' });
    open.push(t);
    const link = { send: () => undefined, onMessage: () => undefined, onClose: () => undefined, close: () => undefined, connected: () => true };
    t.accept(link);
    t.accept({ ...link });
    const toHost = (m: ToSimHost) => (t as unknown as { toHost(m: ToSimHost): void }).toHost(m);
    // Eighteen seconds of the every-2-s report for both friends, with the host's own commands in between.
    for (let i = 0; i < 9; i++) {
      toHost({ k: 'up', id: 1 });
      toHost({ k: 'up', id: 2 });
      if (i === 3) t.sendReady();
      if (i === 5) t.sendInputs([{ seq: 1 } as never]);
    }
    toHost({ k: 'closed', id: 2 });
    toHost({ k: 'up', id: 1 });
    const early = (t as unknown as { early: ToSimHost[] }).early;
    expect(early.map((m) => ('id' in m ? `${m.k} ${m.id}` : m.k))).toEqual(['open 1', 'open 2', 'up 1', 'up 2', 'ready', 'input', 'closed 2']);
  });
});
