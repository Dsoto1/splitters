import { COUNT_NAMES, perfProbe, type FrameSample } from './perfProbe.ts';
import { governor } from './frameGovernor.ts';
import { perfOffList } from './perfSwitches.ts';
import { HITCH_MS, SPLIT_KEYS, avg, frameCounts, frameSplit, pct, gpuName, type DrawCounts, type FrameSplit } from './perfOverlay.ts';
import { currentFrameCap, loadGraphicsQuality, loadRenderScale } from './graphicsSettings.ts';
import type { ServerStats } from '@tiletrigger/shared';
import { memorySample, memorySnapshots, type MemorySample } from '../memoryReadout.ts';
import { TOLL_MS, TOLL_SECONDS, tabSlowingTold } from './tabToll.ts';
import { snapshotTotals } from './snapshotMerge.ts';
import { poseReportCount, poseReports } from './poseCheck.ts';
import { takeDeliveryAge } from './deliveryAge.ts';
import type { SoundDelay } from '../audio/audio.ts';
import type { BodyReadiness } from './bodyReadiness.ts';
import { GPU_GROUPS, type GpuTimes } from './gpuTimes.ts';
import { SHADERS_NAMED_MAX, type ShaderBuilt } from './shaderNames.ts';

/**
 * Level 2 of the performance tools (docs/PERF_TOOLS.md): a whole match recorded while "Record performance" is
 * on (Pause → Settings), saved as one compact JSON file through a plain browser download (nothing is uploaded:
 * the owner sends it on by hand). Each second: the per-system split (average and slowest frame), frame times,
 * what was drawn and the counts; each frame over HITCH_MS: a snapshot of where the player was and what was in
 * view. `tools/perf/compare.mjs` summarises one recording or compares two.
 */

/** Recording file format (compare.mjs reads it). */
export const RECORDING_FORMAT = 'tiletrigger-perf-recording';
export const RECORDING_VERSION = 1;
/** Frame-time histogram bucket edges (ms) per system, for p95s over the whole match without keeping every frame. */
export const BUCKETS = [0.1, 0.25, 0.5, 0.75, 1, 1.5, 2, 3, 4, 5, 6, 8, 10, 12, 15, 20, 25, 30, 40, 50, 75, 100, 150, 250, 500, 1000];
/** At most this many hitch snapshots (the rest are counted): a ten-minute match of hitches stays a small file. */
const MAX_HITCHES = 2000;

/** What the session tells the recording about the moment (a hitch's snapshot, the header). */
export interface RecorderContext {
  map: string;
  mode: string;
  players: number;
  match: string;
  renderer: string;
  /** The player's (or the camera's) position. */
  pos: [number, number, number] | null;
  /** The latest server figures, when the match runs on a server (a dedicated host). */
  server: ServerStats | null;
  /** Shader programs built so far (new ones mid-match are first-sight stalls). */
  shaders: number;
  /** The last second's time outside our script, ms a frame on late frames (tabToll.ts). */
  outsideMs: number;
  /** Players on this screen (split screen's seats; 1 alone). */
  seats?: number;
  /** The canvas's drawing size (px) and the engine's hardware scaling level (render scale: 1 full, 2 half). */
  renderSize?: [number, number];
  scaling?: number;
  /** The weapon set in play (sim/weaponSets.ts; null: the mode's own weapons). */
  weaponSet?: string | null;
  /** Gravity Inverters lying armed now, and those of them the camera can see (walls not asked). */
  inverters?: { armed: number; inView: number } | null;
  /** Whether the browser offers GPU timer queries (EXT_disjoint_timer_query_webgl2): GPU time could be measured. */
  gpuTimer?: boolean;
  /**
   * Whether the engine draws with uniform buffers (Babylon's supportsUniformBuffers: off where it turns them off, Chrome on
   * macOS among them): the shaders' uniform path differs (SAF-UBO).
   */
  ubo?: boolean;
  /** How late the browser says sound comes out (audio.ts `delay`; null: no sound started). */
  sound?: SoundDelay | null;
  /** Whether the performance display (F3) is up now: it costs time in the pictures it counts, in `hud`. */
  overlay?: boolean;
  /** Each seat's unacknowledged inputs now (prediction.ts pendingCount). */
  pending?: number[];
  /**
   * The match's own count of people and bots (the host's last stats: match.combatants() by kind), not the avatars drawn
   * (`players` is avatars + 1, which missed both ways: GPT's M1-BASELINE, docs/perf/2026-12-15-gpt-m1-review.md).
   */
  roster?: { humans: number; bots: number } | null;
  /** The rules' team sizes (teams' players including bots), when the mode has teams. */
  teamSizes?: number[] | null;
  /** High's multisampling: what was chosen and what the pipeline holds now (atmosphere.ts; 1: none, FXAA). */
  samples?: { chosen: number; pipeline: number } | null;
  /** Characters standing as a capsule, those on screen, the oldest one's age and the uploads waiting (bodyReadiness.ts). */
  bodies?: BodyReadiness | null;
  /** The shader programs built since the last read, named (shaderNames.ts; view.newShaders), marking them in `seen`. */
  newShaders?: ((seen: Set<string>, t: number) => ShaderBuilt[]) | null;
  /**
   * The loading gate's warm-up: how long it took (ms), whether it finished before play started (null: not yet known)
   * and how long after play it finished (ms; 0 before).
   */
  warmUp?: { ms: number | null; beforePlay: boolean | null; afterPlayMs: number | null } | null;
}

