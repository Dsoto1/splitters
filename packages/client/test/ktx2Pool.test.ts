/**
 * The gate owns the transcoder's queue (content/ktx2Uploads.ts Ktx2Gate; KTX-P1-C, docs/perf/2026-12-20-ktx2-feasibility.md,
 * "The fixture probe on the loader prep").
 *
 * Babylon's KTX2 worker pool is first come, first served: whatever is handed to it goes in that order. The fixture probe
 * found the first gate handing about 120 gun decodes over on the loading screen, so in play every character decode and
 * every gun map, aged or not, waited behind them for about 95 s. Here the pool is modelled as Babylon has it (FIFO,
 * `workers` at a time, each decode DECODE ms) on a clock the test moves, and the gate may hand it at most `workers`
 * decodes at once: it picks the next one itself.
 */
import { describe, expect, it } from 'vitest';
import { Ktx2Gate, OTHER_WAIT_MS, uploadOther, type OtherUpload } from '../src/content/ktx2Uploads.ts';

const flush = async (n = 4) => {
  for (let i = 0; i < n; i++) await new Promise<void>((r) => setTimeout(r, 0));
};

const DECODE = 1000;
const WORKERS = 2;

/** A clock the test moves by hand, with the timers on it (the gate's and the pool's). */
function handClock() {
  let t = 0;
  const timers: { at: number; fn: () => void }[] = [];
  return {
    now: () => t,
    later: (fn: () => void, ms: number) => void timers.push({ at: t + ms, fn }),
    /** Moves to `at`, running each timer at its own time, in order. */
    async to(at: number) {
      for (;;) {
        timers.sort((a, b) => a.at - b.at);
        const x = timers[0];
        if (!x || x.at > at) break;
        timers.shift();
        t = Math.max(t, x.at);
        x.fn();
        await flush();
      }
      t = at;
      await flush();
    },
  };
}
type Clock = ReturnType<typeof handClock>;

/** Babylon's pool as it is: first come, first served, `workers` decodes at a time. */
class Pool {
  busy = 0;
  /** The most decodes ever waiting inside the pool (handed over but no worker free). */
  maxQueued = 0;
  readonly queue: { name: string; done: () => void }[] = [];
  readonly started: { name: string; at: number }[] = [];
  constructor(
    private readonly clock: Clock,
    readonly workers = WORKERS,
  ) {}
  decode(name: string, fail = false): Promise<void> {
    return new Promise<void>((resolve, reject) => {
      this.queue.push({ name, done: () => (fail ? reject(new Error(`bad ${name}`)) : resolve()) });
      this.maxQueued = Math.max(this.maxQueued, this.queue.length - (this.workers - this.busy));
      this.pump();
    });
  }
  startOf(name: string): number | undefined {
    return this.started.find((s) => s.name === name)?.at;
  }
  private pump(): void {
    while (this.busy < this.workers && this.queue.length) {
      const job = this.queue.shift()!;
      this.busy++;
      this.started.push({ name: job.name, at: this.clock.now() });
      this.clock.later(() => {
        this.busy--;
        job.done();
        this.pump();
      }, DECODE);
    }
  }
}

/** A character map's decode as characterTextures.ts does it: its turn at the gate, then the pool. */
async function character(gate: Ktx2Gate, pool: Pool, name: string): Promise<void> {
  const release = await gate.character();
  try {
    await pool.decode(name);
  } finally {
    release();
  }
}

/** A gun's map: uploadOther, its decode in the pool. */
function other(gate: Ktx2Gate, pool: Pool, name: string, over: Partial<OtherUpload> = {}): Promise<void> {
  return uploadOther(gate, new Uint8Array(), { decode: () => pool.decode(name), create: () => {}, freed: () => false, restore: false, late: null, held: false, ...over });
}

