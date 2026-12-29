import { afterEach, describe, expect, it, vi } from 'vitest';
import { NullEngine } from '@babylonjs/core/Engines/nullEngine';
import { Scene } from '@babylonjs/core/scene';
import { FreeCamera } from '@babylonjs/core/Cameras/freeCamera';
import { Vector3 } from '@babylonjs/core/Maths/math.vector';
import { GPU_GROUPS, GpuTimes, MAX_OUT, gpuGroupOf } from '../src/game/gpuTimes.ts';
import { perfProbe, type FrameSample } from '../src/game/perfProbe.ts';

/** GPU-TIMES (docs/PERF_TOOLS.md, "The graphics chip's time"): the timer against a WebGL that keeps its rules. */

const ELAPSED = 0x88bf;
const DISJOINT = 0x8fbb;
/** A context whose timer answers `late` pictures after a query ended, and that refuses what WebGL refuses. */
function fakeGl(o: { ext?: boolean; ms?: number; never?: boolean } = {}) {
  const gl = {
    QUERY_RESULT_AVAILABLE: 1,
    QUERY_RESULT: 2,
    clock: 0,
    made: 0,
    begun: 0,
    deleted: 0,
    disjoint: false,
    active: null as { ended: number } | null,
    getExtension: (n: string) => (n === 'EXT_disjoint_timer_query_webgl2' && o.ext !== false ? { TIME_ELAPSED_EXT: ELAPSED, GPU_DISJOINT_EXT: DISJOINT } : null),
    createQuery: () => (gl.made++, { ended: -1 }),
    deleteQuery: () => void gl.deleted++,
    beginQuery: (t: number, q: { ended: number }) => {
      expect(t).toBe(ELAPSED);
      expect(gl.active, 'timer queries do not nest').toBeNull();
      gl.begun++;
      q.ended = -1;
      gl.active = q;
    },
    endQuery: () => {
      expect(gl.active).not.toBeNull();
      gl.active!.ended = gl.clock;
      gl.active = null;
    },
    getQueryParameter: (q: { ended: number }, what: number) => {
      const there = !o.never && q.ended >= 0 && gl.clock - q.ended >= 2;
      if (what === 1) return there;
      expect(there, 'a result asked for before it is there makes the page wait').toBe(true);
      return (o.ms ?? 8) * 1e6;
    },
    getParameter: (what: number) => {
      expect(what).toBe(DISJOINT);
      const d = gl.disjoint;
      gl.disjoint = false;
      return d;
    },
    finish: () => expect.unreachable('finish'),
    flush: () => expect.unreachable('flush'),
    readPixels: () => expect.unreachable('readPixels'),
  };
  return gl;
}

function world(gl: ReturnType<typeof fakeGl> | null) {
  const engine = new NullEngine();
  const scene = new Scene(engine);
  scene.activeCamera = new FreeCamera('c', Vector3.Zero(), scene);
  (engine as unknown as { _gl: unknown })._gl = gl;
  const watchers = () => [scene.onBeforeRenderObservable, scene.onAfterRenderObservable, scene.onBeforeDrawPhaseObservable, scene.onAfterDrawPhaseObservable, engine.onContextLostObservable].map((o) => o.observers.filter((x) => !x._willBeUnregistered).length);
  // A picture as Babylon draws it, told by its observables (the null engine's own render needs none of the fake's calls).
  const picture = () => {
    if (gl) gl.clock++;
    scene.onBeforeRenderObservable.notifyObservers(scene);
    scene.onBeforeDrawPhaseObservable.notifyObservers(scene);
    scene.onAfterDrawPhaseObservable.notifyObservers(scene);
    scene.onAfterRenderObservable.notifyObservers(scene);
  };
  return { scene, engine, picture, watchers };
}

afterEach(() => {
  vi.unstubAllGlobals();
  for (const who of [...perfProbe.users]) perfProbe.use(who, false);
  perfProbe.reset();
});

