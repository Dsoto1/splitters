import { describe, expect, it } from 'vitest';
import { COUNT, SYS, frameStats, perfProbe, type FrameSample } from '../src/game/perfProbe.ts';
import { drawnLine, frameCounts, frameSplit } from '../src/game/perfOverlay.ts';
import { isSmallProp } from '../src/game/propVisuals.ts';
// @ts-expect-error a plain .mjs tool
import { histQuantile } from '../../../tools/perf/compare.mjs';

const frame = (sys: Partial<Record<keyof typeof SYS, number>>, o: Partial<FrameSample> = {}): FrameSample => {
  const y = new Array<number>(Object.keys(SYS).length).fill(0);
  for (const [k, v] of Object.entries(sys)) y[SYS[k as keyof typeof SYS]] = v!;
  return { dt: 20, sim: 0, ticks: 0, batch: 0, msg: 1, js: 8, render: 10, sys: y, n: [3, 4, 1, 2, 0, 1], ...o };
};

describe('the performance split', () => {
  it('takes the characters out of render and the systems out of the game JS', () => {
    const s = frameSplit(frame({ avatars: 2, anim: 1.5, skin: 0.5, fx: 1, ragdoll: 0.5, flames: 0.2, hud: 0.3, shadow: 3, post: 1, cull: 2 }));
    expect(s.characters).toBeCloseTo(4);
    expect(s.renderScene).toBeCloseTo(10 - 2 - 3 - 1);
    expect(s.game).toBeCloseTo(8 - (2 + 1 + 0.5 + 0.2 + 0.3));
    expect(s.net).toBe(1);
    expect(frameCounts(frame({})).skinned).toBe(4);
    expect(COUNT.built).toBe(5);
  });

  it('runs while anyone wants it, and spans add up', () => {
    perfProbe.use('a', true);
    perfProbe.use('b', true);
    perfProbe.use('a', false);
    expect(perfProbe.on).toBe(true);
    perfProbe.use('b', false);
    expect(perfProbe.on).toBe(false);
    perfProbe.sys.fill(0);
    perfProbe.add(SYS.fx, performance.now() - 5);
    expect(perfProbe.sys[SYS.fx]).toBeGreaterThanOrEqual(5);
    perfProbe.reset();
  });

  it('sums a run up: percentiles, the 1 % low and hitches', () => {
    // 98 frames of 10 ms, one of 40 and one of 60.
    const run = [...Array.from({ length: 98 }, () => frame({}, { dt: 10 })), frame({}, { dt: 40 }), frame({}, { dt: 60 })];
    const s = frameStats(run);
    expect(s.frames).toBe(100);
    expect(s.median).toBe(10);
    expect(s.p95).toBe(10);
    expect(s.p99).toBe(60);
    expect(s.max).toBe(60);
    // The slowest 1 % (one frame) is the 60 ms one.
    expect(s.low1).toBeCloseTo(1000 / 60);
    expect(s.over50).toBe(1);
    expect(s.overTwice).toBe(2);
    expect(s.js).toBe(8);
    expect(frameStats([]).frames).toBe(0);
  });
});

describe('small clutter (shadows only near the camera)', () => {
  it('is short, or a low plant', () => {
    expect(isSmallProp([1.1, 0.7, 1.1], false, 1)).toBe(true); // tall grass
    expect(isSmallProp([1.1, 1.1, 0.9], false, 1)).toBe(true); // wheat
    expect(isSmallProp([0.76, 1.1, 0.76], true, 1)).toBe(false); // a barrel
    expect(isSmallProp([1.3, 1.2, 1.6], false, 1)).toBe(false); // a leafy bush
    expect(isSmallProp([0.6, 0.6, 0.6], true, 2)).toBe(false); // a small crate scaled up
  });
});

describe('compare.mjs', () => {
  it('reads a p95 off a histogram', () => {
    const edges = [1, 2, 4, 8];
    expect(histQuantile(edges, [0, 100, 0, 0, 0], 0.95)).toBeCloseTo(1.95);
    expect(histQuantile(edges, [90, 0, 0, 10, 0], 0.95)).toBeGreaterThan(4);
  });
});