describe('the gate owns the transcoder queue: at most the pool\'s workers handed over at once (Ktx2Gate)', () => {
  // A one-worker pool (a two-core phone) alternates an aged map with a character: one decode more.
  it.each([
    [WORKERS, 1],
    [1, 2],
  ])('the probe: a loading-screen burst of gun maps, then an endless character stream in play; a held gun map reaches the pool within the bound plus one decode (%i workers: %i)', async (workers, decodes) => {
    const c = handClock();
    let playing = false;
    const gate = new Ktx2Gate(() => playing, c, workers);
    const pool = new Pool(c, workers);
    // The loading screen: 40 gun maps, no character waiting.
    for (let i = 0; i < 40; i++) void other(gate, pool, `burst${i}`);
    await c.to(3000);
    // Play starts: a character map every 300 ms, more than the pool can do (2 a second).
    playing = true;
    let n = 0;
    const HELD_AT = 5100; // your own held gun's map arrives in play
    for (let t = 3000; t <= 20_000; t += 300) {
      void character(gate, pool, `char${n++}`);
      if (t === HELD_AT) void other(gate, pool, 'held', { held: true });
      await c.to(t + 300);
    }
    // Never more handed to Babylon than it has workers: nothing waits inside its FIFO.
    expect(pool.maxQueued).toBe(0);
    const at = pool.startOf('held');
    expect(at).toBeDefined();
    expect(at!).toBeLessThanOrEqual(HELD_AT + OTHER_WAIT_MS + decodes * DECODE);
    // The first character in play starts within a decode or two of arriving (behind at most the pool's worth of burst),
    // and the aged backlog never takes more than one worker: characters keep at least their share.
    expect(pool.startOf('char0')!).toBeLessThanOrEqual(3000 + decodes * DECODE);
    const inPlay = pool.started.filter((s) => s.at >= 3000);
    expect(inPlay.filter((s) => s.name.startsWith('char')).length).toBeGreaterThanOrEqual(Math.floor(inPlay.length / 2) - 1);
  });

  it('characters go ahead of gun maps that have not waited the bound; a rebuild goes at once', async () => {
    const c = handClock();
    const gate = new Ktx2Gate(() => true, c, WORKERS);
    const pool = new Pool(c);
    void character(gate, pool, 'a');
    void character(gate, pool, 'b');
    await c.to(100);
    void other(gate, pool, 'gun'); // waits from 100
    await c.to(200);
    void character(gate, pool, 'c'); // arrives later, still first
    await c.to(300);
    // A rebuild is never held, whatever waits (it is not counted against the workers either).
    const made: string[] = [];
    await uploadOther(gate, new Uint8Array(), { decode: async () => 'x', create: () => made.push('restored'), freed: () => false, restore: true, late: null, held: false });
    expect(made).toEqual(['restored']);
    await c.to(DECODE + 200);
    expect(pool.started.map((s) => s.name)).toEqual(['a', 'b', 'c', 'gun']);
  });

  it('the pool is never left idle while a decode waits, on the loading screen and in play', async () => {
    const c = handClock();
    let playing = false;
    const gate = new Ktx2Gate(() => playing, c, WORKERS);
    const pool = new Pool(c);
    let seed = 7;
    const rand = () => ((seed = (seed * 1103515245 + 12345) % 2 ** 31) / 2 ** 31);
    for (let t = 0; t < 12_000; t += 100) {
      if (t === 6000) playing = true;
      const r = rand();
      if (r < 0.2) void character(gate, pool, `c${t}`);
      else if (r < 0.3) void other(gate, pool, `o${t}`, { held: r < 0.22 });
      await c.to(t + 100);
      expect(pool.busy).toBe(Math.min(WORKERS, pool.busy + gate.waiting));
    }
    expect(pool.maxQueued).toBe(0);
  });

  it('a failed decode and a map freed while it waited give their place back', async () => {
    const c = handClock();
    const gate = new Ktx2Gate(() => true, c, 1);
    const pool = new Pool(c, 1);
    void character(gate, pool, 'first');
    const bad = uploadOther(gate, new Uint8Array(), { decode: () => pool.decode('bad', true), create: () => {}, freed: () => false, restore: false, late: null, held: false });
    const badEnd = bad.then(() => 'ok', (e: Error) => e.message);
    let freed = false;
    const decoded: string[] = [];
    const gone = other(gate, pool, 'gone', { freed: () => freed, decode: () => (decoded.push('gone'), pool.decode('gone')) });
    void character(gate, pool, 'next');
    freed = true;
    await c.to(OTHER_WAIT_MS + 10 * DECODE);
    expect(await badEnd).toBe('bad bad');
    await gone;
    expect(decoded).toEqual([]);
    expect(pool.startOf('next')).toBeDefined();
    expect(gate.waiting).toBe(0);
  });

  it('with no character decode pending nothing changes: gun maps go at once, up to the workers', async () => {
    const c = handClock();
    const gate = new Ktx2Gate(() => true, c, WORKERS);
    const pool = new Pool(c);
    for (const n of ['a', 'b', 'c']) void other(gate, pool, n);
    await c.to(10);
    expect(pool.started.map((s) => [s.name, s.at])).toEqual([['a', 10], ['b', 10]]);
    await c.to(DECODE + 20);
    expect(pool.startOf('c')).toBe(DECODE + 10);
  });

  it('off the match (the loading screen) there is no bound: gun maps wait for every character', async () => {
    const c = handClock();
    const gate = new Ktx2Gate(() => false, c, 1);
    const pool = new Pool(c, 1);
    for (let i = 0; i < 5; i++) void character(gate, pool, `char${i}`);
    void other(gate, pool, 'held', { held: true });
    await c.to(0);
    await c.to(7 * DECODE); // far past the bound
    expect(pool.started.map((s) => s.name)).toEqual(['char0', 'char1', 'char2', 'char3', 'char4', 'held']);
  });

  it('after a lost context: rebuilds go through the gate too, characters first, then gun rebuilds ahead of every other gun map, nothing waiting inside the pool', async () => {
    const c = handClock();
    const gate = new Ktx2Gate(() => true, c, WORKERS);
    const pool = new Pool(c);
    // Characters keep the workers busy while a gun map waits towards the bound; then the restore: 20 gun rebuilds,
    // then 6 character rebuilds.
    for (let i = 0; i < 4; i++) void character(gate, pool, `busy${i}`);
    void other(gate, pool, 'aged');
    await c.to(0);
    await c.to(OTHER_WAIT_MS - 1);
    for (let i = 0; i < 20; i++) void other(gate, pool, `rebuild${i}`, { restore: true });
    for (let i = 0; i < 6; i++) void character(gate, pool, `char${i}`);
    await c.to(OTHER_WAIT_MS + 30 * DECODE);
    expect(pool.maxQueued).toBe(0);
    const order = pool.started.map((s) => s.name).slice(4);
    expect(order.slice(0, 6)).toEqual(['char0', 'char1', 'char2', 'char3', 'char4', 'char5']);
    expect(order.indexOf('aged')).toBe(order.length - 1);
    expect(order.filter((n) => n.startsWith('rebuild')).length).toBe(20);
  });
});
