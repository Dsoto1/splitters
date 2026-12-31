import { afterEach, describe, expect, it, vi } from 'vitest';
import { perfProbe, type FrameSample } from '../src/game/perfProbe.ts';
// @ts-expect-error a plain .mjs tool
import { summarise, STALE_FIRST_MS } from '../../../tools/perf/compare.mjs';

// The recorder's fixes after the M1 Pro recordings of 2026-12-15 (docs/perf/2026-12-15-real-hardware.md, section 4).

const frame = (dt: number): FrameSample => ({ dt, sim: 0, ticks: 0, batch: 0, msg: 0, js: dt * 0.5, render: dt * 0.3, sys: [], n: [] });

// (The build's constants: the package's own Vite config defines them, the workspace's test run doesn't.)
const versions = () => {
  vi.stubGlobal('__APP_VERSION__', '0.0.0');
  vi.stubGlobal('__ASSET_VERSION__', 'test');
};

afterEach(() => {
  vi.unstubAllGlobals();
  for (const who of [...perfProbe.users]) perfProbe.use(who, false);
  perfProbe.reset();
});

describe('a recording started after a gap has no stale first frame (perfProbe.use)', () => {
  it('measures the first frame after the probe comes back on from nothing, not from the last time it was on', () => {
    perfProbe.use('record', true);
    perfProbe.beginFrame(1_000);
    perfProbe.endFrame(1_010);
    perfProbe.beginFrame(1_017);
    perfProbe.endFrame(1_027);
    expect(perfProbe.frames.map((f) => f.dt)).toEqual([17]);
    // Off for 99 s (the gap between two of the owner's recordings), then on again.
    perfProbe.use('record', false);
    perfProbe.use('record', true);
    perfProbe.frames = [];
    perfProbe.beginFrame(100_000);
    perfProbe.endFrame(100_010);
    perfProbe.beginFrame(100_020);
    perfProbe.endFrame(100_030);
    expect(perfProbe.frames.map((f) => f.dt)).toEqual([20]);
  });

  it('keeps measuring while another user (the overlay) still has it on', () => {
    perfProbe.use('overlay', true);
    perfProbe.beginFrame(1_000);
    perfProbe.endFrame(1_010);
    perfProbe.use('record', true);
    perfProbe.beginFrame(1_016);
    perfProbe.endFrame(1_020);
    expect(perfProbe.frames.map((f) => f.dt)).toEqual([16]);
  });
});

describe("a recording's new fields", () => {
  it('names every column once, and fills seats, each camera, the snapshot backlog, inputs and the view', { timeout: 60_000 }, async () => {
    // A stand-in page: the memory readout counts the DOM, the file names the screen.
    const listeners = { add: 0, remove: 0 };
    const target = { addEventListener: () => listeners.add++, removeEventListener: () => listeners.remove++ };
    vi.stubGlobal('document', { ...target, hidden: false, getElementsByTagName: () => [] });
    vi.stubGlobal('window', target);
    vi.stubGlobal('screen', { width: 1920, height: 1080 });
    vi.stubGlobal('innerWidth', 1920);
    vi.stubGlobal('innerHeight', 958);
    vi.stubGlobal('devicePixelRatio', 2);
    versions();
    const { PerfRecorder } = await import('../src/game/perfRecorder.ts');
    const { snapshotTotals } = await import('../src/game/snapshotMerge.ts');
    const rec = new PerfRecorder(() => ({ map: 'm', mode: 'core.tdm', players: 59, match: 'local', renderer: 'WebGL2', pos: null, server: null, shaders: 0, outsideMs: 0, seats: 2, renderSize: [3840, 1916], scaling: 0.5, gpuTimer: false, pending: [3, 15] }));
    snapshotTotals.merged += 31;
    snapshotTotals.most = 31;
    snapshotTotals.late += 1;
    for (let i = 0; i < 3; i++) {
      perfProbe.last = frame(40);
      rec.noteFrame({ draws: 960, meshes: 300, casters: 80, characters: 54, effects: 17, cameras: [{ draws: 560, meshes: 330 }, { draws: 400, meshes: 300 }] });
    }
    const out = rec.finish() as { secondFields: string[]; perSecond: number[][]; match: { seats: number }; view: { renderSize: number[]; scaling: number; gpuTimer: boolean }; poseReports: unknown[] };
    expect(new Set(out.secondFields).size).toBe(out.secondFields.length);
    expect(out.secondFields).toContain('meshesAlive');
    const row = out.perSecond.at(-1)!;
    const at = (k: string) => row[out.secondFields.indexOf(k)];
    expect(at('drawsCam1')).toBe(560);
    expect(at('drawsCam2')).toBe(400);
    expect(at('drawsCam3')).toBe(-1);
    expect(at('meshesCam2')).toBe(300);
    expect(at('seats')).toBe(2);
    expect(at('snapMerged')).toBe(31);
    expect(at('snapMost')).toBe(31);
    expect(at('snapLate')).toBe(1);
    expect(at('pendingMax')).toBe(15);
    expect(out.match.seats).toBe(2);
    expect(out.view).toMatchObject({ renderSize: [3840, 1916], scaling: 0.5, gpuTimer: false });
    expect(out.poseReports).toEqual([]);
    // The tab's listeners (visibility, focus, blur) are taken off when the recording ends.
    expect(listeners.add).toBe(3);
    expect(listeners.remove).toBe(3);
  });
});

