import type { Scene } from '@babylonjs/core/scene';
import type { Camera } from '@babylonjs/core/Cameras/camera';
import type { TransformNode } from '@babylonjs/core/Meshes/transformNode';
import { Effect } from '@babylonjs/core/Materials/effect';
import { Texture } from '@babylonjs/core/Materials/Textures/texture';
import { PostProcess } from '@babylonjs/core/PostProcesses/postProcess';
import type { Vec3 } from '@tiletrigger/shared';
import type { GraphicsQuality } from './graphicsSettings.ts';
import { attachLast, detachQuietly } from './quietPass.ts';

/**
 * Heat haze over fires, fresh blasts and vehicle exhausts (docs/LOOK.md, "Heat haze"; Look pass 1 item 6): the frame
 * already drawn is bent a few pixels in a small column above each, rippling upward. One screen pass, attached to the
 * camera only while some heat is in view (none: the frame goes straight to the screen as before, nothing drawn);
 * Medium and High, none on Low. A distortion only: no pixel is made brighter. With Reduce flashing on, the ripple is
 * slower (under one beat a second) and smaller.
 *
 * The heat comes from what the game already draws: burning patches (PatchFires' start / set / end, read from here, the
 * fire module unchanged), the lasting fire and flame effects asked for (LastingFx: fire props, burning wrecks, flares,
 * a burning player), blasts as they go off (View.blastFx) and the exhausts of driven vehicles (View.updateMounts).
 */

/** The tuning (docs/LOOK.md "Heat haze"). */
export const HEAT_HAZE = {
  /** Columns drawn at once at most (the nearest, biggest on screen). */
  max: 8,
  /** Heat further than this from the camera isn't drawn (metres). */
  range: 60,
  /** Largest bend in pixels, and the smallest a column in view gets. */
  ampPx: 3.2,
  minAmpPx: 1,
  /** Bend in pixels per pixel of a column's height (a far column bends less). */
  ampPerPx: 0.018,
  /** Ripples per metre of a column's height, and at least this many pixels a ripple (no shimmering grain far off). */
  wavesPerM: 2.2,
  minWavePx: 16,
  /** How fast the ripple rises (its phase per second: about 2 to 3 beats a second at a pixel). */
  speed: 2.2,
  /** Reduce flashing: the ripple this much slower (under one beat a second at any pixel) and this much smaller. */
  calmSpeed: 0.28,
  calmAmp: 0.6,
  /** A blast's heat: full by `rise` s, held to `hold` s, gone by `life` s; its column rises `lift` m a second. */
  blast: { rise: 0.12, hold: 0.5, life: 2.6, lift: 0.8 },
  /** A fire eases in over this many seconds (it spreads as it catches) and out over `fade`. */
  fire: { rise: 1.5, fade: 3 },
  /** A driven vehicle's exhaust: strength idling and at full speed (m/s for full; a small column, so over 1). */
  exhaust: { idle: 1, full: 1.4, fullSpeed: 9, w: 0.35, h: 1.4 },
  /** The occlusion test: each column looked at again this often (ms), its visibility eased over `ease` s. */
  occlusionMs: 160,
  ease: 0.25,
  /** The pass stays attached this long after the last heat leaves the view (no attach and detach every frame). */
  linger: 0.6,
  /**
   * A wave of force (the Repulsion Cannon; HeatHaze.wave): its ripple front runs out along the cone in `travel` s and
   * fades over `fade` s more; it bends up to `ampPx` pixels (1 + `nearBoost` times that while its front leaves the muzzle) (a distortion, nothing brightened), its ripples `wavesPerM`
   * a metre of the cone. Seen down the cone (the shooter's own view), a ring of ripples round the aim.
   */
  wave: { travel: 0.3, fade: 0.15, ampPx: 7, nearBoost: 0.8, wavesPerM: 1.4, start: 0.6 },
} as const;

/** A wave's strength and how far out its front is (0..1) at `age` s: full while it runs out, then fading. */
export function waveFront(age: number, w: { travel: number; fade: number } = HEAT_HAZE.wave): { s: number; front: number } {
  if (age < 0 || age >= w.travel + w.fade) return { s: 0, front: 1 };
  return { s: age <= w.travel ? 1 : 1 - (age - w.travel) / w.fade, front: Math.min(1, age / w.travel) };
}