/** The memory readout's figures in each second's row (fix 3a), in order. */
const MEMORY_FIELDS = ['heapMB', 'heapTotalMB', 'scenes', 'meshes', 'materials', 'geometries', 'textures', 'gpuTextures', 'gpuTextureMB', 'renderTargets', 'skeletons', 'domNodes', 'workers'] as const satisfies readonly (keyof MemorySample)[];
/**
 * Their names in the row: the memory readout's `meshes` (every mesh alive in the scene) is `meshesAlive`, apart from
 * the row's own `meshes` (the meshes drawn). Recordings before 2026-12-15 named both `meshes` (compare.mjs reads both).
 */
const MEMORY_NAMES = MEMORY_FIELDS.map((k) => (k === 'meshes' ? 'meshesAlive' : k));
/** Cameras counted on their own in each second's row (split screen's seats; more are left out). */
const CAMERAS = 4;

/** A timed part's name in the row: `gpuMs` the whole picture, `gpuShadowsMs` … its parts. */
function gpuField(g: string): string {
  return g === 'whole' ? 'gpuMs' : `gpu${g[0]!.toUpperCase()}${g.slice(1)}Ms`;
}

/** The per-second row's fields, in order (the file names them once). */
const SECOND_FIELDS = [
  't',
  'frames',
  'frameAvg',
  'frameP95',
  'frameMax',
  ...SPLIT_KEYS.map((k) => `${k}Avg`),
  ...SPLIT_KEYS.map((k) => `${k}Max`),
  'draws',
  'meshes',
  'casters',
  'characters',
  'effectsDrawn',
  ...COUNT_NAMES,
  'shadersNew',
  'serverTickAvg',
  'serverTickMax',
  'outsideMs',
  ...MEMORY_NAMES,
  // The frame governor's level at the second's end (frameGovernor.ts; 0 nothing cut, 1 every knob at its most).
  'governLevel',
  // From 2026-12-15 (appended: earlier fields keep their places). Each camera's draws and active meshes (-1: no such
  // camera; the first's draws include the shadow maps), the seats on the screen,
  ...Array.from({ length: CAMERAS }, (_, i) => `drawsCam${i + 1}`),
  ...Array.from({ length: CAMERAS }, (_, i) => `meshesCam${i + 1}`),
  'seats',
  // the snapshots merged that second, the most in one delivery, deliveries over a second behind (snapshotMerge.ts),
  // the ms spent merging, the most unacknowledged inputs of any seat at the second's end,
  'snapMerged',
  'snapMost',
  'snapLate',
  'snapMergeMs',
  'pendingMax',
  // the browser's long tasks (ms) and long animation frames' blocking time (ms) that second, the time the tab was hidden
  // (ms) and its visibility and focus changes, and pose-check reports written that second (poseCheck.ts).
  'longTaskMs',
  'blockingMs',
  'hiddenMs',
  'visChanges',
  'focusChanges',
  'poseReports',
  // From 2026-12-15, T01b/T04/N11 (docs/perf/2026-12-15-gpt-m1-review.md): the match's own people and bots (the
  // host's count; -1 unknown), the number of the second's first frame (frames count from the recording's start; a
  // hitch says its own `frame`),
  'humans',
  'bots',
  'frameFrom',
  // and the match worker's messages handled that second: how many, their average and oldest age (ms from the worker
  // posting to the page handling it), and the oldest's kind (0 snapshot, 1 the other seats', 2 other), tick and seat.
  'msgs',
  'msgAgeAvg',
  'msgAgeMax',
  'msgAgeMaxKind',
  'msgAgeMaxTick',
  'msgAgeMaxSeat',
  // From 2026-12-19 (GPT MASTER.md "Safari on Mac"): characters standing as a capsule at the second's end, those on
  // screen, the oldest one's age (ms) and the uploads waiting for a frame (bodyReadiness.ts; -1: not read).
  'capsules',
  'capsulesInView',
  'capsuleOldestMs',
  'uploadsWaiting',
  // From 2026-12-27 (GPU-TIMES, gpuTimes.ts): the graphics chip's own time (ms; -1: not read that second): how many pictures
  // were timed whole, their average and the longest, then each part's average over the pictures it was timed in, and
  // whether timing rested that second (1). Then the Gravity Inverters lying armed and those in the camera's view.
  'gpuPictures',
  ...GPU_GROUPS.map(gpuField),
  'gpuMax',
  'gpuRested',
  'invertersArmed',
  'invertersInView',
];