describe("the graphics chip's time", () => {
  it('is not made where the browser has no timer, and leaves the scene alone', () => {
    const w = world(fakeGl({ ext: false }));
    const before = w.watchers();
    expect(GpuTimes.make(w.scene)).toBeNull();
    expect(w.watchers()).toEqual(before);
    expect(GpuTimes.make(world(null).scene)).toBeNull();
  });

  it('times every other picture whole and the parts in turn, one query at a time, without ever waiting', () => {
    const gl = fakeGl({ ms: 12 });
    const w = world(gl);
    const t = GpuTimes.make(w.scene)!;
    const parts = GPU_GROUPS.length - 1;
    for (let i = 0; i < 2 * parts + 3; i++) w.picture();
    const s = t.take();
    expect(s.whole.n).toBeGreaterThanOrEqual(parts);
    expect(s.whole.ms / s.whole.n).toBeCloseTo(12);
    expect(s.main).toMatchObject({ n: 1, ms: 12 });
    // A part that isn't drawn in its turn cost nothing in it.
    expect(s.haze).toMatchObject({ n: 1, ms: 0 });
    expect(gl.made, 'queries are used again').toBeLessThan(6);
    expect(t.take().whole.n).toBe(0);
  });

  it('puts the page and the chip together for the same picture, whichever comes first', () => {
    for (const late of [0, 3]) {
      const w = world(fakeGl({ ms: 20 }));
      const t = GpuTimes.make(w.scene)!;
      const notes: (() => void)[] = [];
      for (let i = 0; i < 9; i++) {
        w.picture();
        if (i) notes.push(() => t.note(1000 + i, 40, 15));
        if (!late) notes.shift()?.();
      }
      if (!late) expect(t.pictures.slice(0, 3)).toEqual([[1001, 40, 15, 20], [1003, 40, 15, 20], [1005, 40, 15, 20]]);
      else expect(t.pictures, 'nothing without the page’s own figures').toEqual([]);
    }
  });

  it('drops every reading still out when the browser says the timing was disturbed', () => {
    const gl = fakeGl();
    const w = world(gl);
    const t = GpuTimes.make(w.scene)!;
    for (let i = 0; i < 2; i++) w.picture();
    gl.disjoint = true;
    w.picture();
    expect(t.disjoint).toBeGreaterThan(0);
    expect(t.take().whole.n).toBe(0);
    for (let i = 0; i < 4; i++) w.picture();
    expect(t.take().whole.n).toBeGreaterThan(0);
  });

  it('rests while paused, stops asking a browser that never answers, and is gone after dispose', () => {
    const gl = fakeGl({ never: true });
    const w = world(gl);
    const before = w.watchers();
    const t = GpuTimes.make(w.scene)!;
    t.paused = true;
    for (let i = 0; i < 5; i++) w.picture();
    expect(gl.begun).toBe(0);
    t.paused = false;
    for (let i = 0; i < 20 * MAX_OUT; i++) w.picture();
    expect(gl.begun).toBeLessThanOrEqual(MAX_OUT);
    const begun = gl.begun;
    t.dispose();
    expect(gl.deleted).toBe(gl.made);
    w.picture();
    expect(gl.begun).toBe(begun);
    expect(w.watchers()).toEqual(before);
  });

  it('leaves its queries behind when the graphics context goes', () => {
    const gl = fakeGl();
    const w = world(gl);
    const t = GpuTimes.make(w.scene)!;
    w.picture();
    w.engine.onContextLostObservable.notifyObservers(w.engine);
    const made = gl.made;
    // (The next one times a part, not drawn here; the one after it is timed whole again.)
    w.picture();
    w.picture();
    expect(gl.made).toBe(made + 1);
    t.dispose();
  });

  it('knows which part a post effect belongs to', () => {
    // (High's own, in the order it draws them: read from a match, 2026-12-28.)
    for (const [name, g] of [['highlights', 'bloom'], ['horizontal blur', 'bloom'], ['vertical blur', 'bloom'], ['bloomMerge', 'bloom'], ['imageProcessing', 'look'], ['SSAOOriginalSceneColor', 'ao'], ['ssao', 'ao'], ['BlurH', 'ao'], ['BlurV', 'ao'], ['ssaoCombine', 'ao'], ['heightFog', 'air'], ['sunRays', 'air'], ['heatHaze', 'haze'], ['fxaa', 'look']] as const) expect(gpuGroupOf(name), name).toBe(g);
  });
});