/** A column of hot air: its foot (world), half its width and its height (metres), its strength (0..1). */
export interface HeatColumn {
  x: number;
  y: number;
  z: number;
  w: number;
  h: number;
  s: number;
}

/** The column over a lasting effect (LastingFx keys), sized by its place's `size`; null: no heat (a candle, a glow). */
export function lastingHeat(key: string, size = 1): { w: number; h: number; s: number; drop: number } | null {
  const shape = (w: number, h: number, s: number, drop = 0) => ({ w: w * size, h: h * size, s, drop: drop * size });
  switch (key) {
    case 'flame.candle':
      return null;
    case 'flame.torch':
      return shape(0.22, 1.0, 0.6);
    case 'flame.brazier':
    case 'flame.campfire':
      return shape(0.5, 1.8, 0.8);
    case 'fire.flare':
      return shape(0.2, 0.9, 0.5);
    case 'fire.vehicle':
      return shape(1.0, 3.0, 1);
    case 'fire.wreck':
      return shape(0.8, 2.2, 0.6);
    case 'fire.trap':
      return shape(0.8, 2.4, 0.9);
    case 'fire.zone':
      return shape(1.2, 3.0, 1);
    case 'status.burn':
      // Its spot is the body's middle: the column starts at the waist.
      return shape(0.45, 2.0, 0.7, 0.4);
    default:
      return key.startsWith('flame.') ? shape(0.4, 1.5, 0.7) : null;
  }
}

/** A burning patch's column (radius in metres). */
export function fireColumn(radius: number): { w: number; h: number } {
  return { w: Math.max(0.4, Math.min(4, radius * 0.9)), h: Math.max(1.5, Math.min(6, 1.2 + radius * 1.4)) };
}

/** A blast's column (its radius in metres). */
export function blastColumn(radius: number): { w: number; h: number } {
  return { w: Math.max(0.8, Math.min(5, radius * 0.7)), h: Math.max(2, Math.min(10, radius * 1.8)) };
}

/** A blast's heat `age` seconds after it went off (0..1, eased in, held, eased out). */
export function blastHeat(age: number, b: { rise: number; hold: number; life: number } = HEAT_HAZE.blast): number {
  if (age < 0 || age >= b.life) return 0;
  if (age < b.rise) return age / b.rise;
  if (age < b.hold) return 1;
  const f = (age - b.hold) / (b.life - b.hold);
  return (1 - f) * (1 - f);
}

/** A fire's heat: eased in from `age` 0 (seconds burning), out over `fade` s once it is going out (`out`: seconds since). */
export function fireHeat(age: number, out: number | null, f: { rise: number; fade: number } = HEAT_HAZE.fire): number {
  const up = Math.max(0, Math.min(1, age / f.rise));
  const down = out === null ? 1 : Math.max(0, 1 - out / f.fade);
  return up * down;
}

/** A driven vehicle's exhaust strength at `speed` m/s. */
export function exhaustHeat(speed: number, e: { idle: number; full: number; fullSpeed: number } = HEAT_HAZE.exhaust): number {
  return e.idle + (e.full - e.idle) * Math.max(0, Math.min(1, Math.abs(speed) / e.fullSpeed));
}

/** How the ripple moves with Reduce flashing on or off: its speed (phase per second) and its size (times). */
export function rippleMotion(calm: boolean): { speed: number; amp: number } {
  return calm ? { speed: HEAT_HAZE.speed * HEAT_HAZE.calmSpeed, amp: HEAT_HAZE.calmAmp } : { speed: HEAT_HAZE.speed, amp: 1 };
}

/**
 * The fastest a pixel's brightness can swing with the ripple (beats a second): the shader's two waves run at 6.0 and
 * 9.1 times its phase, so a pixel sees at most the faster one. With Reduce flashing on this is under one a second
 * (docs/LOOK.md, "Reduce flashing": blinking at most once a second).
 */
export function rippleBeats(calm: boolean): number {
  return (9.1 * rippleMotion(calm).speed) / (2 * Math.PI);
}

/**
 * Near the camera a column fades: inside it (the camera in its hot air) nothing (the whole view would swim), a few
 * metres off in full. `d` the camera's distance from the column's foot, horizontally, `dy` its height over the foot.
 */