/** Timing the graphics chip rests one second in this many: those seconds' frame times beside the others' show what timing costs. */
export const GPU_REST_EVERY = 5;

const round = (x: number, d = 2) => Math.round(x * 10 ** d) / 10 ** d;

/** A long task or long animation frame the browser reported (its own timing, ms on the page's clock). */
interface MainBlock {
  start: number;
  dur: number;
  /** Long animation frames: how long the main thread was blocked, its scripts (the longest), and when rendering began. */
  blocking?: number;
  scriptMs?: number;
  scriptCount?: number;
  scripts?: string[];
  render?: number;
  /** When style and layout began (ms into the frame), its scripts by kind (invoker type → count), their forced layout and pauses (ms). */
  style?: number;
  invokers?: Record<string, number>;
  forcedMs?: number;
  pauseMs?: number;
}

/**
 * The main thread's own record of what blocked it (round 4 of docs/PERF_96.md): long tasks (over 50 ms) and long
 * animation frames, kept for the last few seconds so a hitch can say whether its time outside the game's spans was
 * the main thread busy (a garbage collection, a long script, the browser's own work) or the main thread waiting (the
 * GPU, the compositor). A Market Town mass death's 60-140 ms frames were all "outside" and the recording couldn't say
 * which.
 *
 * The browser reports a long task or a long frame only once it has ended, after the frame that asks: a hitch reads them
 * later (`PerfRecorder`'s `settle`). Read at once, as until 2026-12-03, every hitch said "longTasks 0, frames []".
 */
export function watchMainThread(keepMs = 5000): { blocks: (from: number, to: number) => MainBlock[]; flush: () => void; stop: () => void } {
  const seen: MainBlock[] = [];
  const observers: PerformanceObserver[] = [];
  const keep = () => {
    const old = performance.now() - keepMs;
    while (seen.length && seen[0]!.start + seen[0]!.dur < old) seen.shift();
  };
  const take: (() => void)[] = [];
  const watch = (type: string, f: (e: PerformanceEntry) => MainBlock) => {
    try {
      const add = (entries: PerformanceEntryList) => {
        if (!entries.length) return;
        for (const e of entries) seen.push(f(e));
        seen.sort((a, b) => a.start - b.start);
        keep();
      };
      const o = new PerformanceObserver((list) => add(list.getEntries()));
      o.observe({ type, buffered: false });
      observers.push(o);
      take.push(() => add(o.takeRecords()));
    } catch {
      // Not in this browser (Safari, Firefox have neither): hitches go without it.
    }
  };
  watch('longtask', (e) => ({ start: e.startTime, dur: e.duration }));
  watch('long-animation-frame', (e) => {
    const l = e as PerformanceEntry & { blockingDuration?: number; renderStart?: number; styleAndLayoutStart?: number; scripts?: { duration: number; invoker?: string; invokerType?: string; sourceFunctionName?: string; sourceURL?: string; forcedStyleAndLayoutDuration?: number; pauseDuration?: number }[] };
    const invokers: Record<string, number> = {};
    for (const x of l.scripts ?? []) invokers[x.invokerType ?? '?'] = (invokers[x.invokerType ?? '?'] ?? 0) + 1;
    const all = l.scripts ?? [];
    const scripts = [...all].sort((a, b) => b.duration - a.duration).slice(0, 3);
    return {
      start: e.startTime,
      dur: e.duration,
      blocking: round(l.blockingDuration ?? 0, 1),
      // Every script the browser listed (it lists those over 5 ms), not only the three longest named below.
      scriptMs: round(all.reduce((t, x) => t + x.duration, 0), 1),
      scriptCount: all.length,
      scripts: scripts.map((x) => `${round(x.duration, 0)} ms ${x.sourceFunctionName || x.invoker || '?'} ${(x.sourceURL ?? '').split('/').pop() ?? ''}`.trim()),
      ...(l.renderStart ? { render: round(l.renderStart - e.startTime, 1) } : {}),
      ...(l.styleAndLayoutStart ? { style: round(l.styleAndLayoutStart - e.startTime, 1) } : {}),
      invokers,
      forcedMs: round(all.reduce((t, x) => t + (x.forcedStyleAndLayoutDuration ?? 0), 0), 1),
      pauseMs: round(all.reduce((t, x) => t + (x.pauseDuration ?? 0), 0), 1),
    };
  });
  return {
    blocks: (from, to) => seen.filter((b) => b.start < to && b.start + b.dur > from),
    /** Entries the browser has queued but not yet delivered, taken in now. */
    flush: () => take.forEach((t) => t()),
    stop: () => observers.forEach((o) => o.disconnect()),
  };
}

