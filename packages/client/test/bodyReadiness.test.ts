import { afterEach, describe, expect, it, vi } from 'vitest';
import { perfProbe, type FrameSample } from '../src/game/perfProbe.ts';
import { readBodies } from '../src/game/bodyReadiness.ts';
// @ts-expect-error a plain .mjs tool
import { summarise } from '../../../tools/perf/compare.mjs';

// Body readiness in the perf recorder (GPT MASTER.md "Safari on Mac", next check; docs/perf/2026-12-19-time-to-body.md):
// how many characters stand as a capsule, how many of those are on screen, the oldest one's age, the uploads waiting,
// and whether the loading gate's warm-up finished before play. Recording only.

const frame = (dt: number): FrameSample => ({ dt, sim: 0, ticks: 0, batch: 0, msg: 0, js: dt * 0.5, render: dt * 0.3, sys: [], n: [] });
const page = () => {
  vi.stubGlobal('document', { hidden: false, addEventListener: () => {}, removeEventListener: () => {}, getElementsByTagName: () => [] });
  vi.stubGlobal('window', { addEventListener: () => {}, removeEventListener: () => {} });
  vi.stubGlobal('screen', { width: 640, height: 360 });
  vi.stubGlobal('innerWidth', 640);
  vi.stubGlobal('innerHeight', 360);
  vi.stubGlobal('devicePixelRatio', 1);
  vi.stubGlobal('__APP_VERSION__', '0.0.0');
  vi.stubGlobal('__ASSET_VERSION__', 'test');
};
afterEach(() => {
  vi.unstubAllGlobals();
  for (const who of [...perfProbe.users]) perfProbe.use(who, false);
  perfProbe.reset();
});

const ctx = { map: 'st_johns', mode: 'core.tdm', players: 64, match: 'local', renderer: 'WebGL2', pos: null, server: null, shaders: 0, outsideMs: 0 };

describe('the body readiness reading (bodyReadiness.ts readBodies)', () => {
  const on = { isEnabled: () => true };
  const off = { isEnabled: () => false };
  it('counts the characters standing as a capsule, those on screen and the oldest one\'s age; bodies and hidden ones are not capsules', () => {
    const avatars = [
      { standAt: 1_000, placeholder: on, root: on, anim: undefined, seen: true }, // a capsule on screen, 9 s old
      { standAt: 6_000, placeholder: on, root: on, anim: undefined, seen: false }, // a capsule off screen
      { standAt: 2_000, placeholder: off, root: on, anim: {}, seen: true }, // its body arrived
      { standAt: 500, placeholder: on, root: off, anim: undefined, seen: true }, // culled or parked: not drawn
    ];
    expect(readBodies(avatars, 10_000, (a) => a.seen, 41)).toEqual({ standing: 2, inView: 1, oldestMs: 9_000, uploadsWaiting: 41 });
  });

  it('reads none standing as an age of 0', () => {
    expect(readBodies([], 10_000, () => true, 0)).toEqual({ standing: 0, inView: 0, oldestMs: 0, uploadsWaiting: 0 });
  });
});

describe('the recorder keeps body readiness per second, and the warm-up against play', () => {
  it('puts capsules, those on screen, the oldest age and the uploads waiting behind the messages in each row', { timeout: 60_000 }, async () => {
    page();
    const { PerfRecorder } = await import('../src/game/perfRecorder.ts');
    const rec = new PerfRecorder(() => ({ ...ctx, bodies: { standing: 12, inView: 5, oldestMs: 3_456.7, uploadsWaiting: 41 }, warmUp: { ms: 9_100, beforePlay: false, afterPlayMs: 2_300 } }));
    perfProbe.last = frame(60);
    rec.noteFrame({ draws: 1, meshes: 1, casters: 0, characters: 12, effects: 0 });
    const out = rec.finish() as { secondFields: string[]; perSecond: number[][]; warmUp: unknown };
    const f = out.secondFields;
    // Appended: the fields before them keep their places (and what came later stands behind them).
    const at = f.indexOf('msgAgeMaxSeat') + 1;
    expect(f.slice(at, at + 4)).toEqual(['capsules', 'capsulesInView', 'capsuleOldestMs', 'uploadsWaiting']);
    const row = out.perSecond.at(-1)!;
    expect(row.length).toBe(f.length);
    expect(row.slice(at, at + 4)).toEqual([12, 5, 3_457, 41]);
    expect(out.warmUp).toEqual({ ms: 9_100, beforePlay: false, afterPlayMs: 2_300 });
  });

  it('writes -1 where the session gives no reading (a match without one) and null for the warm-up', { timeout: 60_000 }, async () => {
    page();
    const { PerfRecorder } = await import('../src/game/perfRecorder.ts');
    const rec = new PerfRecorder(() => ctx);
    perfProbe.last = frame(20);
    rec.noteFrame({ draws: 1, meshes: 1, casters: 0, characters: 0, effects: 0 });
    const out = rec.finish() as { secondFields: string[]; perSecond: number[][]; warmUp: unknown };
    const at = out.secondFields.indexOf('capsules');
    expect(out.perSecond.at(-1)!.slice(at, at + 4)).toEqual([-1, -1, -1, -1]);
    expect(out.warmUp).toBeNull();
  });
});

describe('compare.mjs reads body readiness, and recordings without it', () => {
  const base = { format: 'tiletrigger-perf-recording', version: 1, seconds: 2, frames: 30, hitchCount: 0, buckets: [10, 100], histograms: {}, hitches: [], match: { map: 'St. Jasper\'s' } };
  it('summarises the capsules: the most standing and on screen, the oldest, seconds with one on screen, the uploads waiting, the warm-up', () => {
    const rec = {
      ...base,
      secondFields: ['t', 'frames', 'frameAvg', 'frameP95', 'frameMax', 'capsules', 'capsulesInView', 'capsuleOldestMs', 'uploadsWaiting'],
      perSecond: [
        [1, 15, 60, 80, 90, 30, 12, 1_000, 80],
        [2, 15, 60, 80, 90, 4, 0, 2_000, 10],
      ],
      warmUp: { ms: 9_100, beforePlay: false, afterPlayMs: 2_300 },
    };
    expect(summarise(rec).bodies).toEqual({ capsulesMost: 30, inViewMost: 12, oldestMs: 2_000, secondsInView: 1, uploadsWaitingMost: 80, warmUp: { ms: 9_100, beforePlay: false, afterPlayMs: 2_300 } });
  });

  it('gives null for a recording made before the fields', () => {
    const rec = { ...base, secondFields: ['t', 'frames', 'frameAvg', 'frameP95', 'frameMax'], perSecond: [[1, 15, 60, 80, 90]] };
    expect(summarise(rec).bodies).toBeNull();
  });
});