export function nearFade(d: number, dy: number, c: { w: number; h: number }): number {
  const inside = d < c.w && dy > -0.5 && dy < c.h;
  if (inside) return 0;
  return Math.max(0, Math.min(1, (d - c.w * 0.6) / 2.5));
}

/** One column on the screen, for the pass: its foot and top (x scaled by the aspect), half its width, bend and ripples. */
export interface ScreenColumn {
  bx: number;
  by: number;
  tx: number;
  ty: number;
  halfW: number;
  ampPx: number;
  k: number;
  seed: number;
  /** How much it counts when columns are chosen: its strength times its size on screen. */
  weight: number;
}

/**
 * Where a column falls on the screen: `vp` the camera's view-projection matrix (16 numbers, Babylon's row-vector
 * order), `p5` the projection's vertical focal term, `aspect` width / height, `heightPx` the render's height in pixels.
 * Null when it's behind the camera or off the screen.
 */
export function screenColumn(c: HeatColumn, vp: ArrayLike<number>, p5: number, aspect: number, heightPx: number, seed = 0): ScreenColumn | null {
  const proj = (x: number, y: number, z: number) => {
    const w = x * vp[3]! + y * vp[7]! + z * vp[11]! + vp[15]!;
    return { x: x * vp[0]! + y * vp[4]! + z * vp[8]! + vp[12]!, y: x * vp[1]! + y * vp[5]! + z * vp[9]! + vp[13]!, w };
  };
  const foot = proj(c.x, c.y, c.z);
  const top = proj(c.x, c.y + c.h, c.z);
  if (foot.w <= 0.05 || top.w <= 0.05) return null;
  const bx = (foot.x / foot.w) * 0.5 + 0.5;
  const by = (foot.y / foot.w) * 0.5 + 0.5;
  const tx = (top.x / top.w) * 0.5 + 0.5;
  const ty = (top.y / top.w) * 0.5 + 0.5;
  const mid = (foot.w + top.w) / 2;
  const halfW = (c.w * p5 * 0.5) / mid;
  // Off the screen (with its width as a margin)?
  const m = halfW / Math.max(aspect, 1e-3) + 0.02;
  if (Math.max(bx, tx) < -m || Math.min(bx, tx) > 1 + m || Math.max(by, ty) < -halfW || Math.min(by, ty) > 1 + halfW) return null;
  const lenPx = Math.hypot((tx - bx) * aspect, ty - by) * heightPx;
  if (lenPx < 4) return null;
  const ampPx = Math.min(HEAT_HAZE.ampPx, Math.max(HEAT_HAZE.minAmpPx, lenPx * HEAT_HAZE.ampPerPx) * c.s);
  const waves = Math.max(1, Math.min(c.h * HEAT_HAZE.wavesPerM, lenPx / HEAT_HAZE.minWavePx));
  return { bx: bx * aspect, by, tx: tx * aspect, ty, halfW, ampPx, k: waves * 2 * Math.PI, seed, weight: c.s * (lenPx + halfW * heightPx) };
}

/** The columns the pass draws: the heaviest `max`, heaviest first. */
export function pickColumns<T extends { weight: number }>(list: T[], max: number = HEAT_HAZE.max): T[] {
  return list.sort((a, b) => b.weight - a.weight).slice(0, max);
}

const NAME = 'heatHaze';