describe('compare.mjs reads the recordings made before the fixes', () => {
  const fields = ['t', 'frames', 'frameAvg', 'frameP95', 'frameMax', 'draws', 'meshes', 'heapMB', 'meshes'];
  const rec = {
    format: 'tiletrigger-perf-recording',
    version: 1,
    seconds: 3,
    frames: 3 + 45 + 45,
    hitchCount: 2,
    secondFields: fields,
    buckets: [10, 100],
    histograms: {},
    perSecond: [
      [1, 3, 33_150, 99_396, 99_396, 950, 600, 1000, 2400],
      [2, 45, 22, 30, 40, 960, 680, 1010, 2401],
      [3, 45, 24, 32, 60, 970, 690, 1020, 2402],
    ],
    hitches: [
      { t: 0.02, dt: 99_396, outside: 99_370, pos: null, split: {}, inView: {} },
      { t: 2.5, dt: 60, outside: 5, pos: null, split: {}, inView: {} },
    ],
    match: { map: 'Maple Court' },
  };

  it('leaves out a first second measured from a stale timestamp, and its hitch', () => {
    expect(STALE_FIRST_MS).toBe(10_000);
    const s = summarise(rec);
    expect(s.staleFirst).toBe(true);
    expect(s.systems.frame.avg).toBeCloseTo(23);
    expect(s.fps).toBeCloseTo(45);
    expect(s.hitches.count).toBe(1);
    expect(s.counts.meshes).toBeCloseTo(685);
    // The second `meshes` is the memory readout's (meshes alive), read as `meshesAlive`.
    expect(s.memory.meshesAlive.last).toBe(2402);
  });
});

describe('the snapshot backlog over the whole page (snapshotMerge.ts snapshotTotals)', () => {
  it('counts what every coalescer merged, the most at once and the late deliveries', async () => {
    const { SnapshotCoalescer, snapshotTotals, LATE_SNAPSHOTS } = await import('../src/game/snapshotMerge.ts');
    const before = { ...snapshotTotals };
    const later: (() => void)[] = [];
    const got: unknown[] = [];
    const c = new SnapshotCoalescer((m) => got.push(m), (fn) => later.push(fn));
    const snap = (tick: number) => ({ t: 'snapshot', tick, ack: tick, players: [], ev: [] }) as never;
    c.push(snap(0));
    for (let i = 1; i <= LATE_SNAPSHOTS + 1; i++) c.push(snap(i));
    later.shift()!();
    expect(got).toHaveLength(2);
    expect(snapshotTotals.merged - before.merged).toBe(LATE_SNAPSHOTS + 1);
    expect(snapshotTotals.most).toBeGreaterThanOrEqual(LATE_SNAPSHOTS + 1);
    expect(snapshotTotals.late - before.late).toBe(1);
  });
});