export class PerfRecorder {
  readonly started = new Date();
  private readonly t0 = performance.now();
  private second: { f: FrameSample; c: DrawCounts }[] = [];
  private secondAt = performance.now();
  private readonly seconds: number[][] = [];
  /** The sound, second by second (`sound.perSecond`), and where the page's clock stood against the sound's at the first. */
  private readonly sounds: (number | null)[][] = [];
  private soundFrom = NaN;
  private readonly hitches: unknown[] = [];
  private hitchCount = 0;
  private readonly hist = new Map<string, number[]>();
  private frames = 0;
  private shaders0 = -1;
  private shadersAt = 0;
  /** The programs known so far (the first read marks those built before the recording), and the new ones named. */
  private readonly shaderSeen = new Set<string>();
  private readonly shadersBuilt: ShaderBuilt[] = [];
  private header: RecorderContext | null = null;
  private readonly main = watchMainThread();
  /** Hitches whose main-thread record is still to come (the browser reports a frame after it has ended). */
  private pending: { hitch: { main: unknown }; from: number; to: number }[] = [];

  /** The tab's visibility and focus this second: hidden time (ms) and changes (listeners, taken off at `finish`). */
  private hiddenSince = typeof document !== 'undefined' && document.hidden ? performance.now() : -1;
  private hiddenMs = 0;
  private visChanges = 0;
  private focusChanges = 0;
  private readonly offPage: () => void;
  /** Snapshot figures and pose reports at the last second's end (each row holds the second's own). */
  private snapAt = { ...snapshotTotals };
  private posesAt = poseReportCount.n;
  /** Where the last second's row ended (the main thread's blocks are counted between rows). */
  private secondFrom = performance.now();

  /** `gpu`: the graphics chip's timer (null: the browser has none); the recorder ends it. */
  constructor(
    private readonly ctx: () => RecorderContext,
    private readonly gpu: GpuTimes | null = null,
  ) {
    perfProbe.keep ||= 3600;
    perfProbe.use('record', true);
    snapshotTotals.most = 0;
    // The programs already built are marked, not named: only what is built from now on is.
    ctx().newShaders?.(this.shaderSeen, 0);
    // (No page: tests, a worker. Nothing to watch.)
    if (typeof document === 'undefined' || typeof window === 'undefined') {
      this.offPage = () => {};
      return;
    }
    const vis = () => {
      this.visChanges++;
      const now = performance.now();
      if (document.hidden) this.hiddenSince = now;
      else if (this.hiddenSince >= 0) {
        this.hiddenMs += now - this.hiddenSince;
        this.hiddenSince = -1;
      }
    };
    const focus = () => this.focusChanges++;
    document.addEventListener('visibilitychange', vis);
    window.addEventListener('focus', focus);
    window.addEventListener('blur', focus);
    this.offPage = () => {
      document.removeEventListener('visibilitychange', vis);
      window.removeEventListener('focus', focus);
      window.removeEventListener('blur', focus);
    };
  }