Effect.ShadersStore[`${NAME}FragmentShader`] = `
precision highp float;
varying vec2 vUV;
uniform sampler2D textureSampler;
uniform vec4 spotA[${HEAT_HAZE.max}];
uniform vec4 spotB[${HEAT_HAZE.max}];
uniform vec4 spotC[${HEAT_HAZE.max}];
uniform float count;
uniform float phase;
uniform float aspect;
uniform vec2 texel;
void main(void) {
  vec2 q = vec2(vUV.x * aspect, vUV.y);
  vec2 off = vec2(0.0);
  for (int i = 0; i < ${HEAT_HAZE.max}; i++) {
    if (float(i) >= count) break;
    vec4 a = spotA[i];
    vec4 b = spotB[i];
    vec4 c = spotC[i];
    if (c.x > 1.5) {
      // A wave seen down its cone: rings of ripples round its middle, the front closing in as it runs away.
      vec2 dr = q - a.xy;
      float rl = length(dr);
      float r = rl / b.x;
      float wr = (1.0 - smoothstep(0.75, 1.0, r)) * exp(-pow((r - (1.0 - c.y)) / 0.22, 2.0));
      if (wr <= 0.0) continue;
      off += (dr / max(rl, 1e-5)) * sin(r * b.z - phase * 6.0 + b.w) * wr * b.y;
      continue;
    }
    vec2 axis = a.zw - a.xy;
    float len = max(length(axis), 1e-5);
    vec2 up = axis / len;
    vec2 side = vec2(-up.y, up.x);
    vec2 d = q - a.xy;
    float t = dot(d, up) / len;
    if (c.x > 0.5) {
      // A wave across the screen: a band widening along the cone, its ripple front at c.y of the way out.
      float sw = dot(d, side) / (b.x * (0.25 + 0.75 * clamp(t, 0.0, 1.0)));
      float ww = (1.0 - smoothstep(0.6, 1.0, abs(sw))) * smoothstep(0.0, 0.08, t) * (1.0 - smoothstep(0.92, 1.0, t)) * exp(-pow((t - c.y) / 0.14, 2.0));
      if (ww <= 0.0) continue;
      float pw = t * b.z - phase * 6.0 + b.w;
      off += (up * sin(pw) + side * cos(pw * 1.3) * 0.3) * (ww * b.y);
      continue;
    }
    float s = dot(d, side) / b.x;
    float w = (1.0 - smoothstep(0.35, 1.0, abs(s))) * smoothstep(-0.12, 0.15, t) * (1.0 - smoothstep(0.45, 1.0, t));
    if (w <= 0.0) continue;
    // Two ripples rising up the column, wavering across it; the faster sets the beat (heatHaze.ts rippleBeats).
    float p1 = t * b.z - phase * 6.0 + sin(s * 2.7 + b.w) * 1.4;
    float p2 = t * b.z * 1.83 - phase * 9.1 + s * 3.9 + b.w * 2.1;
    float across = sin(p1) * 0.62 + sin(p2) * 0.38;
    float along = cos(p1 * 1.3 + b.w) * 0.3;
    off += (side * across + up * along) * (w * b.y);
  }
  // Pixels to texture space (q's units are the same both ways).
  gl_FragColor = texture2D(textureSampler, clamp(vUV + off * texel, vec2(0.0), vec2(1.0)));
}`;

interface FireEntry {
  x: number;
  y: number;
  z: number;
  radius: number;
  born: number;
  /** When it burns out by itself (ms), Infinity while the match keeps it. */
  until: number;
  out: number | null;
}

interface Source {
  key: string;
  col: HeatColumn;
  /** The occlusion test's verdict, eased (0 hidden .. 1 seen). */
  seen: number;
  /** The last verdict and when it was made. */
  open: boolean;
  checked: number;
  used: number;
}

/** What it costs and draws (tests, the perf note, the pictures). */
export interface HeatHazeStats {
  /** Columns drawn this frame. */
  columns: number;
  /** Heat sources known this frame (in range or not). */
  sources: number;
  /** Whether the pass is attached now. */
  attached: boolean;
  /** Frames drawn with the pass attached, and its update's script time (ms, total and the worst frame). */
  frames: number;
  ms: number;
  maxMs: number;
}

/** A small view onto PatchFires (its public calls only): the fires are read where they start, change and end. */
export interface FireCalls {
  start(key: string, o: { middle: { x: number; y: number; z: number }; radius: number; left: number; timed?: boolean } & Record<string, unknown>): void;
  set(key: string, left: number): void;
  end(key: string, scorch?: boolean): void;
  clear(): void;
}

/** A small view onto LastingFx: every effect asked for this frame. */
export interface LastingWalk {
  forEachWanted(fn: (key: string, at: Vec3, place: { size?: number; level?: number }) => void): void;
}