describe('a recording with it', () => {
  const page = () => {
    const target = { addEventListener: () => undefined, removeEventListener: () => undefined };
    vi.stubGlobal('document', { ...target, hidden: false, getElementsByTagName: () => [] });
    vi.stubGlobal('window', target);
    vi.stubGlobal('screen', { width: 1920, height: 1080 });
    for (const [k, v] of Object.entries({ innerWidth: 1920, innerHeight: 958, devicePixelRatio: 2, __APP_VERSION__: '0', __ASSET_VERSION__: 't' })) vi.stubGlobal(k, v);
  };
  type File = { secondFields: string[]; perSecond: number[][]; gpu: { pictures: number[][]; fields: string[] } | null; match: { weaponSet: string | null } };
  const ctx = { map: 'm', mode: 'core.tdm', players: 2, match: 'local', renderer: 'x', pos: null, server: null, shaders: 0, outsideMs: 0, weaponSet: 'chaos', inverters: { armed: 7, inView: 3 } };
  const run = async (timer: boolean) => {
    page();
    const { PerfRecorder } = await import('../src/game/perfRecorder.ts');
    const w = world(fakeGl({ ms: 21, ext: timer }));
    const rec = new PerfRecorder(() => ctx, GpuTimes.make(w.scene));
    for (let i = 0; i < 24; i++) {
      w.picture();
      perfProbe.last = { dt: 45, start: 100 + 45 * i, sim: 1, ticks: 0, batch: 0, msg: 1, js: 10, render: 8, sys: [], n: [] } as FrameSample;
      rec.noteFrame({ draws: 10, meshes: 10, casters: 1, characters: 1, effects: 0 });
    }
    const f = rec.finish() as File;
    const row = Object.fromEntries(f.secondFields.map((k, i) => [k, f.perSecond[0]![i]]));
    expect(f.perSecond[0]!.length).toBe(f.secondFields.length);
    return { f, row };
  };

  it('names the weapon set, counts the Inverters, and holds the chip’s time beside the page’s', { timeout: 60_000 }, async () => {
    const { f, row } = await run(true);
    expect(f.match.weaponSet).toBe('chaos');
    expect(row).toMatchObject({ invertersArmed: 7, invertersInView: 3, gpuMs: 21, gpuMax: 21, gpuMainMs: 21, gpuRested: 0 });
    expect(f.gpu!.fields).toEqual(['at', 'dt', 'work', 'gpu']);
    expect(f.gpu!.pictures[0]!.slice(1)).toEqual([45, 20, 21]);
  });

  it('says so where there is no timer', { timeout: 60_000 }, async () => {
    const { f, row } = await run(false);
    expect(f.gpu).toBeNull();
    expect(row).toMatchObject({ gpuPictures: -1, gpuMs: -1, gpuMainMs: -1, gpuRested: -1 });
  });
});

describe('compare.mjs reads it, and recordings without it', () => {
  it('tells all pictures from the late ones, the parts, and what timing cost', async () => {
    // @ts-expect-error a plain .mjs tool
    const { gpuOf } = await import('../../../tools/perf/compare.mjs');
    const fields = ['frameAvg', 'gpuRested', 'gpuShadowsMs', 'gpuMainMs', 'gpuHazeMs'];
    const col = (k: string) => fields.indexOf(k);
    const rows = [[30, 0, 2, 10, -1], [34, 0, 4, 20, -1], [31, 1, -1, -1, -1]];
    const g = gpuOf({ gpu: { pictures: [[0, 20, 10, 9], [20, 50, 20, 46]], disjoint: 1 } }, rows, col);
    expect(g.all).toEqual({ n: 2, dt: 35, work: 15, gpu: 27.5 });
    expect(g.late).toEqual({ n: 1, dt: 50, work: 20, gpu: 46 });
    expect(Object.fromEntries(g.parts)).toMatchObject({ 'shadow maps': 3, 'the main picture': 15, 'heat haze': null });
    expect([g.frameTimed, g.frameRested, g.disjoint]).toEqual([32, 31, 1]);
    expect(gpuOf({}, rows, col)).toBeNull();
  });
});