  /** After each rendered frame (the probe's last sample and what it drew). */
  noteFrame(drawn: DrawCounts): void {
    const f = perfProbe.last;
    if (!f) return;
    perfProbe.last = null;
    // (Its own frame's counts: the probe hands over the frame before this one, closed as this one started.)
    const c = (f.counts as DrawCounts | undefined) ?? drawn;
    this.frames++;
    const split = frameSplit(f);
    this.histAdd('frame', f.dt);
    for (const k of SPLIT_KEYS) this.histAdd(k, split[k]);
    this.second.push({ f, c });
    if (f.start !== undefined) this.gpu?.note(f.start, f.dt, f.sim + f.msg + f.js + f.render);
    if (f.dt > HITCH_MS) this.hitch(f, split, c);
    const now = performance.now();
    if (now - this.secondAt >= 1000) this.flushSecond(now);
  }

  private histAdd(key: string, ms: number): void {
    let h = this.hist.get(key);
    if (!h) this.hist.set(key, (h = new Array<number>(BUCKETS.length + 1).fill(0)));
    let i = 0;
    while (i < BUCKETS.length && ms > BUCKETS[i]!) i++;
    h[i]!++;
  }

  private hitch(f: FrameSample, split: FrameSplit, c: DrawCounts): void {
    this.hitchCount++;
    if (this.hitches.length >= MAX_HITCHES) return;
    const x = this.ctx();
    const n = frameCounts(f);
    // Between frames: time the frame's own spans don't cover (a long task outside the frame: building a
    // character, a garbage collection, the browser itself), when the frame's work is far below its time.
    const busy = f.sim + f.msg + f.js + f.render;
    const shaders = x.shaders;
    // The browser's long tasks and long animation frames over this frame: main-thread time there (and, for the frames,
    // the longest scripts); none over a long "outside" means the main thread was waiting, not working.
    // (Read a second later, in `settle`: the browser reports this frame only once it has ended.)
    // The frame's own span: from its start to the next frame's start (before 2026-12-15: the span before the frame that
    // reported it).
    const end = f.start !== undefined ? f.start + f.dt : performance.now();
    const hitch = {
      t: round((performance.now() - this.t0) / 1000, 2),
      // This frame's number in the recording (T04) and its start on the page's clock (ms; performance.timeOrigin + at
      // is the absolute time, to find it in a Chrome trace of the same window).
      frame: this.frames,
      at: f.start !== undefined ? round(f.start, 1) : null,
      dt: round(f.dt, 1),
      busy: round(busy, 1),
      outside: round(Math.max(0, f.dt - busy), 1),
      // After the frame's end, until the next frame started (ms): idle, or the browser's and other tasks' time.
      gap: f.gap !== undefined ? round(f.gap, 1) : null,
      // The worn-down tab's toll at the time (fix 3d): its last second, and whether the match has said a reload helps.
      tab: { outsideMs: round(x.outsideMs, 1), slowing: tabSlowingTold() },
      split: Object.fromEntries(SPLIT_KEYS.map((k) => [k, round(split[k], 2)])),
      pos: x.pos?.map((v) => round(v, 1)) ?? null,
      map: x.map,
      inView: { characters: c.characters, effects: c.effects, lasting: n.lasting, ragdolls: n.ragdolls, draws: c.draws, meshes: c.meshes, casters: c.casters },
      counts: n,
      shadersNew: this.shaders0 >= 0 ? shaders - this.shadersAt : 0,
      main: null as unknown,
      quality: { graphics: loadGraphicsQuality(), renderScale: loadRenderScale(), frameCap: currentFrameCap() || null },
      server: x.server ? { tickAvg: round(x.server.tickMsAvg), tickMax: round(x.server.tickMsMax), aiAvg: round(x.server.aiMsAvg), late: x.server.lateTicks, bots: x.server.bots, ...(x.server.split ? { split: x.server.split } : {}) } : null,
    };
    this.hitches.push(hitch);
    this.pending.push({ hitch, from: end - f.dt, to: end });
  }

  /**
   * The browser's long tasks and long animation frames over each pending hitch (`all`: every one, else those that ended
   * over a second ago, by when the browser has reported them).
   */
  settle(now: number, all = false): void {
    if (!this.pending.length) return;
    this.main.flush();
    const left: typeof this.pending = [];
    for (const p of this.pending) {
      if (!all && p.to > now - 1000) {
        left.push(p);
        continue;
      }
      const blocks = this.main.blocks(p.from, p.to);
      const mainLong = blocks.filter((b) => b.blocking === undefined).reduce((t, b) => t + Math.min(p.to, b.start + b.dur) - Math.max(p.from, b.start), 0);
      // (`renderStart`: ms into the long frame when its rendering began; the time before it was tasks. Recordings before
      // 2026-12-15 called it `render`, which reads like the render's length: it isn't.)
      p.hitch.main = { longTasks: round(mainLong, 1), frames: blocks.filter((b) => b.blocking !== undefined).map((b) => ({ at: round(b.start, 1), dur: round(b.dur, 1), blocking: b.blocking, ...(b.render !== undefined ? { renderStart: b.render } : {}), ...(b.style !== undefined ? { styleStart: b.style } : {}), scriptMs: b.scriptMs, scriptCount: b.scriptCount, scripts: b.scripts, invokers: b.invokers, forcedMs: b.forcedMs, pauseMs: b.pauseMs })) };
      // (`at`: the long frame's own start on the page's clock: one long frame seen by two hitches is one event; GPT's
      // M1-BASELINE counted the 9.03 s and 9.12 s hitches of one 1,462 ms frame twice.)
    }
    this.pending = left;
  }