describe("a second's long tasks (perfRecorder longTaskMs)", () => {
  it('counts only the part of a long task inside that second', { timeout: 60_000 }, async () => {
    const entries: PerformanceEntry[] = [];
    class FakeObserver {
      type = '';
      constructor(readonly cb: unknown) {}
      observe(o: { type: string }): void {
        this.type = o.type;
      }
      takeRecords(): PerformanceEntry[] {
        return this.type === 'longtask' ? entries.splice(0) : [];
      }
      disconnect(): void {}
    }
    vi.stubGlobal('PerformanceObserver', FakeObserver);
    vi.stubGlobal('document', { hidden: false, addEventListener: () => {}, removeEventListener: () => {}, getElementsByTagName: () => [] });
    vi.stubGlobal('window', { addEventListener: () => {}, removeEventListener: () => {} });
    vi.stubGlobal('screen', { width: 640, height: 360 });
    vi.stubGlobal('innerWidth', 640);
    vi.stubGlobal('innerHeight', 360);
    vi.stubGlobal('devicePixelRatio', 1);
    versions();
    const { PerfRecorder } = await import('../src/game/perfRecorder.ts');
    // Before the recorder is made: its first second starts then, a moment earlier than any time taken after it.
    const t0 = performance.now();
    const rec = new PerfRecorder(() => ({ map: 'm', mode: 'core.tdm', players: 7, match: 'local', renderer: 'WebGL2', pos: null, server: null, shaders: 0, outsideMs: 0 }));
    // A 1.5 s task that began 2 s before the recording started and ended 0.5 s into it.
    entries.push({ entryType: 'longtask', name: 'self', startTime: t0 - 1000, duration: 1500 } as PerformanceEntry);
    perfProbe.last = frame(40);
    rec.noteFrame({ draws: 1, meshes: 1, casters: 0, characters: 0, effects: 0 });
    const out = rec.finish() as { secondFields: string[]; perSecond: number[][] };
    const ms = out.perSecond.reduce((t, r) => t + r[out.secondFields.indexOf('longTaskMs')]!, 0);
    expect(ms).toBeLessThanOrEqual(performance.now() - t0 + 1);
    expect(ms).toBeLessThan(1500);
  });
});

describe("a frame's interval goes with its own work (GPT audit T01)", () => {
  it('closes each frame at the next start: the 88 ms frame gets the 90 ms interval, not the cheap frame after it', () => {
    perfProbe.use('record', true);
    const frames: [number, number][] = [
      [100, 105],
      [116, 204],
      [206, 211],
      [222, 227],
    ];
    for (const [s, e] of frames) {
      perfProbe.beginFrame(s);
      perfProbe.render = (e - s) * 0.5;
      perfProbe.endFrame(e, { draws: s });
    }
    perfProbe.beginFrame(238);
    const got = perfProbe.frames.map((f) => ({ dt: f.dt, work: f.js + f.render, gap: f.gap, start: f.start, counts: f.counts }));
    expect(got).toEqual([
      { dt: 16, work: 5, gap: 11, start: 100, counts: { draws: 100 } },
      { dt: 90, work: 88, gap: 2, start: 116, counts: { draws: 116 } },
      { dt: 16, work: 5, gap: 11, start: 206, counts: { draws: 206 } },
      { dt: 16, work: 5, gap: 11, start: 222, counts: { draws: 222 } },
    ]);
  });

  it('counts messages handled inside the frame once, as net in, not also as its JS', () => {
    perfProbe.use('record', true);
    perfProbe.beginFrame(1000);
    perfProbe.msg += 6;
    perfProbe.render = 4;
    perfProbe.endFrame(1020);
    perfProbe.msg += 2;
    perfProbe.beginFrame(1030);
    const f = perfProbe.frames[0]!;
    expect(f.msg).toBe(8);
    expect(f.js).toBe(10);
  });
});

describe('the match worker\'s messages, by age (GPT audit N11, deliveryAge.ts)', () => {
  it('keeps the count, the average and the oldest with its kind, tick and seat; a message without a stamp is left out', async () => {
    const { noteDelivery, takeDeliveryAge } = await import('../src/game/deliveryAge.ts');
    takeDeliveryAge();
    noteDelivery(1_000, { t: 'snapshot', tick: 40 }, 1_004);
    noteDelivery(1_000, { t: 'seats', tick: 40, s: [{ i: 1 }] }, 1_030);
    noteDelivery(undefined, { t: 'snapshot', tick: 42 }, 2_000);
    noteDelivery(1_100, { t: 'roster' }, 1_102);
    const a = takeDeliveryAge();
    expect(a).toEqual({ n: 3, sumMs: 36, maxMs: 30, maxKind: 1, maxTick: 40, maxSeat: 1 });
    expect(takeDeliveryAge().n).toBe(0);
  });
});

