import type { Scene } from '@babylonjs/core/scene';
import type { Observable, Observer } from '@babylonjs/core/Misc/observable';
import type { PostProcess } from '@babylonjs/core/PostProcesses/postProcess';
import type { RenderTargetTexture } from '@babylonjs/core/Materials/Textures/renderTargetTexture';

/**
 * The graphics chip's own time while a match is recorded (GPU-TIMES; docs/PERF_TOOLS.md, "The graphics chip's time"): the
 * whole picture, and each group of its passes. The page's clock only sees how long a picture took to hand over; whether the
 * wait after it is the chip still drawing or the browser is told by this (the owner's St. Jasper's recording of 2026-12-27).
 *
 * WebGL's timer queries (EXT_disjoint_timer_query_webgl2) can't nest, so every other picture is timed whole and the ones
 * between time one group each, in turn. A query's result is asked for in later pictures, only whether it is there yet:
 * nothing here waits for the chip (no `finish`, no read back). A reading the browser marks as disturbed (disjoint) is
 * dropped with all that were still out. One second in five nothing is timed (PerfRecorder), so a recording shows by itself
 * whether timing made the pictures longer. Made only while recording; without the extension it isn't made at all.
 */

/** What is timed: `whole` the picture from its first pass to its last, then its parts in turn. */
export const GPU_GROUPS = ['whole', 'shadows', 'depth', 'targets', 'main', 'ao', 'bloom', 'air', 'haze', 'look'] as const;
export type GpuGroup = (typeof GPU_GROUPS)[number];
const PARTS = GPU_GROUPS.slice(1);

/** At most this many queries out at once: a browser that never answers isn't asked for ever. */
export const MAX_OUT = 64;
/** Pictures timed whole that are kept one by one (a ten-minute match's second half goes only into the seconds). */
const MAX_PICTURES = 6000;

/** The part a post effect belongs to, by its name. */
export function gpuGroupOf(name: string): GpuGroup {
  // (`BlurH` and `BlurV` are the ambient occlusion's own; bloom's are `horizontal blur` and `vertical blur`.)
  if (/ssao|^Blur[HV]$/i.test(name)) return 'ao';
  if (/bloom|highlights|HDRBlur|horizontal blur|vertical blur/i.test(name)) return 'bloom';
  if (/heatHaze/i.test(name)) return 'haze';
  if (/fog|sunRays|scatter/i.test(name)) return 'air';
  return 'look';
}

interface TimerExt {
  TIME_ELAPSED_EXT: number;
  GPU_DISJOINT_EXT: number;
}

/** A picture that was timed: its queries out, and what they came to. */
interface Picture {
  group: GpuGroup;
  out: number;
  /** Drawn to its end (its last query was asked). */
  done: boolean;
  /** Its reading is in (`count`). */
  counted: boolean;
  ns: number;
  /** The page's figures for it (PerfRecorder): when, how long until the next one, the game's own work in it. */
  at: number;
  dt: number;
  work: number;
}

/** A second's figures: how many pictures each group was timed in, the sum and the most (ms). */
type Sums = Record<GpuGroup, { n: number; ms: number; most: number }>;
const empty = (): Sums => Object.fromEntries(GPU_GROUPS.map((g) => [g, { n: 0, ms: 0, most: 0 }])) as Sums;

export class GpuTimes {
  /** Not timed while set (the recorder's second in five). */
  paused = false;
  /** Every picture timed whole, no parts (the comparison of passes: compareRun.ts). */
  wholeOnly = false;
  /** Told of each picture timed whole, once both its readings are in (`pictures`' four figures). */
  onPicture: ((at: number, dt: number, work: number, gpu: number) => void) | null = null;
  /** Readings dropped because the browser marked them as disturbed. */
  disjoint = 0;
  /** Pictures timed whole: [when (ms, the page's clock), until the next picture, the game's own work, the chip's time]. */
  readonly pictures: [number, number, number, number][] = [];

  private readonly out: { q: WebGLQuery; p: Picture }[] = [];
  private readonly spare: WebGLQuery[] = [];
  private open: WebGLQuery | null = null;
  private picture: Picture | null = null;
  /** The picture before, for the recorder's figures: it knows a picture's length once the next one has started. */
  private last: Picture | null = null;
  private turn = 0;
  private sums = empty();
  private readonly off: (() => void)[] = [];
  private readonly seen = new WeakSet<object>();

  /** The timer, or null where the browser has none (or the renderer isn't WebGL 2). */
  static make(scene: Scene): GpuTimes | null {
    const gl = (scene.getEngine() as unknown as { _gl?: WebGL2RenderingContext })._gl;
    if (!gl || typeof gl.createQuery !== 'function') return null;
    const ext = gl.getExtension('EXT_disjoint_timer_query_webgl2') as TimerExt | null;
    return ext ? new GpuTimes(scene, gl, ext) : null;
  }

  private constructor(
    private readonly scene: Scene,
    private readonly gl: WebGL2RenderingContext,
    private readonly ext: TimerExt,
  ) {
    // (First of all at the picture's start, last at its end: what other parts of the game draw there is inside.)
    this.on(scene.onBeforeRenderObservable, () => this.start(), true);
    this.on(scene.onAfterRenderObservable, () => this.finish());
    this.on(scene.onBeforeDrawPhaseObservable, () => this.begin('main'));
    this.on(scene.onAfterDrawPhaseObservable, () => this.end('main'));
    const lost = scene.getEngine().onContextLostObservable.add(() => this.forget());
    this.off.push(() => scene.getEngine().onContextLostObservable.remove(lost));
  }