  /** The recording's frame count at the current second's start (`frameFrom`). */
  private frameFrom = 0;

  private flushSecond(now: number): void {
    this.settle(now);
    const rows = this.second;
    this.second = [];
    this.secondAt = now;
    if (!rows.length) return;
    const x = this.ctx();
    if (!this.header) this.header = x;
    if (x.sound) {
      const ahead = now - x.sound.clock;
      if (Number.isNaN(this.soundFrom)) this.soundFrom = ahead;
      this.sounds.push([x.sound.output, Math.round(ahead - this.soundFrom), x.sound.voices]);
    }
    if (this.shaders0 < 0) this.shaders0 = this.shadersAt = x.shaders;
    const shadersNew = x.shaders - this.shadersAt;
    this.shadersAt = x.shaders;
    // Name what was built since the last second (what was there at the start was marked in the constructor).
    if (x.newShaders) {
      const named = x.newShaders(this.shaderSeen, round((now - this.t0) / 1000, 1));
      this.shadersBuilt.push(...named.slice(0, Math.max(0, SHADERS_NAMED_MAX - this.shadersBuilt.length)));
    }
    const dt = rows.map((r) => r.f.dt);
    const splits = rows.map((r) => frameSplit(r.f));
    const counts = rows.map((r) => r.f.n ?? []);
    const drawn = (k: 'draws' | 'meshes' | 'casters' | 'characters' | 'effects') => round(avg(rows.map((r) => r.c[k])), 1);
    const perCam = (i: number, k: 'draws' | 'meshes') => {
      const v = rows.map((r) => r.c.cameras?.[i]?.[k]).filter((n): n is number => n !== undefined);
      return v.length ? round(avg(v), 1) : -1;
    };
    // The second's main-thread record: long tasks and long frames' blocking time that ended in it.
    this.main.flush();
    // (Each block counted for its part inside this second: one straddling two seconds is split between them. A long
    // frame's blocking time is counted in the second it ended in.)
    const from = this.secondFrom;
    this.secondFrom = now;
    const blocks = this.main.blocks(from, now);
    const longTaskMs = blocks.filter((b) => b.blocking === undefined).reduce((t, b) => t + Math.max(0, Math.min(now, b.start + b.dur) - Math.max(from, b.start)), 0);
    const blockingMs = blocks.filter((b) => b.start + b.dur <= now && b.start + b.dur > from).reduce((t, b) => t + (b.blocking ?? 0), 0);
    if (this.hiddenSince >= 0) {
      this.hiddenMs += now - this.hiddenSince;
      this.hiddenSince = now;
    }
    const snap = snapshotTotals;
    const snapRow = [snap.merged - this.snapAt.merged, snap.most, snap.late - this.snapAt.late, round(snap.mergeMs - this.snapAt.mergeMs, 2)];
    this.snapAt = { ...snap };
    snap.most = 0;
    const poses = poseReportCount.n - this.posesAt;
    this.posesAt = poseReportCount.n;
    const msgs = takeDeliveryAge();
    const gpu = this.gpu?.take() ?? null;
    const rested = this.gpu?.paused ?? false;
    if (this.gpu) this.gpu.paused = (this.seconds.length + 2) % GPU_REST_EVERY === 0;
    const frameFrom = this.frameFrom;
    this.frameFrom = this.frames;
    this.seconds.push([
      round((now - this.t0) / 1000, 1),
      rows.length,
      round(avg(dt)),
      round(pct(dt, 0.95)),
      round(Math.max(...dt), 1),
      ...SPLIT_KEYS.map((k) => round(avg(splits.map((s) => s[k])), 3)),
      ...SPLIT_KEYS.map((k) => round(Math.max(...splits.map((s) => s[k])), 2)),
      drawn('draws'),
      drawn('meshes'),
      drawn('casters'),
      drawn('characters'),
      drawn('effects'),
      ...COUNT_NAMES.map((_, i) => round(avg(counts.map((n) => n[i] ?? 0)), 2)),
      shadersNew,
      x.server ? round(x.server.tickMsAvg) : -1,
      x.server ? round(x.server.tickMsMax) : -1,
      round(x.outsideMs, 1),
      ...((m) => MEMORY_FIELDS.map((k) => m[k] ?? -1))(memorySample()),
      round(governor.level),
      ...Array.from({ length: CAMERAS }, (_, i) => perCam(i, 'draws')),
      ...Array.from({ length: CAMERAS }, (_, i) => perCam(i, 'meshes')),
      x.seats ?? -1,
      ...snapRow,
      x.pending?.length ? Math.max(...x.pending) : -1,
      round(longTaskMs, 1),
      round(blockingMs, 1),
      round(this.hiddenMs, 1),
      this.visChanges,
      this.focusChanges,
      poses,
      x.roster ? x.roster.humans : -1,
      x.roster ? x.roster.bots : -1,
      frameFrom,
      msgs.n,
      msgs.n ? round(msgs.sumMs / msgs.n, 2) : -1,
      msgs.n ? round(msgs.maxMs, 1) : -1,
      msgs.maxKind,
      msgs.maxTick,
      msgs.maxSeat,
      ...(x.bodies ? [x.bodies.standing, x.bodies.inView, Math.round(x.bodies.oldestMs), x.bodies.uploadsWaiting] : [-1, -1, -1, -1]),
      gpu ? gpu.whole.n : -1,
      ...GPU_GROUPS.map((g) => (gpu?.[g].n ? round(gpu[g].ms / gpu[g].n) : -1)),
      gpu?.whole.n ? round(gpu.whole.most) : -1,
      gpu ? +rested : -1,
      x.inverters?.armed ?? -1,
      x.inverters?.inView ?? -1,
    ]);
    this.hiddenMs = 0;
    this.visChanges = 0;
    this.focusChanges = 0;
  }