describe('T01b/T04: the roster, frame numbers and long frames\' own start (perfRecorder)', () => {
  it("puts the host's humans and bots, each second's first frame and the worker messages in the rows, and a hitch's frame and long frames by their start", { timeout: 60_000 }, async () => {
    const loafs: PerformanceEntry[] = [];
    class FakeObserver {
      type = '';
      constructor(readonly cb: unknown) {}
      observe(o: { type: string }): void {
        this.type = o.type;
      }
      takeRecords(): PerformanceEntry[] {
        return this.type === 'long-animation-frame' ? loafs.splice(0) : [];
      }
      disconnect(): void {}
    }
    vi.stubGlobal('PerformanceObserver', FakeObserver);
    vi.stubGlobal('document', { hidden: false, addEventListener: () => {}, removeEventListener: () => {}, getElementsByTagName: () => [] });
    vi.stubGlobal('window', { addEventListener: () => {}, removeEventListener: () => {} });
    vi.stubGlobal('screen', { width: 640, height: 360 });
    vi.stubGlobal('innerWidth', 640);
    vi.stubGlobal('innerHeight', 360);
    vi.stubGlobal('devicePixelRatio', 1);
    versions();
    const { PerfRecorder } = await import('../src/game/perfRecorder.ts');
    const { noteDelivery, takeDeliveryAge } = await import('../src/game/deliveryAge.ts');
    takeDeliveryAge();
    const ctx = { map: 'm', mode: 'core.tdm', players: 64, match: 'local', renderer: 'WebGL2', pos: null, server: null, shaders: 0, outsideMs: 0, seats: 2, roster: { humans: 2, bots: 61 }, teamSizes: [32, 32], samples: { chosen: 1, pipeline: 1 } };
    const rec = new PerfRecorder(() => ctx);
    const t0 = performance.now();
    noteDelivery(t0, { t: 'snapshot', tick: 10 }, t0 + 12);
    // A 1,462 ms long frame whose rendering began 1,415.9 ms in, and a hitch over it.
    loafs.push({ entryType: 'long-animation-frame', name: 'long-animation-frame', startTime: t0 - 1500, duration: 1462, blockingDuration: 1411.8, renderStart: t0 - 1500 + 1415.9, styleAndLayoutStart: t0 - 1500 + 1440, scripts: [{ duration: 30, invokerType: 'event-listener', forcedStyleAndLayoutDuration: 2 }, { duration: 15, invokerType: 'user-callback' }] } as unknown as PerformanceEntry);
    perfProbe.last = { ...frame(1452.6), start: t0 - 1480 };
    rec.noteFrame({ draws: 1, meshes: 1, casters: 0, characters: 0, effects: 0 });
    const out = rec.finish() as { secondFields: string[]; perSecond: number[][]; match: { roster: unknown; teamSizes: number[] }; view: { samples: unknown }; hitches: { frame: number; at: number; main: { frames: { at: number; renderStart: number; styleStart: number; invokers: Record<string, number>; forcedMs: number }[] } }[] };
    const row = out.perSecond.at(-1)!;
    const at = (k: string) => row[out.secondFields.indexOf(k)];
    expect([at('humans'), at('bots'), at('frameFrom'), at('msgs'), at('msgAgeMax'), at('msgAgeMaxKind'), at('msgAgeMaxTick'), at('msgAgeMaxSeat')]).toEqual([2, 61, 0, 1, 12, 0, 10, 0]);
    expect(out.match.roster).toEqual({ humans: 2, bots: 61 });
    expect(out.match.teamSizes).toEqual([32, 32]);
    expect(out.view.samples).toEqual({ chosen: 1, pipeline: 1 });
    const h = out.hitches[0]!;
    expect(h.frame).toBe(1);
    expect(h.at).toBeCloseTo(t0 - 1480, 0);
    const lf = h.main.frames[0]!;
    expect(lf.at).toBeCloseTo(t0 - 1500, 0);
    expect(lf.renderStart).toBe(1415.9);
    expect(lf.styleStart).toBe(1440);
    expect(lf.invokers).toEqual({ 'event-listener': 1, 'user-callback': 1 });
    expect(lf.forcedMs).toBe(2);
  });
});