export class HeatHaze {
  private pp: PostProcess | null = null;
  private attachedTo: Camera | null = null;
  /** Its place among the camera's passes when it was last on (-1: never yet). */
  private place = -1;
  private readonly fireSpots = new Map<string, FireEntry>();
  private readonly blasts: { x: number; y: number; z: number; radius: number; born: number }[] = [];
  private readonly waves: { from: Vec3; dir: Vec3; range: number; angle: number; born: number }[] = [];
  private readonly exhausts = new Map<string, { node: TransformNode; offset: [number, number, number]; s: number; seen: number }>();
  private readonly sources = new Map<string, Source>();
  private lasting: LastingWalk | null = null;
  private phase = 0;
  private last = 0;
  private lastHeat = -1e9;
  private readonly a = new Float32Array(HEAT_HAZE.max * 4);
  private readonly b = new Float32Array(HEAT_HAZE.max * 4);
  private readonly c = new Float32Array(HEAT_HAZE.max * 4);
  private count = 0;
  readonly stats: HeatHazeStats = { columns: 0, sources: 0, attached: false, frames: 0, ms: 0, maxMs: 0 };
  /** The columns drawn now, in texture space (0..1, y up; halfW across): the pictures frame them. */
  shown: { bx: number; by: number; tx: number; ty: number; halfW: number }[] = [];
  /** Pictures and tests: every alive vehicle's exhaust as if driven (View.updateMounts asks). */
  exhaustAll = false;
  /** Pictures: the pass off (the before shot) while the rest runs. */
  hold = false;

  constructor(
    private readonly scene: Scene,
    readonly quality: GraphicsQuality,
    /** The effects physics' ray (null: nothing hit), for the occlusion test. */
    private readonly raycast: (from: Vec3, dir: Vec3, max: number) => { dist: number } | null,
    /** Reduce flashing (read each frame). */
    private readonly calm: () => boolean,
  ) {}

  /** Read the burning patches through PatchFires' public calls (wrapped on the instance; the class is unchanged). */
  watchFires(fires: FireCalls): void {
    const start = fires.start.bind(fires);
    const set = fires.set.bind(fires);
    const end = fires.end.bind(fires);
    const clear = fires.clear.bind(fires);
    fires.start = (key, o) => {
      start(key, o);
      const now = performance.now();
      this.fireSpots.set(key, { x: o.middle.x, y: o.middle.y, z: o.middle.z, radius: o.radius, born: now, until: o.timed ? now + o.left * 1000 : Infinity, out: null });
    };
    fires.set = (key, left) => {
      set(key, left);
      const f = this.fireSpots.get(key);
      if (f && f.out === null && f.until !== Infinity) f.until = performance.now() + left * 1000;
    };
    fires.end = (key, scorch) => {
      end(key, scorch);
      const f = this.fireSpots.get(key);
      if (f && f.out === null) f.out = performance.now();
    };
    fires.clear = () => {
      clear();
      this.fireSpots.clear();
    };
  }

  /** Read the lasting effects (fire props, burning wrecks, flares, a burning player) each frame. */
  watchLasting(lasting: LastingWalk): void {
    this.lasting = lasting;
  }

  /** A blast went off (its radius in metres). */
  blast(at: Vec3, radius: number): void {
    this.blasts.push({ x: at.x, y: at.y, z: at.z, radius, born: performance.now() });
    if (this.blasts.length > 16) this.blasts.shift();
  }

  /** A wave of force went off (the Repulsion Cannon): from `from` along `dir` (unit), `range` m, `angle` degrees wide. */
  wave(from: Vec3, dir: Vec3, range: number, angle = 40): void {
    this.waves.push({ from: { ...from }, dir: { ...dir }, range, angle, born: performance.now() });
    if (this.waves.length > 8) this.waves.shift();
  }

  /** Waves drawn this frame (tests, pictures). */
  wavesShown = 0;

  /**
   * A vehicle's exhaust this frame: `node` its drawn root, `offset` the pipe in its frame (+Z forward), `s` its strength
   * (exhaustHeat). Not asked for again within 300 ms: gone (the engine stopped, the vehicle went).
   */
  exhaust(id: string, node: TransformNode, offset: [number, number, number], s: number): void {
    const e = this.exhausts.get(id);
    if (e) {
      e.node = node;
      e.offset = offset;
      e.s = s;
      e.seen = performance.now();
    } else this.exhausts.set(id, { node, offset, s, seen: performance.now() });
  }

