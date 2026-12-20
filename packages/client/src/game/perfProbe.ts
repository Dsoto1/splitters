/**
 * Opt-in frame timing for performance runs (tools/perf96.mjs) and the F3 overlay, the match recording
 * (perfRecorder.ts) and the trace capture: where each rendered frame's time went. Off by default; when off
 * every probe is one boolean check. Turned on from the page with `window.__perf.on = true`.
 */

/**
 * The per-system split of a frame (docs/PERF_TOOLS.md). Each is a sum of `performance.now()` spans in the
 * frame; the render parts are spans inside `scene.render()`, the others inside the game frame's own JS.
 */
export const SYS = {
  /** GameView.updateAvatars: placing characters, their state machines, animation LOD, deaths. */
  avatars: 0,
  /** Babylon's clip evaluation and the after-animation aim and grip (inside render). */
  anim: 1,
  /** Skeletons' bone matrices (skinning on the CPU side, inside render). */
  skin: 2,
  /** One-shot and lasting effects (godotVfx, lastingFx), hit sparks, blood, remote muzzle flashes. */
  fx: 3,
  /** The effects physics step: ragdolls, debris, falling bodies. */
  ragdoll: 4,
  /** Prop flames (which flames are drawn this frame). */
  flames: 5,
  /** The HUD, minimap, overlay and pause menu. */
  hud: 6,
  /** Shadow maps and other render targets (the mist's depth map, reflections), inside render. */
  shadow: 7,
  /** Post-processing, inside render. */
  post: 8,
  /** The active-mesh evaluation (culling, LOD choice, world matrices), inside render, without skinning. */
  cull: 9,
  /** Of `anim`: the hands put on the guns after the clips (placing the gun, arm IK, closing the fingers; your own too). */
  hands: 10,
} as const;
export type SysName = keyof typeof SYS;
export const SYS_NAMES = Object.keys(SYS) as SysName[];
/** The spans' names in a Chrome trace (performance.measure). */
export const SYS_LABELS: Record<SysName, string> = {
  avatars: 'tt:characters (update)',
  anim: 'tt:characters (clips + aim)',
  skin: 'tt:characters (skinning)',
  fx: 'tt:effects',
  ragdoll: 'tt:ragdolls + effects physics',
  flames: 'tt:prop flames',
  hud: 'tt:hud',
  shadow: 'tt:render: shadow + depth maps',
  post: 'tt:render: post-processing',
  cull: 'tt:render: mesh evaluation',
  hands: 'tt:characters (hands on guns)',
};

/** Per-frame counts that don't depend on timing (docs/PERF_TOOLS.md). */
export const COUNT = {
  /** Characters whose clips were evaluated this frame (animation LOD skips the others). */
  animated: 0,
  /** Skeletons whose bone matrices were computed this frame. */
  skinned: 1,
  /** Ragdolls awake (moving under physics). */
  ragdolls: 2,
  /** Lasting effects drawn (fires, gas, glows). */
  lasting: 3,
  /** One-shot effects playing. */
  effects: 4,
  /** Characters let through to be built this frame (one per 16 ms; their build runs after the frame). */
  built: 5,
} as const;
export type CountName = keyof typeof COUNT;
export const COUNT_NAMES = Object.keys(COUNT) as CountName[];

export interface FrameSample {
  /**
   * The frame's interval (ms): from its start to the next frame's start, so its work and the time after it until the
   * next frame are one interval (GPT audit T01: before 2026-12-15 a frame's interval was paired with the next frame's
   * work, and a slow frame's time was put on the cheap frame after it).
   */
  dt: number;
  /** When it started (performance.now) and how long after its end the next frame started (ms: idle or other tasks). */
  start?: number;
  gap?: number;
  /** What the frame drew, as the caller handed it to endFrame (the recorder's draw counts). */
  counts?: unknown;
  /** Simulation run on this thread since the previous frame (ms): Match.step, snapshots, encoding for friends. */
  sim: number;
  /** Ticks the simulation ran on this thread since the previous frame. */
  ticks: number;
  /** Largest number of ticks one wake of the sim loop ran since the previous frame (catch-up). */
  batch: number;
  /** Handling server messages (snapshots, events) in the frame and until the next one (ms). */
  msg: number;
  /** The game frame's own JS: prediction, interpolation, visuals, HUD (ms), not counting render nor the messages
   * handled inside it (the transport's flush: counted once, in `msg`). */
  js: number;
  /** scene.render() (ms). */
  render: number;
  /** Per-system ms (SYS order). */
  sys: number[];
  /** Per-frame counts (COUNT order). */
  n: number[];
}