  /** Stop: the recording as the file's object. */
  finish(): object {
    perfProbe.use('record', false);
    this.flushSecond(performance.now());
    this.settle(performance.now(), true);
    this.main.stop();
    this.offPage();
    this.gpu?.dispose();
    const x = this.header ?? this.ctx();
    const last = this.ctx();
    const nav = navigator as Navigator & { deviceMemory?: number };
    return {
      format: RECORDING_FORMAT,
      version: RECORDING_VERSION,
      app: `${__APP_VERSION__} (${__ASSET_VERSION__})`,
      started: this.started.toISOString(),
      ended: new Date().toISOString(),
      seconds: round((performance.now() - this.t0) / 1000, 1),
      frames: this.frames,
      hitchMs: HITCH_MS,
      hitchCount: this.hitchCount,
      machine: {
        browser: navigator.userAgent,
        cores: navigator.hardwareConcurrency ?? null,
        memoryGB: nav.deviceMemory ?? null,
        gpu: gpuName(),
        screen: `${screen.width}x${screen.height}@${devicePixelRatio}`,
        window: `${innerWidth}x${innerHeight}`,
      },
      // (perfOff: the savings `?perfoff=` turned off, so a recording with and one without say which is which. overlay: the F3 display up, at the start and at the end.)
      settings: { renderer: x.renderer, uniformBuffers: x.ubo ?? null, graphics: loadGraphicsQuality(), renderScale: loadRenderScale(), frameCap: currentFrameCap() || null, perfOff: perfOffList(), overlay: x.overlay ?? null, overlayAtEnd: last.overlay ?? null },
      // (`players`: avatars drawn + 1, as before; `roster`: the match's own humans and bots, at the start and the end.)
      match: { map: x.map, mode: x.mode, players: x.players, match: x.match, seats: x.seats ?? null, roster: x.roster ?? null, rosterAtEnd: last.roster ?? null, teamSizes: x.teamSizes ?? null, weaponSet: x.weaponSet ?? null },
      // The sound's own delay in the browser and out to the speaker or headphones, at the start and the end.
      // `perSecond`: [output delay ms, how far the sound's clock fell behind the page's since the first second ms, sounds playing].
      sound: { start: x.sound ?? null, end: last.sound ?? null, perSecond: this.sounds },
      // What was drawn to (the canvas's size and the render scale as the engine applied it, at the start and the end:
      // `auto` changes it) and whether the browser could time the GPU.
      view: {
        renderSize: x.renderSize ?? null,
        scaling: x.scaling ?? null,
        renderSizeAtEnd: last.renderSize ?? null,
        scalingAtEnd: last.scaling ?? null,
        seatsAtEnd: last.seats ?? null,
        gpuTimer: x.gpuTimer ?? null,
        // High's multisampling chosen and held (atmosphere.ts; GPT audit DS02), at the start and the end.
        samples: x.samples ?? null,
        samplesAtEnd: last.samples ?? null,
      },
      // The graphics chip's time (gpuTimes.ts): each picture timed whole (`at` its start on the page's clock, `dt` until the next
      // one's, `work` the game's own work in it, `gpu` the chip's time: dt - work beside gpu says whether the wait was the
      // chip's), and the readings the browser marked as disturbed. Null: this browser can't time it.
      gpu: this.gpu ? { fields: ['at', 'dt', 'work', 'gpu'], pictures: this.gpu.pictures.map((p) => p.map((n, i) => round(n, i ? 2 : 0))), disjoint: this.gpu.disjoint, restEvery: GPU_REST_EVERY } : null,
      // The loading gate's warm-up against the start of play (at the recording's end: null where not known).
      warmUp: last.warmUp ?? null,
      // Each shader program built while recording, named (shaderNames.ts: its shaders, the defines that differ from the
      // nearest earlier program of them, who draws with it), at most SHADERS_NAMED_MAX; null where not read.
      shadersBuilt: last.newShaders ? this.shadersBuilt : null,
      // The pose check's reports written while recording (poseCheck.ts: a body drawn in its bind pose or never posed).
      poseReports: poseReports.filter((r) => r.at >= this.started.toISOString()),
      buckets: BUCKETS,
      histograms: Object.fromEntries(this.hist),
      secondFields: SECOND_FIELDS,
      perSecond: this.seconds,
      hitches: this.hitches,
      // The memory readout's snapshots in this recording (a Test start, Back to MapMaker) and the page's limit.
      memory: { limitMB: memorySample().heapLimitMB, snapshots: memorySnapshots.filter((m) => m.t * 1000 >= this.t0), tabSlowing: { told: tabSlowingTold(), overMs: TOLL_MS, forSeconds: TOLL_SECONDS } },
    };
  }
}