describe("the recording's main-thread watch (performance round 4)", () => {
  it('reports nothing, and throws nothing, where the browser has no long-task or long-frame entries', async () => {
    const { watchMainThread } = await import('../src/game/perfRecorder.ts');
    const w = watchMainThread();
    expect(w.blocks(0, performance.now())).toEqual([]);
    w.stop();
  });
});

describe("a hitch's main-thread record (2026-12-03: every hitch said longTasks 0, frames [])", () => {
  it('is read once the browser has reported the frame, not as the frame ends', async () => {
    // A browser that reports a long animation frame only after it has ended, as Chrome does: queued (takeRecords) and
    // delivered later, never while the frame that asks is still running.
    const queued: PerformanceEntry[] = [];
    class FakeObserver {
      type = '';
      constructor(readonly cb: (l: { getEntries: () => PerformanceEntry[] }) => void) {}
      observe(o: { type: string }): void {
        this.type = o.type;
      }
      takeRecords(): PerformanceEntry[] {
        return this.type === 'long-animation-frame' ? queued.splice(0) : [];
      }
      disconnect(): void {}
    }
    const real = globalThis.PerformanceObserver;
    globalThis.PerformanceObserver = FakeObserver as unknown as typeof PerformanceObserver;
    try {
      const { PerfRecorder } = await import('../src/game/perfRecorder.ts');
      const rec = new PerfRecorder(() => ({ map: 'm', mode: 'core.tdm', players: 65, match: 'local', renderer: 'WebGL2', pos: null, server: null, shaders: 0, outsideMs: 0 }));
      const end = performance.now();
      perfProbe.last = frame({}, { dt: 300, js: 290, render: 5 });
      rec.noteFrame({ draws: 700, meshes: 900, casters: 100, characters: 40, effects: 3 });
      const hitches = (rec as unknown as { hitches: { main: unknown }[] }).hitches;
      expect(hitches).toHaveLength(1);
      // The frame is still running: nothing to say yet.
      expect(hitches[0]!.main).toBeNull();
      // Once it has ended, the browser reports it: 300 ms, 250 of them blocking, one long script.
      queued.push({ entryType: 'long-animation-frame', name: 'long-animation-frame', startTime: end - 300, duration: 300, blockingDuration: 250, renderStart: end - 10, scripts: [{ duration: 270, invoker: 'FrameRequestCallback', sourceFunctionName: 'drawFrame', sourceURL: 'https://x/assets/matchCode.js' }] } as unknown as PerformanceEntry);
      rec.settle(end + 500);
      expect(hitches[0]!.main).toBeNull();
      rec.settle(end + 1500);
      // (From late 2026-12-15 also the long frame's own `at`, its scripts by invoker type, forced layout and pauses: T01b.)
      expect(hitches[0]!.main).toEqual({ longTasks: 0, frames: [{ at: Math.round((end - 300) * 10) / 10, dur: 300, blocking: 250, renderStart: 290, scriptMs: 270, scriptCount: 1, scripts: ['270 ms drawFrame matchCode.js'], invokers: { '?': 1 }, forcedMs: 0, pauseMs: 0 }] });
    } finally {
      globalThis.PerformanceObserver = real;
      perfProbe.use('record', false);
      perfProbe.reset();
    }
  });
});

describe('the overlay\'s drawn size (docs/PERF_TOOLS.md, "Owner hardware checks")', () => {
  it('shows the drawn pixels and their ratio (1 / hardware scaling) beside the screen and the window', () => {
    expect(drawnLine({ width: 1600, height: 1000, scaling: 0.8 }, 2, { width: 1280, height: 800 })).toBe('drawn 1600×1000 at 1.25× (screen 2×, window 1280×800)');
    expect(drawnLine({ width: 960, height: 600, scaling: 1 / 0.75 }, 1, { width: 1280, height: 800 })).toBe('drawn 960×600 at 0.75× (screen 1×, window 1280×800)');
  });
});