/** A finished trace span (Chrome trace event, microseconds from the page's time origin). */
export interface TraceSpan {
  name: string;
  ts: number;
  dur: number;
}

export const perfProbe = {
  on: false,
  /** Who wants the probe on (the overlay, a match recording, a trace): it runs while anyone does. */
  users: new Set<string>(),
  use(who: string, on: boolean): void {
    if (on) this.users.add(who);
    else this.users.delete(who);
    const was = this.on;
    this.on = this.users.size > 0;
    // Off to on: the last frame seen is from the previous time it was on (minutes ago, the last recording's end), so
    // the first frame now would measure from it (the M1 Pro recordings of 2026-12-15 opened with 99 s and 139 s "frames").
    if (this.on && !was) {
      this.lastFrame = 0;
      this.pending = null;
      // And it may come on inside a frame (the F3 overlay does: session.ts checks `on` at the frame's top, then shows
      // the overlay): that frame was never begun, so its close would measure from a stale `frameStart` (0, the
      // page's age, or the last frame before it went off). Only a begun frame is closed (PERF-F3).
      this.open = false;
    }
  },
  frames: [] as FrameSample[],
  /** Keep only this many frames (the performance overlay's rolling minute); 0 keeps them all (perf runs). */
  keep: 0,
  /** Accumulated since the last frame. */
  sim: 0,
  ticks: 0,
  batch: 0,
  msg: 0,
  lastFrame: 0,
  /** Start of the frame being measured, and its render time. */
  frameStart: 0,
  /** A frame was begun since the probe came on, and not closed yet: only that frame is closed and recorded. */
  open: false,
  render: 0,
  /** This frame's per-system ms and counts so far. */
  sys: new Array<number>(SYS_NAMES.length).fill(0),
  n: new Array<number>(COUNT_NAMES.length).fill(0),
  /**
   * Trace capture: while set, every span is also a `performance.measure` (named SYS_LABELS, seen in a
   * Chrome DevTools Performance recording) and kept in `spans` for the JSON export.
   */
  trace: false,
  spans: [] as TraceSpan[],
  /** A span of system `i` that began at `t0` (performance.now) ends now. Returns now. */
  add(i: number, t0: number): number {
    const t = performance.now();
    this.sys[i]! += t - t0;
    if (this.trace) this.mark(SYS_LABELS[SYS_NAMES[i]!], t0, t);
    return t;
  },
  /** A traced span by name (frames, render, net): a measure in the trace only. */
  mark(name: string, t0: number, t1: number): void {
    try {
      performance.measure(name, { start: t0, end: t1 });
    } catch {
      // Older browsers without measure options: the JSON export still has it.
    }
    if (this.spans.length < 400_000) this.spans.push({ name, ts: Math.round(t0 * 1000), dur: Math.max(1, Math.round((t1 - t0) * 1000)) });
  },
  /** The sim loop ran `ticks` ticks taking `ms` (this thread). */
  addSim(ms: number, ticks: number): void {
    this.sim += ms;
    this.ticks += ticks;
    this.batch = Math.max(this.batch, ticks);
  },
  /** The frame measured last, closed when the next one starts (its interval runs to that start). */
  pending: null as FrameSample | null,
  beginFrame(now: number): void {
    const p = this.pending;
    if (p) {
      // The frame before closes now: start to start, its own work plus what ran after it (sim ticks, messages).
      p.dt = now - p.start!;
      // (`gap` held the frame's end until now.)
      p.gap = Math.max(0, now - p.gap!);
      p.sim += this.sim;
      p.ticks += this.ticks;
      p.batch = Math.max(p.batch, this.batch);
      p.msg += this.msg;
      if (p.dt > 0) {
        this.frames.push(p);
        this.last = p;
      }
      this.pending = null;
      // Trimmed in batches: splicing a long array every frame was a copy of the whole minute per frame.
      if (this.keep && this.frames.length > this.keep + 600) this.frames.splice(0, this.frames.length - this.keep);
    }
    // (With no frame open, whatever was counted before it belongs to no interval: the probe just came on.)
    this.sim = this.ticks = this.batch = this.msg = 0;
    this.frameStart = now;
    this.render = 0;
    this.open = true;
  },
  endFrame(end: number, counts?: unknown): void {
    if (!this.open) {
      // The probe came on inside this frame: none of it was measured from its start. Drop what it counted.
      this.sim = this.ticks = this.batch = this.msg = 0;
      this.render = 0;
      this.sys.fill(0);
      this.n.fill(0);
      return;
    }
    this.open = false;
    const total = end - this.frameStart;
    if (this.trace) {
      this.mark('tt:frame', this.frameStart, end);
      this.mark('tt:render', end - this.render, end);
    }
    this.lastFrame = this.frameStart;
    // Messages handled inside the frame (the transport's flush) are its net in, not its own JS.
    this.pending = { dt: 0, start: this.frameStart, gap: end, sim: this.sim, ticks: this.ticks, batch: this.batch, msg: this.msg, js: Math.max(0, total - this.render - this.msg), render: this.render, sys: this.sys.slice(), n: this.n.slice(), ...(counts !== undefined ? { counts } : {}) };
    this.sim = this.ticks = this.batch = this.msg = 0;
    this.sys.fill(0);
    this.n.fill(0);
  },
  /** The frame just finished (the match recording reads it). */
  last: null as FrameSample | null,
  reset(): void {
    this.frames = [];
    this.sim = this.ticks = this.batch = this.msg = 0;
    this.sys.fill(0);
    this.n.fill(0);
    this.lastFrame = 0;
    this.pending = null;
    this.open = false;
  },
};