  private on<T>(o: Observable<T>, f: () => void, first = false): void {
    const x: Observer<T> | null = o.add(f, undefined, first);
    this.off.push(() => o.remove(x));
  }

  /** The passes there are now (High's come and go with the settings and the heat haze). */
  private watch(): void {
    const target = (t: RenderTargetTexture | null | undefined, g: GpuGroup) => {
      if (!t || this.seen.has(t)) return;
      this.seen.add(t);
      this.on(t.onBeforeBindObservable, () => this.begin(g));
      this.on(t.onAfterUnbindObservable, () => this.end(g));
    };
    for (const l of this.scene.lights) for (const s of l.getShadowGenerators()?.values() ?? []) target(s.getShadowMap(), 'shadows');
    const depths = (this.scene as unknown as { _depthRenderer?: Record<string, { getDepthMap(): RenderTargetTexture }> })._depthRenderer;
    for (const k in depths) target(depths[k]?.getDepthMap(), 'depth');
    for (const t of this.scene.customRenderTargets) target(t, 'targets');
    for (const c of this.scene.activeCameras?.length ? this.scene.activeCameras : [this.scene.activeCamera]) {
      if (!c) continue;
      for (const t of c.customRenderTargets) target(t, 'targets');
      for (const p of c._postProcesses as (PostProcess | null)[]) {
        // (The sun's shafts carry their own half-size picture of what stands before the sun.)
        target((p as unknown as { getPass?: () => RenderTargetTexture } | null)?.getPass?.(), 'targets');
        if (!p || this.seen.has(p)) continue;
        this.seen.add(p);
        const g = gpuGroupOf(p.name);
        this.on(p.onBeforeRenderObservable, () => this.begin(g));
        this.on(p.onAfterRenderObservable, () => this.end(g));
      }
    }
  }

  private start(): void {
    this.collect();
    // (A picture that stopped half way, an error in a pass: its query is closed, its reading left out.)
    if (this.open) this.close();
    this.last = this.picture;
    this.picture = null;
    if (this.paused || this.out.length >= MAX_OUT) return;
    this.watch();
    const turn = this.turn++;
    this.picture = { group: turn % 2 && !this.wholeOnly ? PARTS[(turn >> 1) % PARTS.length]! : 'whole', out: 0, done: false, counted: false, ns: 0, at: 0, dt: 0, work: 0 };
    this.begin('whole');
  }

  private begin(g: GpuGroup): void {
    const p = this.picture;
    if (!p || p.group !== g || this.open) return;
    const q = this.spare.pop() ?? this.gl.createQuery();
    if (!q) return;
    this.gl.beginQuery(this.ext.TIME_ELAPSED_EXT, q);
    this.open = q;
    p.out++;
    this.out.push({ q, p });
  }

  private end(g: GpuGroup): void {
    if (this.open && this.picture?.group === g) this.close();
  }

  private close(): void {
    this.gl.endQuery(this.ext.TIME_ELAPSED_EXT);
    this.open = null;
  }

  private finish(): void {
    this.end('whole');
    const p = this.picture;
    if (!p) return;
    // (A pass whose end wasn't told.)
    if (this.open) this.close();
    p.done = true;
    // A part that wasn't drawn in its turn cost nothing in it.
    if (!p.out) this.count(p);
  }

  /** The answers that have come, oldest first: they come in order, so the first that hasn't ends the look. */
  private collect(): void {
    const { gl, ext, out } = this;
    let n = 0;
    while (n < out.length && out[n]!.q !== this.open && gl.getQueryParameter(out[n]!.q, gl.QUERY_RESULT_AVAILABLE)) n++;
    if (!n) return;
    if (gl.getParameter(ext.GPU_DISJOINT_EXT)) {
      for (const x of out) if (x.p.ns >= 0) (x.p.ns = -1), this.disjoint++;
    }
    for (const { q, p } of out.splice(0, n)) {
      if (p.ns >= 0) p.ns += gl.getQueryParameter(q, gl.QUERY_RESULT) as number;
      p.out--;
      this.spare.push(q);
      if (!p.out && p.done && p.ns >= 0) this.count(p);
    }
  }

  private count(p: Picture): void {
    const ms = p.ns / 1e6;
    const s = this.sums[p.group];
    s.n++;
    s.ms += ms;
    s.most = Math.max(s.most, ms);
    p.counted = true;
    this.pair(p);
  }

  /** A picture timed whole goes into the list once both its readings are in: the chip's and the page's, in either order. */
  private pair(p: Picture): void {
    if (p.group !== 'whole' || !p.counted || p.dt <= 0) return;
    if (this.pictures.length < MAX_PICTURES) this.pictures.push([p.at, p.dt, p.work, p.ns / 1e6]);
    this.onPicture?.(p.at, p.dt, p.work, p.ns / 1e6);
  }

  /** The page's figures for the picture before this one (perfProbe closes a picture as the next one starts). */
  note(at: number, dt: number, work: number): void {
    const p = this.last;
    if (!p) return;
    this.last = null;
    Object.assign(p, { at, dt, work });
    this.pair(p);
  }

  /** The figures since the last call. */
  take(): Sums {
    const s = this.sums;
    this.sums = empty();
    return s;
  }

  /** The graphics context went: its queries with it. */
  private forget(): void {
    this.out.length = this.spare.length = 0;
    this.open = this.picture = this.last = null;
  }

  dispose(): void {
    if (this.open) this.close();
    for (const f of this.off) f();
    this.off.length = 0;
    for (const { q } of this.out) this.gl.deleteQuery(q);
    for (const q of this.spare) this.gl.deleteQuery(q);
    this.forget();
  }
}