  /** Before the frame is drawn: gather the heat, place its columns on the screen, attach or detach the pass. */
  update(now: number = performance.now()): void {
    const t0 = performance.now();
    const dt = this.last ? Math.max(0, Math.min(0.1, (now - this.last) / 1000)) : 0;
    this.last = now;
    const camera = this.scene.activeCamera;
    if (!camera) return;
    // The pass's shader compiles from the first frame on, before any heat needs it.
    this.pass();
    const motion = rippleMotion(this.calm());
    this.phase = (this.phase + dt * motion.speed) % 1000;
    const cam = camera.globalPosition;
    // Every heat source now, by a key of its own.
    const want = new Map<string, HeatColumn>();
    for (const [key, f] of this.fireSpots) {
      const out = f.out ?? (now >= f.until ? f.until : null);
      const s = fireHeat((now - f.born) / 1000, out === null ? null : (now - out) / 1000);
      if (out !== null && s <= 0) {
        this.fireSpots.delete(key);
        continue;
      }
      const c = fireColumn(f.radius);
      want.set(`f:${key}`, { x: f.x, y: f.y + 0.2, z: f.z, w: c.w, h: c.h, s });
    }
    this.lasting?.forEachWanted((key, at, place) => {
      const c = lastingHeat(key, place.size ?? 1);
      if (c) want.set(`l:${key}:${at.x.toFixed(1)}:${at.z.toFixed(1)}`, { x: at.x, y: at.y - c.drop, z: at.z, w: c.w, h: c.h, s: c.s * (place.level ?? 1) });
    });
    for (let i = this.blasts.length - 1; i >= 0; i--) {
      const b = this.blasts[i]!;
      const age = (now - b.born) / 1000;
      const s = blastHeat(age);
      if (age >= HEAT_HAZE.blast.life) {
        this.blasts.splice(i, 1);
        continue;
      }
      const c = blastColumn(b.radius);
      want.set(`b:${b.born}:${i}`, { x: b.x, y: b.y - 0.2 + age * HEAT_HAZE.blast.lift, z: b.z, w: c.w, h: c.h, s });
    }
    for (const [id, e] of this.exhausts) {
      if (now - e.seen > 300 || e.node.isDisposed()) {
        this.exhausts.delete(id);
        continue;
      }
      const m = e.node.computeWorldMatrix(true).m;
      const [x, y, z] = e.offset;
      want.set(`e:${id}`, { x: x * m[0]! + y * m[4]! + z * m[8]! + m[12]!, y: x * m[1]! + y * m[5]! + z * m[9]! + m[13]!, z: x * m[2]! + y * m[6]! + z * m[10]! + m[14]!, w: HEAT_HAZE.exhaust.w, h: HEAT_HAZE.exhaust.h, s: e.s });
    }
    // On the screen: in range, faded near the camera, hidden behind walls (a ray every so often, eased).
    const engine = this.scene.getEngine();
    const width = engine.getRenderWidth();
    const height = engine.getRenderHeight();
    const aspect = width / Math.max(1, height);
    // This frame's camera (the view and projection brought up to date before they are combined).
    camera.getViewMatrix();
    const p5 = camera.getProjectionMatrix().m[5]!;
    const vp = camera.getTransformationMatrix().m;
    const placed: (ScreenColumn & { key: string })[] = [];
    let seed = 0;
    for (const [key, col] of want) {
      seed++;
      if (col.s <= 0.002) continue;
      const dx = col.x - cam.x;
      const dz = col.z - cam.z;
      const d = Math.hypot(dx, dz);
      if (d > HEAT_HAZE.range) continue;
      const near = nearFade(d, cam.y - col.y, col);
      if (near <= 0) continue;
      let src = this.sources.get(key);
      if (!src) {
        // A source first seen starts at its verdict (no fade in from nothing for a fire already burning in view).
        const open = this.visible(cam, col);
        this.sources.set(key, (src = { key, col, seen: open ? 1 : 0, open, checked: now - Math.random() * 40, used: now }));
      }
      src.col = col;
      src.used = now;
      if (now - src.checked >= HEAT_HAZE.occlusionMs) {
        src.checked = now - Math.random() * 40;
        src.open = this.visible(cam, col);
      }
      const step = dt / HEAT_HAZE.ease;
      src.seen = src.open ? Math.min(1, src.seen + step) : Math.max(0, src.seen - step);
      const s = col.s * near * src.seen * (1 - Math.min(1, Math.max(0, (d - HEAT_HAZE.range * 0.8) / (HEAT_HAZE.range * 0.2))));
      if (s <= 0.002) continue;
      const sc = screenColumn({ ...col, s }, vp, p5, aspect, height, (seed * 1.618) % 6.283);
      if (sc) placed.push(Object.assign(sc, { key }));
    }
    for (const [key, src] of this.sources) if (now - src.used > 2000) this.sources.delete(key);
    // Waves of force: the newest first, ahead of the columns (they last a moment).
    const waves = this.placeWaves(now, vp, p5, aspect, height, cam);
    const chosen = pickColumns(placed, HEAT_HAZE.max - waves.length);
    this.count = waves.length + chosen.length;
    this.wavesShown = waves.length;
    for (let i = 0; i < waves.length; i++) {
      const w = waves[i]!;
      this.a.set(w.a, i * 4);
      this.b.set([w.b[0]!, w.b[1]! * motion.amp, w.b[2]!, w.b[3]!], i * 4);
      this.c.set(w.c, i * 4);
    }
    for (let j = 0; j < chosen.length; j++) {
      const c = chosen[j]!;
      const i = j + waves.length;
      this.a.set([c.bx, c.by, c.tx, c.ty], i * 4);
      this.b.set([c.halfW, c.ampPx * motion.amp, c.k, c.seed], i * 4);
      this.c.set([0, 0, 0, 0], i * 4);
    }
    this.shown = chosen.map((c) => ({ bx: c.bx / aspect, by: c.by, tx: c.tx / aspect, ty: c.ty, halfW: c.halfW / aspect }));
    this.stats.columns = this.count;
    this.stats.sources = want.size;
    if (this.count > 0 && !this.hold) this.lastHeat = now;
    const on = !this.hold && (this.count > 0 || now - this.lastHeat < HEAT_HAZE.linger * 1000);
    this.attach(on ? camera : null);
    if (this.stats.attached) this.stats.frames++;
    const ms = performance.now() - t0;
    this.stats.ms += ms;
    this.stats.maxMs = Math.max(this.stats.maxMs, ms);
  }