/** A run of frames summed up for a benchmark (tools/perf/client-perf.mjs `PERF_SEATS`): frame-time percentiles and lows. */
export interface FrameStats {
  frames: number;
  /** Frame interval (ms): mean, median, 95th and 99th percentile, longest. */
  mean: number;
  median: number;
  p95: number;
  p99: number;
  max: number;
  /** The 1 % low: the frame rate of the slowest 1 % of frames (their mean interval), as benchmark tools quote it. */
  low1: number;
  /** Frames longer than 50 ms (a visible hitch on any machine), and longer than twice the median (this machine's own hitches). */
  over50: number;
  overTwice: number;
  /** Means of the game frame's own JS and of render (ms). */
  js: number;
  render: number;
}

/** Percentiles and lows of `frames` (nothing per frame: called once, when a run is read). */
export function frameStats(frames: readonly FrameSample[]): FrameStats {
  const dts = frames.map((f) => f.dt).sort((a, b) => a - b);
  const n = dts.length;
  const at = (q: number): number => (n ? dts[Math.min(n - 1, Math.floor(q * n))]! : 0);
  const mean = (xs: readonly number[]): number => (xs.length ? xs.reduce((a, x) => a + x, 0) / xs.length : 0);
  const worst = dts.slice(n - Math.max(1, Math.ceil(n * 0.01)));
  const median = at(0.5);
  return {
    frames: n,
    mean: mean(dts),
    median,
    p95: at(0.95),
    p99: at(0.99),
    max: n ? dts[n - 1]! : 0,
    low1: n ? 1000 / mean(worst) : 0,
    over50: dts.filter((d) => d > 50).length,
    overTwice: dts.filter((d) => d > 2 * median).length,
    js: mean(frames.map((f) => f.js)),
    render: mean(frames.map((f) => f.render)),
  };
}

(globalThis as unknown as { __perf: typeof perfProbe }).__perf = perfProbe;
(globalThis as unknown as { __perfStats: typeof frameStats }).__perfStats = frameStats;

export { netProbe } from './netProbe.ts';