/** Hand a JSON object to the browser as a file download (no upload anywhere). */
export function downloadJson(name: string, data: unknown): void {
  const blob = new Blob([JSON.stringify(data)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  a.style.display = 'none';
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}

/** A file name safe on every system: the map's name and the time. */
export function fileStamp(map: string): string {
  const t = new Date().toISOString().replace(/[:T]/g, '-').slice(0, 19);
  return `${map.toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '') || 'match'}-${t}`;
}

/**
 * Level 3 (docs/PERF_TOOLS.md): for `seconds`, every span of the split is also a `performance.measure` (named
 * `tt:…`, seen in a Chrome DevTools Performance recording's Timings track); at the end the spans download as a
 * Chrome trace-event JSON file that chrome://tracing and ui.perfetto.dev open. Resolves with the span count.
 */
export function captureTrace(seconds: number, name: string, meta: Record<string, unknown>): Promise<number> {
  perfProbe.spans = [];
  perfProbe.trace = true;
  perfProbe.use('trace', true);
  performance.mark('tt:trace start');
  return new Promise((done) => {
    setTimeout(() => {
      performance.mark('tt:trace end');
      perfProbe.trace = false;
      perfProbe.use('trace', false);
      const spans = perfProbe.spans;
      perfProbe.spans = [];
      // Complete events ("X") on one thread: nested spans (a frame holding its systems) show as a flame chart.
      const traceEvents = [
        { name: 'process_name', ph: 'M', pid: 1, tid: 1, args: { name: 'Tile Trigger page' } },
        { name: 'thread_name', ph: 'M', pid: 1, tid: 1, args: { name: 'main thread (tt: spans)' } },
        ...spans.map((s) => ({ name: s.name.replace(/^tt:/, ''), cat: 'tiletrigger', ph: 'X', ts: s.ts, dur: s.dur, pid: 1, tid: 1 })),
      ];
      downloadJson(`${name}.trace.json`, { traceEvents, displayTimeUnit: 'ms', metadata: { ...meta, app: `${__APP_VERSION__} (${__ASSET_VERSION__})`, gpu: gpuName() } });
      done(spans.length);
    }, seconds * 1000);
  });
}

export type { FrameSplit };