  /**
   * The waves on the screen now, as the shader takes them: a band from the cone's start to its end (spotC.x 1), or,
   * seen down the cone (its length on the screen under its width: the shooter's own view), a ring round its far end's
   * point (spotC.x 2). spotC.y: how far out the front is.
   */
  private placeWaves(now: number, vp: ArrayLike<number>, p5: number, aspect: number, heightPx: number, cam: Vec3): { a: number[]; b: number[]; c: number[] }[] {
    const out: { a: number[]; b: number[]; c: number[] }[] = [];
    const W = HEAT_HAZE.wave;
    const proj = (p: Vec3) => {
      const w = p.x * vp[3]! + p.y * vp[7]! + p.z * vp[11]! + vp[15]!;
      return { x: ((p.x * vp[0]! + p.y * vp[4]! + p.z * vp[8]! + vp[12]!) / w) * 0.5 + 0.5, y: ((p.x * vp[1]! + p.y * vp[5]! + p.z * vp[9]! + vp[13]!) / w) * 0.5 + 0.5, w };
    };
    for (let i = this.waves.length - 1; i >= 0 && out.length < 3; i--) {
      const v = this.waves[i]!;
      const f = waveFront((now - v.born) / 1000);
      if (f.s <= 0) {
        if (now - v.born > (W.travel + W.fade) * 1000) this.waves.splice(i, 1);
        continue;
      }
      const at = (m: number): Vec3 => ({ x: v.from.x + v.dir.x * m, y: v.from.y + v.dir.y * m, z: v.from.z + v.dir.z * m });
      if (Math.hypot(v.from.x - cam.x, v.from.z - cam.z) > HEAT_HAZE.range) continue;
      const p0 = proj(at(W.start));
      const p1 = proj(at(v.range));
      if (p1.w <= 0.05) continue;
      const halfW = (Math.tan(((v.angle / 2) * Math.PI) / 180) * v.range * p5 * 0.5) / p1.w;
      // Stronger while its front is still near the muzzle (the one firing sees their own shot leave), easing to ampPx.
      const amp = W.ampPx * f.s * (1 + W.nearBoost * (1 - f.front) ** 2);
      const k = Math.max(1, v.range * W.wavesPerM) * 2 * Math.PI;
      const seed = (v.born % 1000) / 159;
      const lenPx = p0.w > 0.05 ? Math.hypot((p1.x - p0.x) * aspect, p1.y - p0.y) * heightPx : 0;
      if (lenPx < halfW * heightPx * 1.5) out.push({ a: [p1.x * aspect, p1.y, 0, 0], b: [Math.max(halfW, 0.05), amp, k, seed], c: [2, f.front, 0, 0] });
      else out.push({ a: [p0.x * aspect, p0.y, p1.x * aspect, p1.y], b: [halfW, amp, k, seed], c: [1, f.front, 0, 0] });
    }
    return out;
  }

  /** Whether the middle of a column can be seen from the camera (nothing solid in between). */
  private visible(cam: Vec3, col: HeatColumn): boolean {
    const mx = col.x - cam.x;
    const my = col.y + col.h * 0.4 - cam.y;
    const mz = col.z - cam.z;
    const dist = Math.hypot(mx, my, mz);
    if (dist < 0.5) return true;
    const reach = dist - col.w - 0.4;
    if (reach <= 0) return true;
    const hit = this.raycast({ x: cam.x, y: cam.y, z: cam.z }, { x: mx / dist, y: my / dist, z: mz / dist }, reach);
    return !hit;
  }

  /** The pass on `camera`, or off (null). Made on first use. */
  private attach(camera: Camera | null): void {
    if (this.attachedTo === camera) return;
    if (this.attachedTo && this.pp) detachQuietly(this.attachedTo, this.pp);
    this.attachedTo = null;
    this.stats.attached = false;
    if (!camera) return;
    const pp = this.pass();
    // Not before its shader is ready: attached, the frame is drawn into the pass's target and a pass that can't draw
    // yet would leave the screen blank (one blank frame is a flash).
    if (!pp.isReady()) return;
    const engine = this.scene.getEngine();
    this.place = attachLast(camera, pp, this.place);
    // Alone on the camera (Medium: no other pass), the frame is drawn into its target instead of the canvas: give it the
    // canvas's multisampling so edges stay smooth while the haze shows.
    const first = (camera as unknown as { _postProcesses: (PostProcess | null)[] })._postProcesses.find((p) => !!p) === pp;
    const maxSamples = (engine.getCaps() as { maxMSAASamples?: number }).maxMSAASamples ?? 1;
    pp.samples = first ? Math.max(1, Math.min(4, maxSamples)) : 1;
    this.attachedTo = camera;
    this.stats.attached = true;
  }

  /** The pass, made (and its shader started compiling) the first time it is asked for, unattached. */
  private pass(): PostProcess {
    const engine = this.scene.getEngine();
    if (!this.pp) {
      const pp = new PostProcess(NAME, NAME, ['spotA', 'spotB', 'spotC', 'count', 'phase', 'aspect', 'texel'], [], 1, null, Texture.BILINEAR_SAMPLINGMODE, engine, false);
      pp.onApply = (effect) => {
        const w = engine.getRenderWidth();
        const h = engine.getRenderHeight();
        effect.setFloatArray4('spotA', this.a);
        effect.setFloatArray4('spotB', this.b);
        effect.setFloatArray4('spotC', this.c);
        effect.setFloat('count', this.count);
        effect.setFloat('phase', this.phase);
        effect.setFloat('aspect', w / Math.max(1, h));
        effect.setFloat2('texel', 1 / Math.max(1, w), 1 / Math.max(1, h));
      };
      this.pp = pp;
    }
    return this.pp;
  }

  /** Columns drawn now (tests). */
  get columns(): number {
    return this.count;
  }

  dispose(): void {
    this.attach(null);
    this.pp?.dispose();
    this.pp = null;
    this.fireSpots.clear();
    this.blasts.length = 0;
    this.waves.length = 0;
    this.exhausts.clear();
    this.sources.clear();
  }
}
