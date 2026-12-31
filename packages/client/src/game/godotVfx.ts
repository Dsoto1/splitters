import type { Scene } from '@babylonjs/core/scene';
import type { Camera } from '@babylonjs/core/Cameras/camera';
import { Effect } from '@babylonjs/core/Materials/effect';
import { ShaderMaterial } from '@babylonjs/core/Materials/shaderMaterial';
import { Texture } from '@babylonjs/core/Materials/Textures/texture';
import { RawTexture } from '@babylonjs/core/Materials/Textures/rawTexture';
import { Constants } from '@babylonjs/core/Engines/constants';
import { Mesh } from '@babylonjs/core/Meshes/mesh';
import { VertexData } from '@babylonjs/core/Meshes/mesh.vertexData';
import '@babylonjs/core/Meshes/thinInstanceMesh';
import { Buffer } from '@babylonjs/core/Buffers/buffer';
import { Matrix, Quaternion, Vector2, Vector3, Vector4 } from '@babylonjs/core/Maths/math.vector';
import { Color3 } from '@babylonjs/core/Maths/math.color';
import { versioned } from '../assetUrl.ts';
import { frameWay, type FrameWay } from './frameFit.ts';
import { AT, GAVE, curveAt, curveNumbers } from './muzzleFlash.ts';
import { GOVERN_NEAR, farBlastAmount, farBlastShare, governed, governedStride, governor } from './frameGovernor.ts';
import { Frustum } from '@babylonjs/core/Maths/math.frustum';
import { Plane } from '@babylonjs/core/Maths/math.plane';
import { fireballColors } from './fxMap.ts';
import { perfOn } from './perfSwitches.ts';
import { SMOKE_EFFECTS, fireHidesShading, hidesShading, isFireEffect } from './shadingVeil.ts';

/**
 * Plays Binbun's hit and explosion effects (CC0 Godot 4 packs; the full editions, content/vfx.json). The packs
 * draw everything in shaders and GPU particles, no pictures, so
 * tools/content/prepare-vfx.mjs writes each effect out whole as data
 * (public/vfx/hit_fx.json, explosion_fx.json): its particle emitters with
 * their settings, the meshes they draw, the materials (which shader, its
 * uniforms, its noise and gradient textures as settings) and the animation
 * that starts them. This is a small player for that data:
 *
 * - the particles, simulated here the way Godot's ParticleProcessMaterial
 *   does (emission shapes, direction and spread, speed, gravity, damping,
 *   radial acceleration, angles, scale, colour ramps and alpha curves, the
 *   sub-emitters that leave smoke behind flying bits), drawn as thin
 *   instances of the emitter's mesh, one draw per emitter;
 * - the meshes the animation moves and scales (glows, shock spheres);
 * - each pack shader rewritten in GLSL below (they read the particle's
 *   colour and alpha exactly as the Godot shaders read COLOR);
 * - the noise textures made from their FastNoiseLite settings (close in
 *   character, not bit-identical).
 *
 * Godot's lights are left out (a real light costs every pixel here).
 */

type Json = Record<string, unknown>;
interface Pack {
  effects: Record<string, { set?: string; root: Json; nodes: Json[]; animations: Record<string, { length: number; loop?: number; tracks: Track[] }> }>;
}
interface Track {
  type: string;
  path: string;
  interp?: number;
  keys: { times?: { '@PackedFloat32Array': number[] }; transitions?: { '@PackedFloat32Array': number[] }; values?: unknown[]; update?: number };
}

const BASE = `${import.meta.env.BASE_URL}vfx/`;
/** Marks effect meshes: the atmosphere leaves them out of shadows (atmosphere.ts `worldly`). */
const EFFECT = { effect: true };
const packs = new Map<string, Promise<Pack | null>>();
/** Fetch a pack's effects once ('hit_fx', 'explosion_fx', 'electric_fx' …). */
export function loadVfxPack(name: string): Promise<Pack | null> {
  let p = packs.get(name);
  if (!p) {
    p = fetch(versioned(`${BASE}${name}.json`))
      .then((r) => (r.ok ? (r.json() as Promise<Pack>) : null))
      .catch(() => null);
    packs.set(name, p);
  }
  return p;
}
const loaded = new Map<string, Pack>();

// ------------------------------------------------------------------ small helpers for the data

const num = (v: unknown, d: number): number => (typeof v === 'number' ? v : d);
const bool = (v: unknown, d: boolean): boolean => (typeof v === 'boolean' ? v : d);
const ctorKeys = new Map<string, string>();
const ctor = (v: unknown, name: string): number[] | null => {
  if (!v || typeof v !== 'object') return null;
  let key = ctorKeys.get(name);
  if (key === undefined) ctorKeys.set(name, (key = `@${name}`));
  const a = (v as Record<string, unknown>)[key];
  return Array.isArray(a) ? (a as number[]) : null;
};
const vec3 = (v: unknown, d: [number, number, number]): [number, number, number] => {
  const a = ctor(v, 'Vector3');
  return a ? [a[0]!, a[1]!, a[2]!] : d;
};
const vec2 = (v: unknown, d: [number, number]): [number, number] => {
  const a = ctor(v, 'Vector2');
  return a ? [a[0]!, a[1]!] : d;
};
const color = (v: unknown, d: [number, number, number, number]): [number, number, number, number] => {
  const a = ctor(v, 'Color');
  return a ? [a[0]!, a[1]!, a[2]!, a[3] ?? 1] : d;
};
/** "#rrggbb" as a Godot colour (linear-ish 0..1 channels, alpha 1). */
const hexColor = (hex: string): [number, number, number, number] => {
  const n = Number.parseInt(hex.replace('#', ''), 16);
  return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255, 1];
};
const packed = (v: unknown): number[] => {
  if (!v || typeof v !== 'object') return [];
  for (const k of ['@PackedFloat32Array', '@PackedColorArray', '@PackedVector2Array']) {
    const a = (v as Record<string, unknown>)[k];
    if (Array.isArray(a)) return a as number[];
  }
  return [];
};
const curveOf = (v: unknown): number[][] | null => {
  const c = v as Json | null;
  if (!c) return null;
  const curve = (c.type === 'CurveTexture' ? c.curve : c) as Json | null;
  const data = curve?._data;
  if (!Array.isArray(data)) return null;
  const pts: number[][] = [];
  for (let i = 0; i + 2 < data.length; i += 5) {
    const p = ctor(data[i], 'Vector2');
    if (p) pts.push([p[0]!, p[1]!, num(data[i + 1], 0), num(data[i + 2], 0)]);
  }
  return pts;
};
/** A CurveXYZTexture's three curves, or one curve used for all three. */
const scaleCurves = (v: unknown): [number[][] | null, number[][] | null, number[][] | null] | null => {
  const c = v as Json | null;
  if (!c) return null;
  if (c.type === 'CurveXYZTexture') return [curveOf(c.curve_x), curveOf(c.curve_y), curveOf(c.curve_z)];
  const one = curveOf(c);
  return [one, one, one];
};
interface Gradient {
  offsets: number[];
  colors: number[];
}
const gradientOf = (v: unknown): Gradient | null => {
  const t = v as Json | null;
  const g = (t?.gradient ?? null) as Json | null;
  if (!t) return null;
  if (!g) return { offsets: [0, 1], colors: [0, 0, 0, 1, 1, 1, 1, 1] };
  const offsets = packed(g.offsets);
  const colors = packed(g.colors);
  return { offsets: offsets.length ? offsets : [0, 1], colors: colors.length ? colors : [0, 0, 0, 1, 1, 1, 1, 1] };
};
function sampleGradient(g: Gradient, x: number, out: number[]): number[] {
  curveNumbers[AT] = x;
  return gradientAt(g, out);
}

/** The same at `curveNumbers[AT]`. */
function gradientAt(g: Gradient, out: number[]): number[] {
  const x = curveNumbers[AT]!;
  const { offsets, colors } = g;
  const n = offsets.length;
  if (x <= offsets[0]!) {
    for (let k = 0; k < 4; k++) out[k] = colors[k]!;
    return out;
  }
  for (let i = 0; i + 1 < n; i++) {
    const a = offsets[i]!;
    const b = offsets[i + 1]!;
    if (x > b) continue;
    const t = b > a ? (x - a) / (b - a) : 0;
    for (let k = 0; k < 4; k++) out[k] = colors[i * 4 + k]! + (colors[(i + 1) * 4 + k]! - colors[i * 4 + k]!) * t;
    return out;
  }
  for (let k = 0; k < 4; k++) out[k] = colors[(n - 1) * 4 + k]!;
  return out;
}

/** Godot's ease(): the transition curve between animation keys. */
function ease(x: number, c: number): number {
  if (x < 0) x = 0;
  if (x > 1) x = 1;
  if (c > 0) return c < 1 ? 1 - Math.pow(1 - x, 1 / c) : Math.pow(x, c);
  if (c < 0) return x < 0.5 ? Math.pow(x * 2, -c) * 0.5 : (1 - Math.pow(1 - (x - 0.5) * 2, -c)) * 0.5 + 0.5;
  return 0;
}

const trackVec = { '@Vector3': [0, 0, 0] };
/** A track's "node:property", split once. */
const trackPaths = new WeakMap<Track, readonly [string | undefined, string | undefined]>();
function trackPath(tr: Track): readonly [string | undefined, string | undefined] {
  let r = trackPaths.get(tr);
  if (!r) {
    const [a, b] = tr.path.split(':');
    trackPaths.set(tr, (r = [a, b]));
  }
  return r;
}
function set3(to: number[], from: readonly number[]): void {
  to[0] = from[0]!;
  to[1] = from[1]!;
  to[2] = from[2]!;
}

/** A value track at time t (linear with Godot's transitions; discrete tracks step). */
function trackAt(tr: Track, t: number): unknown {
  const times = tr.keys.times?.['@PackedFloat32Array'] ?? [];
  const values = tr.keys.values ?? [];
  const trans = tr.keys.transitions?.['@PackedFloat32Array'] ?? [];
  if (!times.length) return undefined;
  if (t <= times[0]!) return values[0];
  let i = 0;
  while (i + 1 < times.length && t >= times[i + 1]!) i++;
  if (i + 1 >= times.length || tr.keys.update === 1 || tr.keys.update === 2) return values[i];
  const a = values[i];
  const b = values[i + 1];
  const f = ease((t - times[i]!) / (times[i + 1]! - times[i]!), trans[i] ?? 1);
  if (typeof a === 'number' && typeof b === 'number') return a + (b - a) * f;
  const va = ctor(a, 'Vector3');
  const vb = ctor(b, 'Vector3');
  if (va && vb) {
    // A scratch the caller copies at once (GodotVfx.advance): no new object a track a frame.
    const o = trackVec['@Vector3'];
    for (let k = 0; k < 3; k++) o[k] = va[k]! + (vb[k]! - va[k]!) * f;
    return trackVec;
  }
  return f < 0.5 ? a : b;
}

// ------------------------------------------------------------------ noise (FastNoiseLite settings → a tileable texture)

function hash(x: number, y: number, s: number): number {
  let h = (x * 374761393 + y * 668265263 + s * 2147483647) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}
/** Periodic gradient-ish value noise (smooth), period p cells. */
function smoothNoise(x: number, y: number, p: number, s: number): number {
  const xi = Math.floor(x);
  const yi = Math.floor(y);
  const xf = x - xi;
  const yf = y - yi;
  const g = (i: number, j: number) => {
    const a = hash(((i % p) + p) % p, ((j % p) + p) % p, s) * Math.PI * 2;
    return [Math.cos(a), Math.sin(a)];
  };
  const dot = (i: number, j: number) => {
    const [gx, gy] = g(xi + i, yi + j);
    return gx! * (xf - i) + gy! * (yf - j);
  };
  const u = xf * xf * xf * (xf * (xf * 6 - 15) + 10);
  const v = yf * yf * yf * (yf * (yf * 6 - 15) + 10);
  const a = dot(0, 0) + (dot(1, 0) - dot(0, 0)) * u;
  const b = dot(0, 1) + (dot(1, 1) - dot(0, 1)) * u;
  return (a + (b - a) * v) * 0.7 + 0.5;
}
/** Periodic cellular (Worley) noise: distance to the nearest feature point. */
function cellNoise(x: number, y: number, p: number, s: number, manhattan: boolean): number {
  const xi = Math.floor(x);
  const yi = Math.floor(y);
  let best = 9;
  for (let j = -1; j <= 1; j++) {
    for (let i = -1; i <= 1; i++) {
      const cx = xi + i;
      const cy = yi + j;
      const px = cx + hash(((cx % p) + p) % p, ((cy % p) + p) % p, s);
      const py = cy + hash(((cx % p) + p) % p, ((cy % p) + p) % p, s + 17);
      const dx = Math.abs(x - px);
      const dy = Math.abs(y - py);
      best = Math.min(best, manhattan ? (dx + dy) * 0.7 : Math.hypot(dx, dy));
    }
  }
  return Math.min(1, best);
}

const noiseCache = new WeakMap<Scene, Map<string, Texture>>();
export function noiseTexture(scene: Scene, spec: Json | null, fold = false): Texture {
  let cache = noiseCache.get(scene);
  if (!cache) noiseCache.set(scene, (cache = new Map()));
  const key = `${fold ? 'f' : ''}${JSON.stringify(spec ?? {})}`;
  const hit = cache.get(key);
  if (hit) return hit;
  const n = (spec?.noise ?? {}) as Json;
  const type = num(n.noise_type, 1);
  const width = num(spec?.width, 512);
  const freq = num(n.frequency, 0.01);
  const fractal = num(n.fractal_type, 1);
  const octaves = fractal === 0 ? 1 : Math.min(4, num(n.fractal_octaves, 5));
  const gain = num(n.fractal_gain, 0.5);
  const pingPong = num(n.fractal_ping_pong_strength, 2);
  const seed = num(n.seed, 0) + 1;
  const manhattan = num(n.cellular_distance_function, 0) === 1;
  // Godot draws the noise at `width` pixels; this makes the same number of features at SIZE.
  const SIZE = 128;
  const period = Math.max(1, Math.round(freq * width));
  const data = new Float32Array(SIZE * SIZE);
  let lo = Infinity;
  let hi = -Infinity;
  for (let y = 0; y < SIZE; y++) {
    for (let x = 0; x < SIZE; x++) {
      let v = 0;
      let amp = 1;
      let total = 0;
      for (let o = 0; o < octaves; o++) {
        const p = period << o;
        const fx = (x / SIZE) * p;
        const fy = (y / SIZE) * p;
        let s = type === 2 ? cellNoise(fx, fy, p, seed + o, manhattan) : smoothNoise(fx, fy, p, seed + o);
        if (fractal === 2) s = 1 - Math.abs(s * 2 - 1);
        // Ping-pong (FastNoiseLite's fourth fractal): the noise folded back and forth into bands. Only for the
        // ports that ask (ShaderPort.pingPong): the toxic cloud was fitted by eye to the plain noise.
        else if (fractal === 3 && fold) {
          const t = s * 2 * pingPong;
          const f = t - Math.floor(t * 0.5) * 2;
          s = f < 1 ? f : 2 - f;
        }
        v += s * amp;
        total += amp;
        amp *= gain;
      }
      v /= total;
      data[y * SIZE + x] = v;
      lo = Math.min(lo, v);
      hi = Math.max(hi, v);
    }
  }
  const invert = bool(spec?.invert, false);
  const rgba = new Uint8Array(SIZE * SIZE * 4);
  const asNormal = bool(spec?.as_normal_map, false);
  const bump = num(spec?.bump_strength, 8);
  const h = (x: number, y: number) => {
    let v = (data[(((y % SIZE) + SIZE) % SIZE) * SIZE + (((x % SIZE) + SIZE) % SIZE)]! - lo) / Math.max(1e-6, hi - lo);
    return invert ? 1 - v : v;
  };
  for (let y = 0; y < SIZE; y++) {
    for (let x = 0; x < SIZE; x++) {
      const i = (y * SIZE + x) * 4;
      if (asNormal) {
        const dx = (h(x + 1, y) - h(x - 1, y)) * bump * 0.25;
        const dy = (h(x, y + 1) - h(x, y - 1)) * bump * 0.25;
        const l = Math.hypot(dx, dy, 1);
        rgba.set([((-dx / l) * 0.5 + 0.5) * 255, ((-dy / l) * 0.5 + 0.5) * 255, ((1 / l) * 0.5 + 0.5) * 255, 255], i);
      } else {
        const v = Math.round(h(x, y) * 255);
        rgba.set([v, v, v, 255], i);
      }
    }
  }
  const tex = RawTexture.CreateRGBATexture(rgba, SIZE, SIZE, scene, true, false, Texture.TRILINEAR_SAMPLINGMODE);
  tex.wrapU = Texture.WRAP_ADDRESSMODE;
  tex.wrapV = Texture.WRAP_ADDRESSMODE;
  cache.set(key, tex);
  return tex;
}

/** A GradientTexture2D (the flare's soft spot), drawn into a small texture. */
function gradientTexture(scene: Scene, spec: Json): Texture {
  let cache = noiseCache.get(scene);
  if (!cache) noiseCache.set(scene, (cache = new Map()));
  const key = `g${JSON.stringify(spec)}`;
  const hit = cache.get(key);
  if (hit) return hit;
  const SIZE = 64;
  const g = gradientOf(spec) ?? { offsets: [0, 1], colors: [0, 0, 0, 1, 1, 1, 1, 1] };
  const radial = num(spec.fill, 0) === 1;
  const square = num(spec.fill, 0) === 2;
  const from = vec2(spec.fill_from, [0, 0]);
  const to = vec2(spec.fill_to, [1, 0]);
  const rgba = new Uint8Array(SIZE * SIZE * 4);
  const c: number[] = [0, 0, 0, 0];
  const len = Math.hypot(to[0] - from[0], to[1] - from[1]) || 1;
  for (let y = 0; y < SIZE; y++) {
    for (let x = 0; x < SIZE; x++) {
      const u = (x + 0.5) / SIZE;
      const v = (y + 0.5) / SIZE;
      // Godot's fills: linear along from→to, radial round `from`, or square round it (a gate's shape).
      const t = square
        ? Math.max(Math.abs(u - from[0]), Math.abs(v - from[1])) / (Math.max(Math.abs(to[0] - from[0]), Math.abs(to[1] - from[1])) || 1)
        : radial
          ? Math.hypot(u - from[0], v - from[1]) / len
          : ((u - from[0]) * (to[0] - from[0]) + (v - from[1]) * (to[1] - from[1])) / (len * len);
      sampleGradient(g, Math.min(1, Math.max(0, t)), c);
      rgba.set([c[0]! * 255, c[1]! * 255, c[2]! * 255, c[3]! * 255], (y * SIZE + x) * 4);
    }
  }
  const tex = RawTexture.CreateRGBATexture(rgba, SIZE, SIZE, scene, false, false, Texture.BILINEAR_SAMPLINGMODE);
  tex.wrapU = Texture.CLAMP_ADDRESSMODE;
  tex.wrapV = Texture.CLAMP_ADDRESSMODE;
  cache.set(key, tex);
  return tex;
}

/** A picture a pack's effect samples (Vol. 1 packs), shipped beside its JSON (public/vfx/<pack>_<name>.webp). */
function packTexture(scene: Scene, file: string): Texture {
  let cache = noiseCache.get(scene);
  if (!cache) noiseCache.set(scene, (cache = new Map()));
  const key = `t${file}`;
  const hit = cache.get(key);
  if (hit) return hit;
  const tex = new Texture(versioned(`${BASE}${file}`), scene, false, true, Texture.TRILINEAR_SAMPLINGMODE);
  tex.wrapU = Texture.WRAP_ADDRESSMODE;
  tex.wrapV = Texture.WRAP_ADDRESSMODE;
  cache.set(key, tex);
  return tex;
}

// ------------------------------------------------------------------ meshes (Godot's primitive meshes, with their UVs)

/** Each base mesh's vertex data, taken once (every piece of it gets its own copy on the GPU). */
const baseData = new WeakMap<Mesh, VertexData>();

/**
 * A playing effect's mesh: a base mesh's shape, with its settings. Not `clone()`: that deep-copies the
 * source's properties, about a millisecond a mesh, every time an effect plays. Not the base's geometry either:
 * thin instances keep their matrix, colour and extra buffers on the geometry, so pieces sharing one drew with
 * whichever piece set its buffers last, and drew nothing once that piece was gone (two fires of one kind, a
 * lasting effect started after the same effect was warmed: its MeshInstance parts, a fire's `Core`, vanished).
 */
function pieceOf(base: Mesh, name: string): Mesh {
  const mesh = new Mesh(name, base.getScene());
  let data = baseData.get(base);
  if (!data) baseData.set(base, (data = VertexData.ExtractFromMesh(base, false, true)));
  data.applyToMesh(mesh, false);
  mesh.isPickable = false;
  mesh.alwaysSelectAsActiveMesh = true;
  mesh.doNotSyncBoundingInfo = true;
  return mesh;
}

/**
 * `mesh`'s thin instances from one buffer: Babylon's own matrix buffer (which it sends as far as instances live, fills
 * again after a lost context and lets go with the mesh) with our two attributes in it as well.
 */
function oneBuffer(mesh: Mesh, all: Float32Array, room: number): void {
  const buffer = new Buffer(mesh.getEngine(), all, true, PIECE_NUMBERS, false, true);
  for (let i = 0; i < 4; i++) mesh.setVerticesBuffer(buffer.createVertexBuffer(`world${i}`, i * 4, 4));
  mesh.setVerticesBuffer(buffer.createVertexBuffer('pcolor', 16, 4));
  mesh.setVerticesBuffer(buffer.createVertexBuffer('pextra', 20, 4));
  const store = (mesh as unknown as { _thinInstanceDataStorage: { matrixBuffer: Buffer; matrixData: Float32Array; matrixBufferSize: number; instancesCount: number } })._thinInstanceDataStorage;
  store.matrixBuffer = buffer;
  store.matrixData = all;
  store.matrixBufferSize = all.length;
  store.instancesCount = room;
}

/** The meshes of one part of a playing effect (a second for Godot's draw_pass_2) and the buffers its pieces are written in. */
interface Piece {
  /** What it can be used for again: its base mesh, second pass, and room (PiecePool). */
  readonly key: string;
  readonly mesh: Mesh;
  readonly mesh2: Mesh | null;
  readonly matrices: Float32Array;
  readonly colors: Float32Array;
  readonly extras: Float32Array;
  /** From one piece to the next in `matrices`, and in `colors` and `extras`: numbers. */
  readonly step: { matrix: number; rest: number };
}

/** A piece in one buffer: its matrix (16 numbers), its colour (4) and its extras (4) (PiecePool.together). */
const PIECE_NUMBERS = 24;

/**
 * The parts of effects that have ended, kept for the next effect that has them (docs/perf/2026-12-29-effects-reuse): a
 * part's mesh, its copy of the shape on the card and its instance buffers were made anew at every burst, most of what a
 * burst costs as it begins. A kept one is out of the scene (Scene.removeMesh), as one disposed is, and comes back at
 * the end of its list, as a new one does: the picture is drawn in the same order. `?perfoff=fxreuse`: made anew.
 */
export class PiecePool {
  /** Parts kept at most, of every kind together: past it the one ended longest ago goes. */
  static readonly MAX = 256;
  /** And of one kind (many parts of many effects are the same quad). */
  static readonly PER_KIND = 32;
  readonly on = perfOn('fxreuse');
  /** A part's matrices, colours and extras in one buffer, sent once a picture and only as far as pieces live; else three. */
  readonly together = perfOn('fxonebuffer');
  made = 0;
  reused = 0;
  private readonly kept = new Map<string, Piece[]>();
  /** In the order they ended. */
  private readonly order = new Set<Piece>();

  constructor(private readonly scene: Scene) {
    // Babylon makes the buffers of what is in the scene again after a lost graphics context: not these.
    const engine = scene.getEngine();
    const drop = () => this.dispose();
    const lost = engine.onContextLostObservable.add(drop);
    const back = engine.onContextRestoredObservable.add(drop);
    // Nor does the scene's end take what isn't in it (the engine is the next match's too).
    scene.onDisposeObservable.add(() => {
      lost?.remove();
      back?.remove();
      this.dispose();
    });
  }

  /** Parts kept now (tests). */
  get size(): number {
    return this.order.size;
  }

  /** A part named `name` with room for `cap` pieces of `base` (and of `base2`), in the scene, off, with nothing in it. */
  take(base: Mesh, base2: Mesh | null, cap: number, prop: boolean, name: string, name2: string): Piece {
    // (Room in eights: a far explosion throws fewer pieces by its distance, and every count was a kind of its own.)
    const room = this.on && !prop ? Math.ceil(cap / 8) * 8 : cap;
    const key = `${base.uniqueId}/${base2?.uniqueId ?? ''}/${prop ? 'prop' : room}`;
    const list = this.kept.get(key);
    const old = list?.pop();
    if (old) {
      this.order.delete(old);
      this.reused++;
      old.mesh.name = name;
      if (prop) {
        // It draws nothing until it has its place (a burst begun after this picture's effects were moved).
        old.matrices.fill(0);
        old.extras.fill(0);
        old.mesh.thinInstanceBufferUpdated('matrix');
        if (!this.together) old.mesh.thinInstanceBufferUpdated('pextra');
      }
      this.scene.addMesh(old.mesh);
      if (old.mesh2) {
        old.mesh2.name = name2;
        this.scene.addMesh(old.mesh2);
      }
      return old;
    }
    this.made++;
    const all = this.together ? new Float32Array(room * PIECE_NUMBERS) : null;
    const matrices = all ? (prop ? all.subarray(0, 16) : all) : new Float32Array(room * 16);
    const colors = all ? (prop ? all.subarray(16, 20) : all.subarray(16)) : new Float32Array(room * 4);
    const extras = all ? all.subarray(20) : new Float32Array(room * 4);
    const make = (from: Mesh, as: string): Mesh => {
      const mesh = pieceOf(from, as);
      mesh.metadata = EFFECT;
      mesh.setEnabled(false);
      // (A prop's colour is always white.)
      if (prop) colors.fill(1);
      if (all) {
        oneBuffer(mesh, all, room);
        return mesh;
      }
      mesh.thinInstanceSetBuffer('matrix', matrices, 16, false);
      mesh.thinInstanceSetBuffer('pcolor', colors, 4, prop);
      mesh.thinInstanceSetBuffer('pextra', extras, 4, false);
      return mesh;
    };
    const mesh = make(base, name);
    return { key, mesh, mesh2: base2 ? make(base2, name2) : null, matrices, colors, extras, step: all ? { matrix: PIECE_NUMBERS, rest: PIECE_NUMBERS } : { matrix: 16, rest: 4 } };
  }

  /** The effect has ended: kept, or gone. */
  give(p: Piece): void {
    const drop = (x: Piece) => {
      x.mesh.dispose();
      x.mesh2?.dispose();
    };
    let list = this.kept.get(p.key);
    if (!this.on || (list && list.length >= PiecePool.PER_KIND) || p.mesh.isDisposed()) {
      drop(p);
      return;
    }
    for (const m of p.mesh2 ? [p.mesh, p.mesh2] : [p.mesh]) {
      m.setEnabled(false);
      this.scene.removeMesh(m);
    }
    if (!list) this.kept.set(p.key, (list = []));
    list.push(p);
    this.order.add(p);
    if (this.order.size <= PiecePool.MAX) return;
    const oldest = this.order.values().next().value!;
    this.order.delete(oldest);
    const of = this.kept.get(oldest.key)!;
    of.splice(of.indexOf(oldest), 1);
    drop(oldest);
  }

  dispose(): void {
    for (const p of this.order) {
      p.mesh.dispose();
      p.mesh2?.dispose();
    }
    this.order.clear();
    this.kept.clear();
  }
}

function godotMesh(scene: Scene, spec: Json, name: string): Mesh {
  const type = String(spec.type);
  const positions: number[] = [];
  const normals: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];
  const grid = (cols: number, rows: number) => {
    for (let j = 0; j < rows; j++) {
      for (let i = 0; i < cols; i++) {
        const a = j * (cols + 1) + i;
        indices.push(a, a + 1, a + cols + 1, a + 1, a + cols + 2, a + cols + 1);
      }
    }
  };
  if (type === 'QuadMesh' || type === 'PlaneMesh') {
    const [w, h] = vec2(spec.size, type === 'PlaneMesh' ? [2, 2] : [1, 1]);
    const off = vec3(spec.center_offset, [0, 0, 0]);
    const orient = num(spec.orientation, type === 'PlaneMesh' ? 1 : 2);
    const sx = Math.min(16, num(spec.subdivide_width, 0)) + 1;
    const sy = Math.min(16, num(spec.subdivide_depth, 0)) + 1;
    for (let j = 0; j <= sy; j++) {
      for (let i = 0; i <= sx; i++) {
        const u = i / sx;
        const v = j / sy;
        const a = (u - 0.5) * w;
        const b = (0.5 - v) * h;
        // FACE_Z: XY plane facing +Z; FACE_Y: XZ plane facing +Y (v runs to -Z); FACE_X: ZY plane facing +X.
        if (orient === 2) positions.push(a + off[0], b + off[1], off[2]), normals.push(0, 0, 1);
        else if (orient === 1) positions.push(a + off[0], off[1], -b + off[2]), normals.push(0, 1, 0);
        else positions.push(off[0], b + off[1], -a + off[2]), normals.push(1, 0, 0);
        uvs.push(u, v);
      }
    }
    grid(sx, sy);
  } else if (type === 'SphereMesh') {
    const r = num(spec.radius, 0.5);
    const height = num(spec.height, 1);
    const hemi = bool(spec.is_hemisphere, false);
    const seg = Math.max(8, Math.min(32, num(spec.radial_segments, 64) / 2));
    const rings = Math.max(4, Math.min(16, num(spec.rings, 32) / 2));
    for (let j = 0; j <= rings; j++) {
      const v = j / rings;
      // Godot's sphere: v = 0 at the top; a hemisphere stops at the equator.
      const lat = hemi ? (v * Math.PI) / 2 : v * Math.PI;
      const y = Math.cos(lat) * (hemi ? height : height / 2);
      const rr = Math.sin(lat) * r;
      for (let i = 0; i <= seg; i++) {
        const u = i / seg;
        const a = u * Math.PI * 2;
        const x = Math.sin(a) * rr;
        const z = Math.cos(a) * rr;
        positions.push(x, y, z);
        const n = new Vector3(x / r, y / Math.max(1e-6, hemi ? height : height / 2), z / r).normalize();
        normals.push(n.x, n.y, n.z);
        uvs.push(u, v);
      }
    }
    grid(seg, rings);
  } else if (type === 'TorusMesh') {
    // A ring lying flat (round Y): u round the ring, v round its tube.
    const inner = num(spec.inner_radius, 0.5);
    const outer = num(spec.outer_radius, 1);
    const R = (inner + outer) / 2;
    const r = (outer - inner) / 2;
    const seg = Math.max(8, Math.min(32, num(spec.rings, 64)));
    const side = Math.max(4, Math.min(12, num(spec.ring_segments, 32)));
    for (let j = 0; j <= side; j++) {
      const v = j / side;
      const b = v * Math.PI * 2;
      for (let i = 0; i <= seg; i++) {
        const u = i / seg;
        const a = u * Math.PI * 2;
        const ca = Math.cos(a);
        const sa = Math.sin(a);
        positions.push(ca * (R + r * Math.cos(b)), r * Math.sin(b), sa * (R + r * Math.cos(b)));
        normals.push(ca * Math.cos(b), Math.sin(b), sa * Math.cos(b));
        uvs.push(u, v);
      }
    }
    grid(seg, side);
  } else {
    // Cylinders and tube trails: open tubes along Y, v = 0 at the top. Godot puts a cylinder's side in the top half
    // of its UVs (v 0..0.5; the caps take the rest), and the packs' shaders are written for that.
    const top = type === 'TubeTrailMesh' ? num(spec.radius, 0.5) : num(spec.top_radius, 0.5);
    const bottom = type === 'TubeTrailMesh' ? num(spec.radius, 0.5) : num(spec.bottom_radius, 0.5);
    const height = type === 'TubeTrailMesh' ? num(spec.section_length, 0.2) * num(spec.sections, 5) : num(spec.height, 2);
    const seg = Math.max(6, Math.min(24, num(spec.radial_segments, 24)));
    // Zaps bend their tubes along their length: those need the rings they were made with (capped).
    const rings = Math.max(4, Math.min(32, num(spec.rings, 4)));
    for (let j = 0; j <= rings; j++) {
      const v = j / rings;
      const y = (0.5 - v) * height;
      const rr = top + (bottom - top) * v;
      for (let i = 0; i <= seg; i++) {
        const u = i / seg;
        const a = u * Math.PI * 2;
        positions.push(Math.sin(a) * rr, y, Math.cos(a) * rr);
        normals.push(Math.sin(a), (bottom - top) / Math.max(1e-6, height), Math.cos(a));
        uvs.push(u, type === 'TubeTrailMesh' ? v : v * 0.5);
      }
    }
    grid(seg, rings);
  }
  const vd = new VertexData();
  vd.positions = positions;
  vd.normals = normals;
  vd.uvs = uvs;
  vd.indices = indices;
  const mesh = new Mesh(name, scene);
  vd.applyToMesh(mesh, true);
  mesh.isPickable = false;
  mesh.alwaysSelectAsActiveMesh = true;
  mesh.doNotSyncBoundingInfo = true;
  return mesh;
}

// ------------------------------------------------------------------ the shaders, rewritten from the packs (GLSL)

/** Each pack shader: its uniforms (name → default), how it blends, and its fragment code (after `common`). */
interface ShaderPort {
  uniforms: Record<string, number | number[]>;
  samplers?: string[];
  blend: 'add' | 'mix' | 'cut';
  cut?: number;
  cull?: boolean;
  billboardUniform?: boolean;
  /** The shader turns its quads to the camera itself (Godot's billboard written into its vertex()). */
  billboard?: boolean;
  lit?: boolean;
  vertex?: string;
  fragment: string;
  /** GLSL functions the bodies call (put before main in both stages). */
  helpers?: string;
  /** Its ping-pong noises are folded into bands as FastNoiseLite makes them (else drawn as plain noise). */
  pingPong?: boolean;
  /**
   * A blast's piece (the `explosion_*` shaders, smoke trails): it fades out as it nears the camera (NEAR_FADE), drawn
   * blended over the scene without writing depth, never as a solid card. From inside a blast its fireball and smoke
   * cards filled the view as flat opaque slabs, hiding the room's walls and floor (owner, 2026-11-27).
   */
  near?: boolean;
}

/** A blast's pieces (ShaderPort.near) are gone this close to the camera (m) and whole from NEAR_FADE[1] on. */
export const NEAR_FADE = [0.6, 2.8] as const;

const PORTS: Record<string, ShaderPort> = {
  // ---- hits
  four_point_star: {
    uniforms: { primary_color: [1, 1, 1], secondary_color: [1, 0.8, 0.4], emission: 2, emission_mult: 1, star_shape: 2, star_smoothness: 0.1 },
    blend: 'add',
    fragment: `
      vec2 uv = abs(vUV * 2.0 - 1.0);
      float decay = vColor.a;
      float value = clamp(pow(uv.x, u_star_shape * decay) + pow(uv.y, u_star_shape * decay), 0.0, 2.0);
      // No smoothness is a hard edge (smoothstep with equal edges is undefined in GLSL).
      value = u_star_smoothness < 0.001 ? 1.0 - step(0.95, value) : smoothstep(0.95, 0.95 - u_star_smoothness, value);
      outColor = mix(u_secondary_color, u_primary_color, value) * vColor.rgb * u_emission * u_emission_mult;
      outAlpha = value;`,
  },
  flare: {
    uniforms: { primary_color: [1, 1, 1], secondary_color: [1, 0.8, 0.4], emission: 2, emission_mult: 1, streaks_amount: 4, variance1_amplitude: 12, variance2_amplitude: 5, edge_hardness: 0.5, edge_position: 0.1 },
    samplers: ['flare_texture'],
    blend: 'add',
    cull: false,
    billboardUniform: true,
    fragment: `
      float flare = texture2D(flare_texture, vUV).r;
      flare = pow(flare, 8.0) * 0.8;
      vec2 c = vUV - 0.5;
      float angle = atan(c.x, c.y);
      float idOff = vExtra.x;
      float streaks = pow(cos((angle + idOff) * u_streaks_amount) * 0.5 + 0.5, 16.0);
      streaks *= sin((angle + idOff) * u_variance1_amplitude) * 0.5 + 0.5;
      float value = overlay(flare, streaks);
      value = max(value, flare * 0.5);
      value *= 0.5 + (sin((angle + idOff) * u_variance2_amplitude + idOff) * 0.5 + 0.5) * 0.5;
      value = smoothstep(mix(0.0, u_edge_position, u_edge_hardness), mix(1.0, u_edge_position + 0.01, u_edge_hardness), value);
      outColor = mix(u_secondary_color, u_primary_color, value) * vColor.rgb * u_emission * vColor.a * u_emission_mult;
      outAlpha = value;`,
  },
  streaks: {
    uniforms: { primary_color: [1, 1, 1], secondary_color: [1, 0.8, 0.4], emission: 2, emission_mult: 1, streaks1_count: 5, streaks2_count: 11, streaks_fade: 0.4, streaks_thickness: 0.5, center_radius: 0.1, fade_radius: 0.4 },
    blend: 'add',
    billboardUniform: true,
    fragment: `
      vec2 c = vUV - 0.5;
      float angle = atan(c.x, c.y);
      float radius = length(c) * 2.0;
      float viewOffset = vNormal.x * 0.5 + 0.5;
      if (vNormal.z > 0.0) viewOffset = 1.0 - viewOffset;
      viewOffset *= 6.2831853;
      float s1 = sin(angle * u_streaks1_count + viewOffset + u_time);
      float s2 = sin(angle * u_streaks2_count - viewOffset - u_time);
      float value = overlay(s1, s2);
      value -= (1.0 - radius) * u_streaks_fade;
      value *= 1.0 - (radius - value * u_streaks_thickness);
      float mask = max(1.0 - radius, 0.0);
      value *= mask;
      value = min(value, mask);
      value = smoothstep(0.1, 1.0, value);
      value *= pow(clamp((radius - u_center_radius) / (u_fade_radius - u_center_radius), 0.0, 1.0), 4.0);
      outColor = mix(u_secondary_color, u_primary_color, value) * vColor.rgb * u_emission * u_emission_mult;
      outAlpha = value * vColor.a;`,
  },
  glow: {
    uniforms: { primary_color: [1, 1, 1], secondary_color: [1, 0.8, 0.4], emission: 2, emission_mult: 1 },
    blend: 'add',
    fragment: `
      float fresnel = clamp(pow(max(dot(normalize(vNormal), normalize(vView)), 0.0), 8.0), 0.0, 1.0);
      outColor = mix(u_secondary_color, u_primary_color, fresnel) * vColor.a * u_emission * u_emission_mult;
      outAlpha = fresnel;`,
  },
  impact_core: {
    uniforms: { primary_color: [1, 1, 1], secondary_color: [1, 0.8, 0.4], emission: 2, emission_mult: 1, alpha_as_factor: 0, grow_factor: 0.5, streak_amount: 7, clearance: 0, variance_amplitude: 10, variance_strength: 0.1, edge_hardness: 0.5, edge_position: 0.5 },
    blend: 'mix',
    billboardUniform: true,
    fragment: `
      vec2 c = vUV * 2.0 - 1.0;
      float radius = length(c);
      float angle = atan(c.x, c.y);
      float factor = u_alpha_as_factor > 0.5 ? vColor.a : u_grow_factor;
      factor = factor * 4.0 - 1.0;
      float offset = (abs(sin(angle * (u_streak_amount * 0.5) + u_time)) * radius) + u_clearance;
      offset += (sin(angle * u_variance_amplitude) * radius) * u_variance_strength;
      radius += offset * 0.5;
      float value = 1.0 - abs(radius * 2.0 - factor);
      value *= max(pow(max(1.0 - radius, 0.0), 0.1), 0.0);
      value = smoothstep(mix(0.0, u_edge_position, u_edge_hardness), mix(1.0, u_edge_position + 0.01, u_edge_hardness), value);
      outColor = mix(u_secondary_color, u_primary_color, value) * vColor.rgb * u_emission * u_emission_mult;
      outAlpha = value;`,
  },
  impact_slash: {
    uniforms: { primary_color: [1, 1, 1], secondary_color: [1, 0.6, 0.2], emission: 2, emission_mult: 1, pinch_amount: 0.4, alpha_as_factor: 0, animation_factor: 0.5, noise_scale: [1, 0.4], edge_hardness: 0.8 },
    samplers: ['noise_texture'],
    blend: 'mix',
    fragment: `
      float factor = u_alpha_as_factor > 0.5 ? vColor.a : u_animation_factor;
      vec2 s = (1.0 - vUV - vec2(0.5, 0.0)) * vec2(2.0, 1.0);
      float r = length(s);
      float gradient = pow(max(1.0 - vUV.y, 0.0), 0.5) * 2.0;
      r /= (1.0 - u_pinch_amount) + gradient * u_pinch_amount;
      float idOff = vExtra.x / 3.14159265;
      float noise = texture2D(noise_texture, (vUV + vec2(0.0, factor) + idOff) * u_noise_scale).r;
      float shape = (r - noise * 0.5) * 2.0;
      float value = 1.0 - abs(shape * 2.0 - (factor * 4.0 - 1.0));
      value *= clamp(1.0 - shape * shape * shape, 0.0, 1.0) * gradient;
      value *= pow(max(factor, 0.0), 0.1);
      value *= min(vUV.y * 8.0, 1.0);
      value = smoothstep(mix(0.0, 0.19, u_edge_hardness), mix(1.0, 0.2, u_edge_hardness), value);
      outColor = mix(u_secondary_color, u_primary_color, value) * vColor.rgb * u_emission * u_emission_mult;
      outAlpha = value;`,
  },
  impact_sphere: {
    uniforms: { primary_color: [1, 1, 1], secondary_color: [1, 0.8, 0.4], emission: 2, emission_mult: 1, alpha_as_factor: 0, animation_factor: 0.5, scroll: [0.2, 0.2], edge_hardness: 0.5, edge_position: 0.5, noise_displacement: 0.2, displacement: 0.2 },
    samplers: ['noise_texture'],
    blend: 'add',
    cull: false,
    vertex: `
      float pole = max(uv.y, 1.0 - uv.y) * 2.0 - 1.0;
      pole = 1.0 - pow(pole, 8.0);
      float nz = min(texture2D(noise_texture, uv + u_scroll * u_time).r, 1.0) * pole;
      float factor = u_alpha_as_factor > 0.5 ? pcolor.a : max(u_animation_factor, 0.0);
      p += n * nz * u_noise_displacement * factor;
      p += n * u_displacement * factor;`,
    fragment: `
      float pole = max(vUV.y, 1.0 - vUV.y) * 2.0 - 1.0;
      pole = 1.0 - pow(pole, 8.0);
      float noise = min(texture2D(noise_texture, vUV + u_scroll * u_time).r, 1.0) * pole;
      float factor = u_alpha_as_factor > 0.5 ? vColor.a : max(u_animation_factor, 0.0);
      noise += (1.0 - factor) * 2.0 - 1.0;
      float value = smoothstep(mix(0.0, u_edge_position, u_edge_hardness), mix(1.0, u_edge_position + 0.01, u_edge_hardness), clamp(noise, 0.0, 1.0));
      vec3 col = mix(u_secondary_color, u_primary_color, value) * u_emission * u_emission_mult;
      if (!gl_FrontFacing) col = u_secondary_color;
      outColor = col * u_emission;
      outAlpha = value;`,
  },
  spiral_dust: {
    uniforms: { primary_color: [1, 1, 1], secondary_color: [1, 0.8, 0.4], emission: 4, emission_mult: 1, alpha_as_factor: 0, grow_factor: 0.5, streak_count: 3, streak_twist: 3, streak_exponent: 2, streak_scroll: 3, noise_scroll: 0.2, noise_twist: 2, spiral_noise_scale: [1, 1], edge_hardness: 0, edge_position: 0.5 },
    samplers: ['noise_texture'],
    blend: 'add',
    fragment: `
      vec2 c = vUV * 2.0 - 1.0;
      float angle = atan(c.x, c.y);
      float radius = clamp(length(c), 0.0, 1.0);
      vec2 nuv = vec2((angle + radius * u_noise_twist) / 6.2831853, radius - u_time * u_noise_scroll);
      float noise = texture2D(noise_texture, nuv * u_spiral_noise_scale).r;
      float spiral = abs(sin((angle * (u_streak_count * 0.5) + vExtra.x) + (radius * u_streak_twist) - u_time * u_streak_scroll));
      spiral = pow(spiral, u_streak_exponent);
      float factor = u_alpha_as_factor > 0.5 ? vColor.a : u_grow_factor;
      float mask = radius + (1.0 - spiral) * 0.05;
      mask = max(1.0 - abs(mask * 2.0 - factor * 3.0), 0.0) * (1.0 - mask);
      mask = clamp(sqrt(max(mask, 0.0)), 0.0, 1.0);
      noise *= mask * spiral;
      noise = pow(noise, 4.0) * 10.0;
      noise = smoothstep(mix(0.0, u_edge_position, u_edge_hardness), mix(1.0, u_edge_position + 0.01, u_edge_hardness), noise);
      outColor = mix(u_secondary_color, u_primary_color, noise) * vColor.rgb * u_emission * u_emission_mult;
      outAlpha = sqrt(max(noise, 0.0)) * vColor.a;`,
  },
  // ---- explosions
  explosion_bits: {
    uniforms: { primary_color: [1, 1, 1], secondary_color: [1, 1, 1], emission: 2 },
    near: true,
    blend: 'cut',
    cut: -1,
    fragment: `
      outColor = mix(u_secondary_color, u_primary_color, vColor.a) * u_emission;
      outAlpha = 1.0;`,
  },
  explosion_core: {
    uniforms: { primary_color: [1, 1, 1], emission: 3, noise_scale: [1, 1], noise_scroll: [0, 0.2], noise_shape: 1 },
    samplers: ['noise_texture'],
    near: true,
    blend: 'cut',
    cut: 0.1,
    cull: false,
    vertex: `
      float nz = texture2D(noise_texture, uv * 2.0).r;
      p += n * nz * 0.4 * (1.0 - pcolor.a);`,
    fragment: `
      float noise = texture2D(noise_texture, vUV * 2.0 * u_noise_scale + u_time * u_noise_scroll).r;
      noise = pow(noise, u_noise_shape);
      outAlpha = clamp((noise + 1.0) - ((1.0 - vColor.a) * 2.0), 0.0, 1.0);
      outColor = u_primary_color * 20.0;`,
  },
  explosion_impact: {
    uniforms: { primary_color: [1, 1, 1], emission: 2, effect_decay: 0, noise_scale: [1, 1], noise_scroll: [0, 0.2], noise_shape: 1, streak_amount: 7 },
    samplers: ['noise_texture'],
    near: true,
    blend: 'add',
    cut: 0.2,
    cull: false,
    fragment: `
      float noise = texture2D(noise_texture, vUV * 2.0 * u_noise_scale + u_time * u_noise_scroll).r;
      noise = pow(noise, u_noise_shape);
      float wave = sin(vUV.x * 6.2831853 * u_streak_amount);
      float decay = 1.0 - vColor.a;
      float y = vUV.y * 4.0 - 1.0;
      float shape = 1.0 - abs((y - ((1.0 - decay) - 0.25)) + wave * 0.25 * decay);
      shape = (shape - 0.75) / 0.25;
      float value = shape - (2.0 - noise) * (0.2 + pow(decay, 2.0) * 0.8);
      outAlpha = max(value, 0.0);
      outColor = u_primary_color * u_emission;`,
  },
  explosion_rings: {
    uniforms: { primary_color: [1, 1, 1], secondary_color: [1, 1, 1], emission: 2, noise_scale: [1, 1], noise_scroll: [0, 0.2], noise_shape: 1 },
    samplers: ['noise_texture'],
    near: true,
    blend: 'add',
    cut: 0.2,
    cull: false,
    fragment: `
      float decay = 1.0 - vColor.a;
      float mask = 1.0 - abs(vUV.y * 4.0 - 1.0);
      float noise = texture2D(noise_texture, (vUV * vec2(2.0, 1.0) * u_noise_scale) + u_noise_scroll * u_time).r;
      noise = pow(noise, u_noise_shape);
      float value = max(mask - (1.0 - noise) - decay, 0.0);
      outColor = (gl_FrontFacing ? u_primary_color : u_secondary_color) * u_emission;
      outAlpha = value;`,
  },
  explosion_smoke: {
    uniforms: { effect_decay: 0, is_particle: 1, primary_color: [1, 1, 1], secondary_color: [1, 1, 1], tertiary_color: [0.13, 0.13, 0.13], emission: 2, noise_scale: [1, 1], extra_scale: [1, 1], noise_scroll: [0, 0.2], use_stepped_shading: 1, shadow_steps: 3, displacement_amount: 0.2, pole_displacement_amount: 0 },
    samplers: ['smoke_texture', 'normal_texture'],
    near: true,
    blend: 'cut',
    cut: 0.5,
    lit: true,
    vertex: `
      float rnd = pcolor.r;
      vec2 nuv = (uv + rnd + u_noise_scroll * u_time) * u_noise_scale;
      float nz = texture2D(smoke_texture, nuv).r;
      float mask = sin(uv.y * 3.14159265);
      p += n * nz * u_displacement_amount * mask;
      p += n * pow(mask - 1.0, 3.0) * u_pole_displacement_amount;`,
    fragment: `
      float rnd = vColor.r;
      float decay = u_is_particle > 0.5 ? (1.0 - vColor.a * (1.0 - max(u_effect_decay, vExtra.y))) : max(u_effect_decay, vExtra.y);
      vec2 nuv = (vUV + rnd + u_noise_scroll * u_time) * u_noise_scale * u_extra_scale;
      float noise = texture2D(smoke_texture, nuv).r;
      float nv = max((1.0 - noise) - clamp(decay * 2.0, 0.0, 1.0), 0.0);
      nv = smoothstep(0.0, 0.5, nv);
      vec3 albedo = mix(u_tertiary_color, u_primary_color, nv);
      outAlpha = clamp((1.0 + noise) - (min(decay, 1.0) * 2.0), 0.0, 1.0);
      // Lit in steps (toon smoke): the sun on the perturbed normal, plus the sky.
      vec3 nm = texture2D(normal_texture, nuv).rgb * 2.0 - 1.0;
      vec3 N = normalize(normalize(vNormal) + nm * 0.6);
      float light = max(dot(N, -u_sunDir), 0.0);
      if (u_use_stepped_shading > 0.5) light = floor(light * u_shadow_steps) / (u_shadow_steps - 1.0);
      outColor = albedo * (u_ambient + u_sunColor * light) + albedo * nv * u_emission;
      // Smoke is dark grey, not black. A floor, so what is brighter already stays as it is.
      outColor = max(outColor, u_tertiary_color * SMOKE_LIFT * (u_ambient + u_sunColor * light));`,
  },
  explosion_sphere: {
    uniforms: { effect_decay: 0, primary_color: [1, 1, 1], secondary_color: [1, 1, 1], emission: 2, noise_scale: [1, 1], noise_scroll: [-0.2, 0.2], noise_shape: 1, noise_twist: 0.5 },
    samplers: ['noise_texture'],
    near: true,
    blend: 'cut',
    cut: 0.001,
    vertex: `
      vec2 nuv = uv * u_noise_scale + u_noise_scroll * u_time;
      nuv.x += nuv.y * u_noise_twist;
      float value = texture2D(noise_texture, nuv).r;
      float decay = max(u_effect_decay, pextra.y);
      p += n * value * 0.4 * sin(uv.y * 3.14159265) + n * decay;`,
    fragment: `
      vec2 nuv = vUV * u_noise_scale + u_noise_scroll * u_time;
      nuv.x += nuv.y * u_noise_twist;
      float value = texture2D(noise_texture, nuv).r;
      float decay = max(u_effect_decay, vExtra.y);
      outAlpha = clamp(value - decay, 0.0, 1.0);
      outColor = mix(u_secondary_color, u_primary_color, max(value - decay, 0.0)) * u_emission;`,
  },
  explosion_trails: {
    uniforms: { primary_color: [1, 1, 1], secondary_color: [1, 1, 1], emission: 2, noise_scale: [1, 1], noise_scroll: [0, 0.2] },
    samplers: ['noise_texture'],
    near: true,
    blend: 'add',
    cut: 0.2,
    vertex: `
      float wave = sin((uv.x + uv.y - u_time) * 6.2831853 * 2.0) * 0.5 + 0.5;
      p += n * wave * 0.2 * (uv.y * 2.0);`,
    fragment: `
      float decay = 1.0 - vColor.a;
      float noise = texture2D(noise_texture, vUV).r;
      float value = overlay(1.0 - vUV.y * 2.0, noise);
      outAlpha = max(value - decay, 0.0);
      outColor = mix(u_secondary_color, u_primary_color, smoothstep(0.0, 1.0, value)) * u_emission;`,
  },
  smoke_trail: {
    uniforms: { tertiary_color: [0.13, 0.13, 0.13] },
    samplers: ['noise_texture'],
    near: true,
    blend: 'cut',
    cut: 0.1,
    lit: true,
    billboardUniform: true,
    fragment: `
      float radius = length(vUV * 2.0 - 1.0);
      float noise = texture2D(noise_texture, vUV * 0.5 + vColor.r).r;
      float value = noise - (1.0 - vColor.a) - pow(radius, 4.0);
      outAlpha = clamp(value, 0.0, 1.0);
      outColor = u_tertiary_color * SMOKE_LIFT * (u_ambient + u_sunColor * 0.6);`,
  },
};

// ---- Electric FX (Binbun VFX Vol. 2): the pack's own glow and impact sphere differ from the hit pack's
PORTS['ElectricFX/glow'] = {
  uniforms: { primary_color: [1, 1, 1], secondary_color: [0, 0.84, 1], emission: 2, exponent: 4 },
  blend: 'add',
  fragment: `
      float fresnel = clamp(pow(max(dot(normalize(vView), normalize(vNormal)), 0.0), u_exponent), 0.0, 1.0);
      outColor = mix(u_secondary_color, u_primary_color, fresnel) * u_emission;
      outAlpha = fresnel * vColor.a * vExtra.w;`,
};
PORTS['ElectricFX/impact_sphere'] = {
  uniforms: { primary_color: [1, 1, 1], emission: 2, noise_scale: [1, 1], edge_hardness: 0.5 },
  samplers: ['noise_texture'],
  blend: 'mix',
  fragment: `
      float noise = texture2D(noise_texture, vUV * u_noise_scale).r;
      float a = smoothstep(1.0 - vColor.a, 1.0, noise);
      a = smoothstep(0.5 * u_edge_hardness, 1.0 - 0.5 * u_edge_hardness, a);
      outColor = u_primary_color * u_emission;
      outAlpha = a * vExtra.w;`,
};
/** A bolt: a tall tube bent into a zigzag along its length (Y), dissolving into its noise as it fades. */
PORTS.zap = {
  uniforms: { primary_color: [1, 1, 1], secondary_color: [0, 0.84, 1], noise_scale: [1, 1], noise_strength: 0.4, frequency: 0.4, amplitude: 0.4, zap_shape: 1 },
  samplers: ['noise_texture'],
  blend: 'cut',
  cut: 0.5,
  cull: false,
  vertex: `
      // Metres along the bolt (Godot reads the world height of a bolt standing up; ours may lie along any line).
      float y = p.y * length(fw[1].xyz) / max(length(fw[0].xyz), 1e-4);
      float motion = u_time * 0.1;
      float rnd = pcolor.r;
      vec4 w;
      for (int i = 0; i < 4; i++) {
        float fr = (i == 1 || i == 3) ? u_frequency * 1.5 : u_frequency;
        float off = i == 0 ? motion + rnd : i == 1 ? 3.14159265 - motion - rnd : i == 2 ? -3.14159265 + motion + rnd : -6.2831853 - motion - rnd;
        float wave = abs(fract(y * fr + off) * 2.0 - 1.0) - 0.5;
        if (u_zap_shape > 2.5) wave = wave * wave * wave * wave * wave * 30.0;
        else if (u_zap_shape > 1.5) wave = wave * wave * wave * 6.0;
        w[i] = wave;
      }
      vec2 offset = vec2(w.x + w.y, w.z + w.w);
      float mask = pow(max(1.0 - uv.y * 2.0, 0.0), 0.5);
      p.xz += offset * u_amplitude * mask * (1.0 + (1.0 - pcolor.a));
      float detail = texture2D(noise_texture, vec2(uv.x, y) * u_noise_scale).r * u_noise_strength * mask;
      p.xz += n.xz * detail * offset;`,
  fragment: `
      float fresnel = pow(max(dot(normalize(vView), normalize(vNormal)), 0.0), 2.0);
      float noise = texture2D(noise_texture, vec2(vUV.x, vUV.y * 2.0) * u_noise_scale).r;
      float a = step(1.0 - vColor.a * vExtra.w, noise);
      a = clamp(a * (vUV.y * 4.0), 0.0, 1.0);
      outColor = mix(u_secondary_color, u_primary_color, step(0.5, fresnel)) * 3.0;
      outAlpha = a;`,
};
/** Short zaps crackling round a ball or an impact: tubes pinched at both ends, wiggling. */
PORTS.electric_particle = {
  uniforms: { primary_color: [1, 1, 1], secondary_color: [0, 0.84, 1], emission: 2, noise_scale: [1, 1], frequency: 1.5, amplitude: 0.3, edge_hardness: 1, edge_position: 0 },
  samplers: ['noise_texture'],
  blend: 'cut',
  cut: 0.5,
  cull: false,
  vertex: `
      float mask = 1.0 - abs(uv.y * 4.0 - 1.0);
      float motion = u_time * 0.1;
      float rnd = pcolor.r;
      float w1 = abs(fract(uv.y * 2.0 * u_frequency + motion + rnd) * 2.0 - 1.0) - 0.5;
      float w2 = abs(fract(uv.y * 2.0 * u_frequency + 3.14159265 + motion - rnd) * 2.0 - 1.0) - 0.5;
      p.xz *= mask;
      p.xz += vec2(w1, w2) * u_amplitude;`,
  fragment: `
      float fresnel = pow(max(dot(normalize(vView), normalize(vNormal)), 0.0), 2.0);
      float noise = texture2D(noise_texture, vUV * u_noise_scale).r;
      noise -= 1.0 - vColor.a * vExtra.w;
      noise *= fresnel;
      noise -= u_edge_position;
      float a = u_edge_hardness >= 0.999 ? step(0.0001, noise) : smoothstep(0.0, 1.0 - u_edge_hardness, noise);
      float value = mix(fresnel, step(0.6, fresnel), u_edge_hardness);
      outColor = mix(u_secondary_color, u_primary_color, value) * u_emission;
      outAlpha = a;`,
};
/** The scorch ring where a bolt lands: a ragged ring of light running out over the ground. */
PORTS.ground_impact = {
  uniforms: { primary_color: [1, 1, 1], secondary_color: [0, 0.84, 1], emission: 2, impact_frequency: 4, grow_amount: 0.5, edge_hardness: 0.5, edge_position: 0.5 },
  blend: 'mix',
  cull: false,
  fragment: `
      vec2 c = vUV * 2.0 - 1.0;
      float radius = length(c);
      float angle = atan(c.x, c.y);
      float r = vColor.r;
      float f = u_impact_frequency;
      float wave = (sin(angle * f + radius + r * 3.14159265) * 0.5 + 0.5) * 2.0
        + (sin(angle * f * 1.76 - radius - r * 0.5) * 0.5 + 0.5) * 1.5
        + (sin(angle * f * 3.14159265 + radius + r * 3.14159265) * 0.5 + 0.5)
        + (sin(angle * (f * 10.0 + 1.0) + radius - r * 0.5) * 0.5 + 0.5) * 0.2;
      float factor = max(1.0 - vColor.a * vExtra.w, 1e-3);
      float value = radius + wave * 0.1;
      value -= u_grow_amount - factor;
      value = max(1.0 - abs(value / factor), 0.0);
      value = clamp((value - u_edge_position) / (1.0 - u_edge_position), 0.0, 1.0);
      float a = smoothstep(0.1 * u_edge_hardness, 1.0 - 0.9 * u_edge_hardness, value);
      value = mix(value, floor(value * 4.0) / 3.0, u_edge_hardness);
      outColor = mix(u_secondary_color, u_primary_color, value) * 0.5 * (1.0 + value * u_emission);
      outAlpha = a;`,
};
/** Light streaking up from where a bolt lands. */
PORTS.ground_streaks = {
  uniforms: { primary_color: [1, 1, 1], emission: 4, streaks_frequency: 8, edge_hardness: 0.5, edge_position: 0.5 },
  blend: 'add',
  cull: false,
  fragment: `
      float y = vUV.y;
      float sf = u_streaks_frequency;
      float wave = (sin(vUV.x * 6.2831853 * sf + u_time) * 0.5 + 0.5) * 2.0
        + (sin(vUV.x * 6.2831853 * (sf + 1.0) - u_time) * 0.5 + 0.5) * 2.0
        + (sin(vUV.x * 6.2831853 * (sf * 8.0) + u_time) * 0.5 + 0.5);
      float value = clamp(y - wave * 0.1, 0.0, 1.0);
      value = min(value, y);
      float ep = pow(u_edge_position, 3.0);
      value = clamp((value - ep) / (1.0 - ep), 0.0, 1.0);
      float a = smoothstep(0.009 * u_edge_hardness, 1.0 - 0.99 * u_edge_hardness, value) * vColor.a * vExtra.w;
      outColor = u_primary_color * u_emission * 2.0;
      outAlpha = a;`,
};

// ---- Flame FX (Binbun VFX Vol. 2): camera-facing flames
/** A flame tongue: a soft disc eaten by scrolling noise in world space, hot at birth, cooling to its second colour. */
PORTS.fire_particle = {
  uniforms: { primary_color: [1, 0.72, 0.29], secondary_color: [0.69, 0, 0.18], emission: 4, color_curve: 1, noise_scale: [1, 1], noise_scroll: [0, 1], flame_density: 0.5, wobble_amount: 1, wobble_frequency: 12, wobble_scroll: 4, edge_hardness: 0.9, edge_position: 0.2, effect_amount: 1, speed_scale: 1 },
  samplers: ['noise_texture'],
  blend: 'mix',
  billboard: true,
  fragment: `
      float wobble = sin(vWorld.y * u_wobble_frequency - (u_time * u_wobble_scroll * u_speed_scale)) * (u_wobble_amount * 0.1);
      vec2 scroll = u_noise_scroll * u_time * u_speed_scale;
      vec2 wuv = ((vWorld.xy + vWorld.zz * 0.5) * u_noise_scale + vec2(wobble, 0.0)) * vec2(-1.0, 1.0);
      float off = texture2D(noise_texture, wuv * 0.5).r * 0.1;
      float noise = texture2D(noise_texture, wuv + vec2(0.0, off) - scroll).r;
      float mask = max((1.0 - length(vUV * 2.0 - 1.0)) - (1.0 - vColor.a), 0.0);
      float value = noise * mask;
      value += pow(mask, (1.0 - u_flame_density) * 8.0) * pow(vColor.a, 8.0);
      value -= 1.0 - u_effect_amount * vExtra.w;
      value = clamp(value, 0.0, 1.0);
      value = smoothstep(u_edge_position, mix(1.0, u_edge_position + 0.01, u_edge_hardness), value);
      vec3 col = mix(u_primary_color, u_secondary_color, pow(max(vColor.r, 0.0), u_color_curve));
      outColor = col * u_emission * (1.0 - vColor.r);
      outAlpha = value;`,
};
/** The flame's bright heart: a soft disc under scrolling noise. */
PORTS.fire_core = {
  uniforms: { primary_color: [1, 0.72, 0.29], secondary_color: [0.69, 0, 0.18], emission: 4, noise_scale: [1, 1], noise_scroll: [0, 1], flame_scale: [1, 1], edge_hardness: 0.9, edge_position: 0.2, effect_amount: 1, speed_scale: 1 },
  samplers: ['noise_texture'],
  blend: 'mix',
  billboard: true,
  fragment: `
      vec2 scroll = u_noise_scroll * u_time * u_speed_scale;
      float mask = max(1.0 - length(vUV * 2.0 - 1.0), 0.0);
      float noise = texture2D(noise_texture, (vUV * u_flame_scale * u_noise_scale) + scroll).r;
      float value = (mask * 4.0 - (1.0 - noise)) / 4.0;
      value -= 1.0 - u_effect_amount * vExtra.w;
      value = clamp(value, 0.0, 1.0);
      value = smoothstep(u_edge_position, mix(1.0, u_edge_position + 0.01, u_edge_hardness), value);
      outColor = u_primary_color * u_emission;
      outAlpha = value;`,
};

// ---- Binbun VFX Vol. 1 (Poison, Ice, Magic Orbs, Projectiles, Portal, Smoke …): one family of shaders shared by
// the packs: up to three scrolling noise masks blended together, coloured between two or three colours, lit
// softly and glowing (EMISSION), faded by the particle's alpha.
const VOL1_HELPERS = `
float blendf(float a, float b, float mode) {
  if (mode < 0.5) return a + b;
  if (mode < 1.5) return a - b;
  if (mode < 2.5) return a * b;
  if (mode < 3.5) return min(a, b);
  if (mode < 4.5) return max(a, b);
  if (mode < 5.5) return 1.0 - (1.0 - a) * (1.0 - b);
  if (mode < 6.5) return a < 0.5 ? 2.0 * a * b : 1.0 - 2.0 * (1.0 - a) * (1.0 - b);
  if (mode < 7.5) return b < 0.5 ? 2.0 * a * b : 1.0 - 2.0 * (1.0 - a) * (1.0 - b);
  if (mode < 8.5) return b < 0.5 ? 2.0 * a * b + a * a * (1.0 - 2.0 * b) : sqrt(max(a, 0.0)) * (2.0 * b - 1.0) + 2.0 * a * (1.0 - b);
  if (mode < 9.5) return a / max(1.0 - b, 1e-3);
  if (mode < 10.5) return 1.0 - (1.0 - a) / max(b, 1e-3);
  return a + b - 1.0;
}
vec2 uvAlign(vec2 uv, float m) {
  if (m < 0.5) return uv;
  if (m < 1.5) return uv.yx;
  if (m < 2.5) return vec2(1.0 - uv.x, uv.y);
  return vec2(1.0 - uv.y, uv.x);
}
vec2 uvRadial(vec2 uv) {
  vec2 c = uv - 0.5;
  return vec2(atan(c.x, c.y) / 6.2831853, length(c));
}
vec2 uvRotate(vec2 uv, float a) {
  mat2 r = mat2(vec2(sin(a), -cos(a)), vec2(cos(a), sin(a)));
  return (uv - 0.5) * r + 0.5;
}
float maskOne(sampler2D tex, vec2 uv, vec2 scale, vec2 scroll, float radial, float rot, float offset) {
  vec2 mapped = (radial > 0.5 ? uvRadial(uv) : uv) * scale + vec2(offset);
  vec2 muv = uvRotate(uvAlign(mapped, u_uv_alignment) + vec2(u_time * u_time_scale) * scroll, u_time * rot);
  return texture2D(tex, muv).r;
}
float vol1Mask(vec2 uv, float offset) {
  float m = maskOne(mask1_texture, uv, u_mask1_scale, u_mask1_scroll, u_mask1_radial, u_mask1_rotation, offset);
  if (u_use_mask2 > 0.5) m = mix(m, blendf(m, maskOne(mask2_texture, uv, u_mask2_scale, u_mask2_scroll, u_mask2_radial, u_mask2_rotation, 0.0), u_mask2_blend_mode), u_mask2_strength);
  if (u_use_mask3 > 0.5) m = mix(m, blendf(m, maskOne(mask3_texture, uv, u_mask3_scale, u_mask3_scroll, u_mask3_radial, u_mask3_rotation, 0.0), u_mask3_blend_mode), u_mask3_strength);
  return m;
}`;
const VOL1_UNIFORMS = {
  mask1_scroll: [0, 0], mask1_scale: [1, 1], mask1_radial: 0, mask1_rotation: 0,
  use_mask2: 0, mask2_scroll: [0, 0], mask2_scale: [1, 1], mask2_strength: 0, mask2_blend_mode: 0, mask2_radial: 0, mask2_rotation: 0,
  use_mask3: 0, mask3_scroll: [0, 0], mask3_scale: [1, 1], mask3_strength: 0, mask3_blend_mode: 0, mask3_radial: 0, mask3_rotation: 0,
  primary_color: [1, 1, 1], secondary_color: [0.5, 0.5, 0.5], tertiary_color: [0.2, 0.2, 0.2], use_tertiary: 0, color_smoothness: 0.5,
  displacement_scale: 0, displacement_offset: 0.5, time_scale: 1, uv_alignment: 0, emission_strength: 2,
  alpha_smoothness: 0.954, alpha_multiplier: 0.954, alpha_mode: 0, alpha_cutoff: 0.05, edge_cutoff: [0, 0, 0, 0],
} as Record<string, number | number[]>;
/** Fragment of the family: `offset` is the particle's own random (particle) or none; `lit` mixes in the scene's light. */
const vol1Fragment = (offset: string, tertiaryMixesB = false) => `
      float m = vol1Mask(vUV, ${offset});
      float cm = smoothstep(0.5 - u_color_smoothness * 0.5, 0.5 + u_color_smoothness * 0.5, m);
      vec3 albedo = ${tertiaryMixesB ? 'mix(mix(u_secondary_color, u_primary_color, pow(cm, 2.0)), u_tertiary_color, vColor.b)' : 'u_use_tertiary > 0.5 ? mix(u_tertiary_color, u_secondary_color, pow(cm, 3.0)) : mix(u_secondary_color, u_primary_color, pow(cm, 3.0))'};
      // Godot lights these (toon-ish) and adds EMISSION = albedo × strength: the sun, the sky and the glow.
      outColor = albedo * (u_ambient * 0.8 + u_sunColor * 0.35) + albedo * u_emission_strength * 0.5;
      // (Godot's clamp(lo, hi, mask) is min(hi, mask).)
      float am = min(0.5 + u_alpha_smoothness * 0.5, m);
      float a = clamp(pow(am, 3.0) * u_alpha_multiplier * vColor.a * vExtra.w, 0.0, 1.0);
      if (vUV.x < u_edge_cutoff.x || vUV.y < u_edge_cutoff.y || vUV.x > 1.0 - u_edge_cutoff.z || vUV.y > 1.0 - u_edge_cutoff.w) a = 0.0;
      if (u_alpha_mode > 0.5 && a < u_alpha_cutoff) a = 0.0;
      outAlpha = a;`;
const vol1Vertex = (offset: string) => `
      p += n * (vol1Mask(uv, ${offset}) - u_displacement_offset) * u_displacement_scale;`;
PORTS.transparent = {
  uniforms: VOL1_UNIFORMS,
  samplers: ['mask1_texture', 'mask2_texture', 'mask3_texture'],
  helpers: VOL1_HELPERS,
  blend: 'mix',
  billboardUniform: true,
  vertex: vol1Vertex('0.0'),
  fragment: vol1Fragment('0.0'),
};
PORTS.particle = { ...PORTS.transparent, vertex: vol1Vertex('pcolor.r'), fragment: vol1Fragment('vColor.r') };
PORTS.opaque = { ...PORTS.transparent, blend: 'cut', cut: 0.05 };
/**
 * Magic Area VFX: areas of light on the ground (a jump pad's lift). The family's shader, but the pack leans on Godot's
 * glow pass as the Loot pack does: its masks multiply down to a few per cent of alpha, which without that pass could
 * not be seen even at night. So here it is light added to the scene, unlit, and lifted (AREA_LIFT).
 */
PORTS['magic_areas/transparent'] = {
  ...PORTS.transparent,
  blend: 'add',
  cull: false,
  pingPong: true,
  fragment: `${vol1Fragment('0.0')}
      outColor = albedo * u_emission_strength;
      outAlpha = clamp(a * 3.0, 0.0, 1.0);`,
};
/** Smoke: the family's masks, its third colour mixed in by the particle's blue (darker puffs). */
PORTS.smoke = { ...PORTS.transparent, vertex: '', fragment: vol1Fragment('vColor.r', true) };
/** A fresnel glow (a shell round an orb): bright at the rim through its gradient. */
PORTS.glow_fresnel = {
  uniforms: { fresnel_amount: 1, fresnel_exponent: 1, enable_mask: 0, mask_scroll: [0, 0], mask_scale: [1, 1], mask_blend_mode: 0, mask_blend: 0, emission_strength: 1, primary_color: [1, 1, 1], secondary_color: [0.5, 0.5, 0.5], alpha_multiplier: 0.954 },
  samplers: ['fresnel_gradient', 'mask_texture'],
  helpers: VOL1_HELPERS.slice(0, VOL1_HELPERS.indexOf('vec2 uvAlign')),
  blend: 'add',
  fragment: `
      float fres = pow(1.0 - clamp(dot(normalize(vNormal), normalize(vView)), 0.0, 1.0), u_fresnel_amount);
      float value = pow(texture2D(fresnel_gradient, vec2(fres, 0.5)).r, u_fresnel_exponent);
      if (u_enable_mask > 0.5) value = clamp(mix(value, blendf(value, texture2D(mask_texture, vUV * u_mask_scale + vec2(u_time) * u_mask_scroll).r, u_mask_blend_mode), u_mask_blend), 0.0, 1.0);
      outColor = mix(u_secondary_color, u_primary_color, value) * u_emission_strength;
      outAlpha = value * u_alpha_multiplier * vColor.a * vExtra.w;`,
};

// ---- Loot VFX (Binbun VFX Vol. 1): the glow round a pickup waiting to be taken
// The pack leans on Godot's bright colours and glow pass: its flare is 20 % opaque at most and its rings are thin.
// Drawn here with no glow pass they could not be seen, even at night, so the flare and the rings are lifted
// (LOOT_LIFT) and the flare adds its light like the rest (the pack lays it over the scene). Still a faint light: on a
// dark floor a ring and soft streaks in the pickup's colour, on a sunlit pale one little more than a tint.
const LOOT_HELPERS = `
const float LOOT_LIFT = 3.0;
vec2 toPolar(vec2 uv) {
  vec2 d = uv - 0.5;
  return vec2(atan(d.y, d.x) / 6.2831853, length(d) * 2.0);
}
vec3 shiftHue(vec3 c, float s) {
  vec3 g = vec3(0.57735);
  vec3 pr = g * dot(g, c);
  vec3 u = c - pr;
  vec3 v = cross(g, u);
  return u * cos(s * 6.2831853) + v * sin(s * 6.2831853) + pr;
}`;
/** A flare of streaks and a ring, turned to the camera. */
PORTS.billboard_flare = {
  uniforms: { primary_color: [1, 1, 1], secondary_color: [0.5, 0.5, 1], emission: 2, hue_variation: 0.05, flare_streaks: 20, flare_ring: 0.6, flare_amount: 1, edge_hardness: 0 },
  samplers: ['noise_texture'],
  helpers: LOOT_HELPERS,
  blend: 'add',
  billboardUniform: true,
  fragment: `
      vec2 pu = toPolar(vUV);
      float vo = vNormal.x * 4.0;
      float g1 = sin(pu.x * 3.14159265 * (u_flare_streaks * 0.4) + vo + u_time);
      float g2 = -sin(pu.x * 3.14159265 * u_flare_streaks - vo - u_time);
      float value = clamp(g1 * g2, 0.0, 1.0);
      float fm = pow(max(sin(pu.y * 3.14159265), 0.0), 8.0);
      value = pow(value, pu.y * 2.0);
      value = smoothstep(0.4 * u_edge_hardness, mix(1.0, 0.41, u_edge_hardness), value) * fm;
      float ring = max(1.0 - abs(pu.y * 2.0 - 1.0), 0.0);
      value += ring * ring * ring * ring * u_flare_ring;
      value *= u_flare_amount * vExtra.w;
      vec3 col = mix(u_secondary_color, u_primary_color, value);
      col = shiftHue(col, (texture2D(noise_texture, vUV).r * 2.0 - 1.0) * u_hue_variation);
      outColor = col * u_emission;
      outAlpha = value * 0.2 * LOOT_LIFT;`,
};
/** The glowing heart: a fresnel ball, bobbing. */
PORTS.glow_core = {
  uniforms: { primary_color: [1, 1, 1], secondary_color: [0.5, 0.5, 1], emission: 2, hue_variation: 0.05, glow_amount: 1, edge_hardness: 0, fade_bottom: 0, bob_amount: 0.05 },
  samplers: ['noise_texture'],
  helpers: LOOT_HELPERS,
  blend: 'add',
  vertex: `
      p.y += sin(u_time * 2.0) * u_bob_amount;`,
  fragment: `
      float f = pow(max(dot(normalize(vView), normalize(vNormal)), 0.0), 4.0) * u_glow_amount;
      f = smoothstep(0.0, 1.0, f);
      if (u_fade_bottom > 0.01) f = mix(f, f * pow(max((1.0 - vUV.y) * 2.0 - 1.0, 0.0), 0.2), u_fade_bottom);
      vec3 col = mix(u_secondary_color, u_primary_color, f);
      col = shiftHue(col, (texture2D(noise_texture, vUV).r * 2.0 - 1.0) * (min(vUV.y, 1.0 - vUV.y) * 2.0) * u_hue_variation);
      outColor = col * u_emission;
      outAlpha = clamp(f, 0.0, 1.0) * vExtra.w;`,
};
/** Rings and pillars of light: streaks scrolling round a tube. */
PORTS.glow_tube = {
  uniforms: { primary_color: [1, 1, 1], secondary_color: [0.5, 0.5, 1], emission: 2, hue_variation: 0.05, align: 0, edge_hardness: 0, direction: [1, 0], detail_direction: [0, 1], density: 0.6, streaks: 8, scroll: 1, scale: 2, falloff: 4 },
  samplers: ['noise_texture'],
  helpers: LOOT_HELPERS,
  blend: 'add',
  cull: false,
  vertex: `
      p.y += sin(u_time * 2.0) * 0.05;`,
  fragment: `
      float dir = dot(vUV, u_direction);
      float gr = 1.0 - abs(mod((dir - 0.5) * u_scale * 2.0 + u_time * u_scroll, 2.0) - 1.0);
      gr *= gr;
      float fr = abs(dot(normalize(vView), normalize(vNormal)));
      fr = fr * fr * fr;
      float glow = gr * fr;
      vec2 duv = u_align > 0.5 ? vUV.yx : vUV;
      float detail = abs(mod((dot(duv, u_detail_direction) - 0.5) * u_streaks + u_time, 2.0) - 1.0);
      detail = sqrt(detail) * 2.0 - (2.0 - u_density);
      glow *= detail;
      glow = smoothstep(0.03 * u_edge_hardness, mix(0.4, 0.03, u_edge_hardness), glow);
      float noise = texture2D(noise_texture, vUV).r;
      glow = overlay(glow, noise);
      vec3 col = shiftHue(mix(u_secondary_color, u_primary_color, fr), (noise * 2.0 - 1.0) * u_hue_variation);
      outColor = col * (u_emission / 2.0) * LOOT_LIFT;
      outAlpha = clamp(glow, 0.0, 1.0) * vExtra.w;`,
};
/** Sparkles drifting up round it. */
PORTS.particle_star = {
  uniforms: { primary_color: [1, 1, 1], use_texture: 0, lock: 0, emission: 2 },
  samplers: ['particle_texture'],
  blend: 'mix',
  vertex: `
      p.y += sin(u_time * 2.0 + pextra.x) * 0.05;`,
  fragment: `
      float shape;
      if (u_use_texture > 0.5 && u_lock < 0.5) shape = texture2D(particle_texture, vUV).a;
      else shape = smoothstep(1.0, 1.2, length(fract(vUV - 0.5) * 2.0 - 1.0));
      outColor = u_primary_color * u_emission;
      outAlpha = shape * vColor.a * vExtra.w;`,
};

// ---- Portal VFX (Binbun VFX Vol. 1): a swirl with depth in a frame, and the glow licking round its edge
// The swirl is one quad: the shader walks `layers` sheets of noise set back behind it (parallax by the view angle),
// each smaller and fainter, so it reads as a tunnel. Its shape is a picture (a radial gradient: round; a square
// one: a gate), which also bulges the quad. Drawn in the pack's Opaque mode whatever the scene says: between the
// sheets it is the effect's second colour (a portal's pair colour stays plain to see). Not ported: the Warp mode (it
// bends the picture of the scene behind, and effects here have no copy of the screen), the Stencil mode's window
// (the pack's scenes use it: it lets things on the other side show through, half hiding the swirl), and its
// particles (they start from 512 points written into the scene as a float picture and are drawn with a plain
// StandardMaterial3D, neither of which this player reads).
const PORTAL_HELPERS = `
varying vec3 vTanView;
vec2 portalAspect(vec2 uv) {
  vec2 c = uv * 2.0 - 1.0;
  c *= u_size.y < u_size.x ? vec2(1.0, u_size.y / u_size.x) : vec2(u_size.x / u_size.y, 1.0);
  return mod(c / 2.0 - 0.5, vec2(1.0));
}
float portalShape(vec2 uv, float opened) {
  return clamp(texture2D(shape_texture, uv).r / max(opened, 1e-4), 0.0, 1.0);
}`;
/** How coarse a mip of the 128 px noise a pixel covers (the polar mapping has a seam the automatic choice draws as a line). */
const PORTAL_LOD = `
      float lod = max(0.0, log2(max(length(dFdx(vUV)), length(dFdy(vUV))) * 128.0 * 1.5));`;
PORTS.portal = {
  uniforms: {
    size: [2, 2], primary_color: [1, 1, 1], secondary_color: [0.5, 0.5, 1], emission_strength: 2, shape_warp: 0.1, open_amount: 1, density: 0.4, edge_softness: 0.5, shrink_amount: 0.5,
    layers: 8, depth_amount: 1, depth_mult: 1, fade_amount: 1, fade_mult: 1, speed_scale: 1, spin_motion: 0.5, inward_motion: 1, base_motion: 0.2,
  },
  samplers: ['noise_texture', 'shape_texture'],
  helpers: PORTAL_HELPERS,
  blend: 'mix',
  cull: false,
  vertex: `
      // The view from this spot in the quad's own frame (across, up, out), for the fragment's parallax.
      vec3 pv = eye - (fw * vec4(p, 1.0)).xyz;
      vTanView = vec3(dot(pv, normalize(mat3(fw) * vec3(1.0, 0.0, 0.0))), dot(pv, normalize(mat3(fw) * vec3(0.0, 1.0, 0.0))), dot(pv, normalize(mat3(fw) * n)));
      float opened = u_open_amount * (1.0 - pextra.x);
      p += n * ((pow(1.0 - portalShape(uv, opened), 0.2) * 2.0 - 1.0) * 0.2) * opened;`,
  fragment: `
      vec2 uv = portalAspect(vUV);
      // (Opened this far: the pack's open_amount, shut by the handle's setOpen as the portal closes and opens.)
      float opened = max(u_open_amount * (1.0 - vExtra.x), 1e-3);
      vec2 par = vec2(-vTanView.x, vTanView.y) / max(abs(vTanView.z), 0.001);${PORTAL_LOD}
      float tm = u_time * u_speed_scale;
      float value = 0.0;
      for (int i = 0; i < 16; i++) {
        if (float(i) >= u_layers) break;
        float t = float(i) / u_layers;
        vec2 off = par * (t * u_depth_amount * u_depth_mult);
        float circle = portalShape(vUV + off, opened - t * u_shrink_amount);
        circle = clamp((circle - (0.5 - u_density)) / (1.5 - u_density), 0.0, 1.0);
        vec2 nuv = uv + off;
        vec2 motion = vec2(tm) * (t + u_base_motion) * vec2(u_spin_motion, u_inward_motion) + vec2(t, 0.0);
        vec2 c2 = nuv * 4.0 - 2.0;
        vec2 q = vec2(atan(c2.x, c2.y) / 2.0, length(c2)) / 3.14159265 + motion;
        q.x *= 2.0;
        float warp = texture2DLodEXT(noise_texture, q, lod).r;
        vec2 c1 = nuv * (1.0 - warp * u_shape_warp) * 2.0 - 1.0;
        q = vec2(atan(c1.x, c1.y) / 2.0, length(c1)) / 3.14159265 + motion;
        float noise = texture2DLodEXT(noise_texture, q, lod).r;
        float sheet = overlay(circle, noise);
        sheet = smoothstep(mix(0.4, 0.8, 1.0 - u_edge_softness), mix(1.0, 0.8, 1.0 - u_edge_softness) + 1e-4, sheet);
        value = max(value, sheet * pow(1.0 - t, u_fade_amount * u_fade_mult));
      }
      float edge = portalShape(vUV, opened);
      vec3 col = clamp(mix(u_secondary_color, u_primary_color, value), 0.0, 1.0);
      // (The pack cuts the edge with step(); a hair of smoothing keeps it from crawling.)
      float a = smoothstep(0.18, 0.22, smoothstep(0.0, 0.5, 1.0 - edge));
      // The pack's portal is its own light (EMISSION twice its colour, under Godot's glow): drawn unlit and in its
      // colours as they are (the roll-off below undone), so a pair's colour is the colour seen, by day and by night.
      outColor = -log(vec3(1.0) - clamp(col, 0.0, 0.97)) / max(u_bright, 1e-3);
      outAlpha = a * vExtra.w;`,
};
PORTS.portal_glow = {
  uniforms: { size: [2, 2], primary_color: [1, 1, 1], secondary_color: [0.5, 0.5, 1], emission_strength: 2, shape_warp: 0.1, open_amount: 1, edge_softness: 0.5, speed_scale: 1 },
  samplers: ['noise_texture', 'shape_texture'],
  helpers: PORTAL_HELPERS,
  blend: 'mix',
  cull: false,
  vertex: `
      vTanView = vec3(0.0);
      float opened = u_open_amount * (1.0 - pextra.x);
      p += n * ((pow(1.0 - portalShape(uv, opened), 0.2) * 2.0 - 1.5) * 0.4) * pow(opened, 8.0);`,
  fragment: `
      vec2 uv = portalAspect(vUV);${PORTAL_LOD}
      float opened = max(u_open_amount * (1.0 - vExtra.x), 1e-3);
      float shape = clamp((1.0 - portalShape(vUV, sqrt(opened))) * 2.4, 0.0, 1.0);
      float inner = 1.0 - portalShape(vUV, opened);
      float innerMask = sqrt(clamp(inner - 0.43, 0.0, 1.0)) * 1.5;
      shape -= innerMask;
      vec2 motion = vec2(u_time * u_speed_scale) * vec2(0.05, 0.1);
      vec2 c3 = uv * 6.0 - 3.0;
      vec2 q = vec2(atan(c3.x, c3.y), length(c3)) / 3.14159265 + motion;
      q.x *= 3.0;
      float warp = texture2DLodEXT(noise_texture, q, lod).r;
      vec2 c1 = uv * (1.0 - warp * u_shape_warp) * 2.0 - 1.0;
      float noise = texture2DLodEXT(noise_texture, vec2(atan(c1.x, c1.y), length(c1)) / 3.14159265 + motion, lod).r;
      float glow = clamp(shape - (1.0 - noise), 0.0, 1.0);
      float rim = pow(clamp(inner * 2.4, 0.0, 1.0), 3.0) - innerMask;
      glow += clamp((rim - 0.5) / 0.45, 0.0, 1.0) * 0.5;
      glow = smoothstep(mix(0.4, 0.0, u_edge_softness), mix(0.4, 1.0, u_edge_softness) + 1e-4, glow);
      vec3 col = mix(u_secondary_color, u_primary_color, glow);
      outColor = -log(vec3(1.0) - clamp(col, 0.0, 0.97)) / max(u_bright, 1e-3);
      outAlpha = glow * vExtra.w;`,
};

// ---- Stylized Status FX (Binbun VFX Vol. 2): auras round a character. Soft blobs of scrolling noise turned to the
// camera (aura_particle), a noisy shell round the body (aura_sphere), and small pieces drifting up: flecks of
// noise, bubbles, ice crystals. The pack's proximity fade (it reads the depth buffer) is left out.
const STATUS_HELPERS = `
vec3 statusHue(vec3 color, float shift) {
  vec3 gray = vec3(0.57735);
  vec3 proj = gray * dot(gray, color);
  vec3 U = color - proj;
  vec3 V = cross(gray, U);
  return U * cos(shift * 6.2831853) + V * sin(shift * 6.2831853) + proj;
}
float statusEdge(float a, float pos, float hard) {
  return clamp((a - pos) / max(1.0 - hard, 1e-3), 0.0, 1.0);
}`;
const STATUS_COLOURS = { primary_color: [1, 0.8, 0.2], secondary_color: [1, 0.4, 0.1], tertiary_color: [0.6, 0.1, 0.05], emission: 2, color_curve: 1, hue_variation: 0.1, edge_hardness: 0, edge_position: 0 };
/** The aura: a soft blob eaten by noise scrolling up it, brightest at its heart. */
PORTS['StatusFX/aura_particle'] = {
  uniforms: { ...STATUS_COLOURS, use_secondary: 0, noise_scale: [0.5, 0.5], noise_scroll: [0, 0.1], shape_curve: 2, noise_twist: 0, waviness: 0.2 },
  samplers: ['noise_texture'],
  blend: 'mix',
  helpers: STATUS_HELPERS,
  fragment: `
      float r = length(vUV * 2.0 - 1.0);
      vec2 nuv = (vec2(vUV.x + vUV.y * u_noise_twist, vUV.y) + vColor.r) * u_noise_scale + u_noise_scroll * u_time;
      nuv.x += sin(vUV.y * 20.0 + u_time * 6.0) * 0.1 * u_waviness;
      float noise = texture2D(noise_texture, nuv).r;
      float value = pow(max(noise - r, 0.0), u_shape_curve) * vColor.a;
      float cv = pow(value, u_color_curve);
      cv = mix(cv, floor(cv * 6.0) / 5.0, u_edge_hardness);
      vec3 col = mix(u_tertiary_color, u_use_secondary > 0.5 ? u_secondary_color : u_primary_color, cv);
      col = statusHue(col, (vColor.r - 0.5) * u_hue_variation) * (0.5 + vColor.r * 0.5);
      outColor = col * u_emission;
      outAlpha = statusEdge(value, u_edge_position, u_edge_hardness) * vExtra.w;`,
};
/** The shell: a tall ball round the body, its middle band lit by noise twisting up it (light added to the scene). */
PORTS['StatusFX/aura_sphere'] = {
  uniforms: { ...STATUS_COLOURS, hue_variation: 0, edge_position: 0.2, noise_scale: [3, 1], noise_scroll: [0.1, 0.4], noise_twist: 1, shape_curve: 2, waviness: 0.2 },
  samplers: ['noise_texture'],
  blend: 'add',
  cull: false,
  helpers: STATUS_HELPERS,
  fragment: `
      vec2 suv = vUV + vec2(sin(vUV.y * 40.0 - u_time) * 0.1 * u_waviness, 0.0);
      vec2 nuv = vec2(suv.x - suv.y * u_noise_twist, suv.y) * u_noise_scale + u_time * u_noise_scroll;
      float noise = texture2D(noise_texture, nuv).r;
      // (Godot's pow of a negative number gives nothing past the band; here it is cut off.)
      float mask = pow(max((1.0 - abs(suv.y * 2.0 - 1.0) - 0.5) / 0.5, 0.0), 0.2);
      float value = smoothstep(0.5, 0.8, max(noise * mask, 0.0));
      vec3 col = gl_FrontFacing ? mix(u_secondary_color, u_primary_color, value) : u_tertiary_color;
      float hueWave = sin(vUV.x * 25.1327412 + u_time) + sin(vUV.y * 31.4159265 + u_time);
      col = statusHue(col, hueWave * u_hue_variation);
      outColor = col * u_emission;
      outAlpha = statusEdge(value, u_edge_position, u_edge_hardness) * vExtra.w;`,
};
/** Flecks drifting up: small discs of the noise. */
PORTS['StatusFX/noise_particle'] = {
  uniforms: { primary_color: [1, 0.8, 0.2], secondary_color: [1, 0.4, 0.1], emission: 2, hue_variation: 0.1, noise_scale: [3, 1], noise_scroll: [0.1, 0.4], edge_hardness: 0, edge_position: 0.2 },
  samplers: ['noise_texture'],
  blend: 'mix',
  cull: false,
  helpers: STATUS_HELPERS,
  fragment: `
      float noise = texture2D(noise_texture, (vUV + vColor.r) * 0.3 * u_noise_scale + u_time * u_noise_scroll).r;
      float shape = smoothstep(0.2, 0.8, (1.0 - length(vUV * 2.0 - 1.0)) * noise);
      vec3 col = statusHue(mix(u_secondary_color, u_primary_color, noise), (vColor.r - 0.5) * u_hue_variation);
      outColor = col * u_emission;
      outAlpha = statusEdge(shape, u_edge_position, u_edge_hardness) * vExtra.w;`,
};
/** Bubbles: a wobbling ring, thicker at its rim, with a glint, thinning away as it ages. */
PORTS['StatusFX/bubble_particle'] = {
  uniforms: { ...STATUS_COLOURS, edge_position: 0.2, bubble_warp: 0.03 },
  blend: 'mix',
  helpers: STATUS_HELPERS,
  fragment: `
      vec2 cuv = vUV - 0.5;
      float angle = atan(cuv.x, cuv.y);
      float rand1 = floor(vColor.r * 4.0);
      float rand2 = mod(vExtra.x, 4.0);
      float wave = cos((angle + u_time) * (3.0 + rand1)) + sin((angle - u_time) * (3.0 + rand2));
      float r = length(vUV * 2.0 - 1.0);
      float sr = max(r + wave * u_bubble_warp * r, 0.0);
      float inside = step(sr, 0.8);
      float shape = max((0.2 + sr * sr * sr * sr) * inside - (1.0 - vColor.a), 0.0);
      float shine = max(1.0 - (length(vUV * 2.0 - 0.7) + 0.8) - (1.0 - vColor.a), 0.0);
      shape += sqrt(shine) * inside;
      vec3 col = mix(u_secondary_color, u_primary_color, shape);
      col = statusHue(col, (vColor.r - 0.5) * u_hue_variation) * (0.5 + vColor.r * 0.5);
      outColor = col * u_emission;
      outAlpha = statusEdge(shape, u_edge_position, u_edge_hardness) * vExtra.w;`,
};
/** Ice crystals: a hard-edged star of five to seven points with rings branching off it, growing and melting with its age. */
PORTS['StatusFX/ice_particle'] = {
  uniforms: { primary_color: [1, 0.8, 0.2], secondary_color: [1, 0.4, 0.1], emission: 2, hue_variation: 0.1, edge_hardness: 0, edge_position: 0.2 },
  blend: 'mix',
  helpers: STATUS_HELPERS,
  fragment: `
      vec2 cuv = vUV * 2.0 - 1.0;
      float r = length(cuv);
      float angle = atan(cuv.x, cuv.y);
      float rand1 = floor(vColor.r * 5.0);
      float rand2 = mod(vExtra.x, 3.0);
      float disc = max(1.0 - r, 0.0);
      float branches = pow(sin(r * 3.14159265 * (3.0 + rand1)) * 0.5 + 0.5, 10.0) * disc;
      float streaks = cos(angle * (5.0 + rand2)) + disc * disc * disc * disc * 4.0 + branches * 3.0;
      streaks = step(1.0, streaks * vColor.a);
      vec3 col = statusHue(mix(u_secondary_color, u_primary_color, 1.0 - vUV.y), (vColor.r - 0.5) * u_hue_variation);
      outColor = col * u_emission;
      outAlpha = statusEdge(streaks, u_edge_position, u_edge_hardness) * vExtra.w;`,
};
/** Healing crosses: a hard plus sign, its colour running secondary to primary up the card. */
PORTS['StatusFX/heal_particle'] = {
  uniforms: { primary_color: [1, 0.8, 0.2], secondary_color: [1, 0.4, 0.1], emission: 2, hue_variation: 0.1, edge_hardness: 0, edge_position: 0.2 },
  blend: 'mix',
  helpers: STATUS_HELPERS,
  fragment: `
      vec2 cuv = vUV * 2.0 - 1.0;
      float shape = step(0.7, max(1.0 - abs(cuv.x), 1.0 - abs(cuv.y)));
      vec3 col = statusHue(mix(u_secondary_color, u_primary_color, 1.0 - vUV.y), (vColor.r - 0.5) * u_hue_variation);
      outColor = col * u_emission;
      outAlpha = statusEdge(shape, u_edge_position, u_edge_hardness) * vExtra.w;`,
};

// ---- Fire VFX (Binbun VFX Vol. 1): fires as rising noisy flame cards that cool into smoke, a glowing core and soft
// smoke (game/patchFire.ts draws the burning patches' flames with the same flame look: FIRE_FLAME_GLSL).
// The pack leans on Godot's emission and glow pass for its heat (a flame's albedo is a deep red, its emission three
// times that while young); without that pass the port grades the heat itself: young flames a hot yellow-orange,
// cooling through orange and red to the pack's smoke colour, as a real flame's colour falls with its temperature.
export const FIRE_FLAME_GLSL = `
vec3 fireHeat(float life) {
  // The colour shown, life 1 (just born, hottest) to 0: a yellow core only while very young, a saturated orange body,
  // deep red tips. (A yellow body read pale tan once the scene's tone map rolled it off.)
  vec3 c = mix(vec3(0.5, 0.08, 0.02), vec3(0.92, 0.3, 0.04), smoothstep(0.2, 0.55, life));
  return mix(c, vec3(1.0, 0.56, 0.12), smoothstep(0.75, 1.0, life));
}`;
// The ports' outColor goes through a tone map (1 - exp(-c * u_bright)); this undoes it, so a port shows fireHeat's colour.
const FIRE_PORT_GLSL = `${FIRE_FLAME_GLSL}
vec3 fireShown(vec3 shown, float bright) { return -log(vec3(1.0) - min(shown, vec3(0.985))) / bright; }`;
PORTS['fire_effects/flame_01'] = {
  uniforms: { edge_softness: 1, texture_scale: [1, 1], smoke_color: [0, 0, 0], lightness: 0, mask_from: [0.5, 0.5], mask_scale: 0.4 },
  samplers: ['noise_texture_1', 'noise_texture_2'],
  helpers: FIRE_PORT_GLSL,
  blend: 'mix',
  billboard: true,
  fragment: `
      float life = vColor.a;
      float warp = 1.0 - texture2D(noise_texture_2, vUV + vec2(-u_time * 0.5, 0.0)).r * 0.0003;
      vec2 off = vec2(vColor.r * 2.0) + vec2(sin(u_time) * 0.1, life * 0.1) * warp;
      float noise = texture2D(noise_texture_1, vUV * 0.3 * u_texture_scale + off).r;
      float mask = smoothstep(1.0 - u_mask_scale, 1.0, 1.0 - distance(u_mask_from, vUV));
      float mn = mask * noise;
      // Fire while young (the pack's a^8 handover, eased a little later so the flame body reads), then its smoke.
      float fire = smoothstep(0.42, 0.85, life);
      vec3 smoke = u_smoke_color * 0.35 * (u_ambient + u_sunColor * 0.5);
      outColor = mix(smoke, fireShown(fireHeat(life), u_bright), fire);
      // Denser while it burns than the pack's life^2 (Godot's glow pass filled its flames in); its smoke as the pack's.
      outAlpha = smoothstep(0.3, max(0.31, u_edge_softness), mn) * mix(life * life, min(1.0, life * 1.5), fire) * vExtra.w;`,
};
PORTS['fire_effects/flame_core'] = {
  uniforms: { edge_softness: 1, mask_from: [0.5, 0.5], mask_scale: 0.4 },
  samplers: ['noise_texture_1', 'noise_texture_2'],
  helpers: FIRE_PORT_GLSL,
  blend: 'mix',
  billboard: true,
  fragment: `
      float warp = 1.0 - texture2D(noise_texture_2, vUV + vec2(-u_time * 0.5, 0.0)).r * 0.0003;
      vec2 off = vec2(vColor.r * 2.0) + vec2(sin(u_time) * 0.1, 0.0) * warp;
      float noise = texture2D(noise_texture_1, vUV * 0.4 + vec2(0.0, u_time * 0.2) + off).r;
      float mask = smoothstep(1.0 - u_mask_scale, 1.0, 1.0 - distance(u_mask_from, vUV));
      float mn = mask * noise;
      // (The pack's (1, mn^0.8, 0) with its glow: white-yellow where it is dense, orange at its edge.)
      outColor = fireShown(fireHeat(0.55 + 0.45 * pow(clamp(mn * 1.6, 0.0, 1.0), 0.8)), u_bright);
      outAlpha = smoothstep(0.05, max(0.06, u_edge_softness), mn) * vColor.a * vExtra.w;`,
};
PORTS['fire_effects/smoke_01'] = {
  uniforms: { mask_from: [0.5, 0.5], mask_scale: 0.4, edge_softness: 1 },
  samplers: ['noise_texture_1', 'noise_texture_2'],
  blend: 'mix',
  billboard: true,
  fragment: `
      float mask = smoothstep(1.0 - u_mask_scale, 1.0, 1.0 - distance(u_mask_from, vUV));
      float warp = texture2D(noise_texture_2, vUV + vec2(0.0, -u_time * 0.2)).r;
      vec2 off = vec2(vColor.r * 2.0);
      float noise = texture2D(noise_texture_1, mix(vUV * 0.3, vUV * 0.25, warp) + off).r;
      float mn = mask * noise;
      vec3 albedo = mix(vec3(0.4), vec3(0.1), vColor.a);
      outColor = albedo * (u_ambient + u_sunColor * 0.6);
      outAlpha = smoothstep(0.1, max(0.11, u_edge_softness), mn) * vColor.a * 0.4 * vExtra.w;`,
};

// Fire VFX's mesh shaders (2026-12-09): the burning rings (`fire_area_*`: a flat grid whose rings ripple out and up),
// the domes (`fire_forcefield_*`: a sphere lit at its rim) and the fireballs' cores (`fire_ball_*`: a sphere or a
// flame-shaped one under scrolling noise). The pack shows their heat through Godot's emission and glow (EMISSION =
// ALBEDO * 2, then Godot's glow); here the albedo is shown as it is (fireShown undoes the ports' tone map), so the
// rings keep the pack's saturated orange under the world grade, a hot pale yellow at their heart. Each fades with its effect's
// level (vExtra.w: lasting effects fade in and out, Reduce flashing dims them), and a steady play's clock stays at zero,
// so nothing in them ripples, scrolls or wobbles then.
const FIRE_FRESNEL_GLSL = `${FIRE_PORT_GLSL}
float fireFresnel(float amount, vec3 n, vec3 v) { return pow(1.0 - clamp(dot(normalize(n), normalize(v)), 0.0, 1.0), amount); }`;
const FIRE_AREA_GLSL = `
vec2 areaScale(vec2 uv, float s) { return (uv - 0.5) / s + 0.5; }
float areaMask(vec2 uv) { return clamp(distance(vec2(0.5), areaScale(uv, u_mask_scale)), 0.0, 1.0); }
float areaWave(float mask, float scale, float speed) {
  float w = mix(0.5, 1.0, sin((mask * scale * u_mask_scale) - (u_time * speed) * u_speed)) * 2.0;
  return w * (1.0 - mask);
}`;
PORTS['fire_effects/fire_area_01'] = {
  uniforms: { wave_scale: 30, main_color: [1, 0.24, 0], edge_color: [1, 0.45, 0], glow_color: [1, 1, 0.68], speed: 1, texture_scale: [1, 1], mask_scale: 0.4 },
  samplers: ['noise_texture_1'],
  helpers: FIRE_FRESNEL_GLSL + FIRE_AREA_GLSL,
  blend: 'mix',
  cull: false,
  // The rings rise and fall with the wave (a tenth of a metre at the middle, nothing at the rim).
  vertex: `p.y = areaWave(areaMask(uv), u_wave_scale, 10.0) * 0.1;`,
  fragment: `
      vec2 wuv = (vUV * 1.5 - vec2(u_time * 0.1, u_time * 0.05)) * u_texture_scale;
      float warp = texture2D(noise_texture_1, wuv).r;
      float noise = texture2D(noise_texture_1, (vUV + vec2(u_time * 0.1)) * u_texture_scale).r;
      // (The pack's clamp(0.0, 1.0, x): GLSL reads it as min(1.0, x).)
      noise = min(1.0, noise * warp * 1.5);
      float mask = areaMask(vUV);
      float nw = smoothstep(0.05, 0.2, areaWave(mask, u_wave_scale, 10.0) * noise);
      nw += areaWave(mask, 10.0, 10.0) * 0.1;
      vec3 col = mix(u_main_color, u_edge_color, nw);
      col = mix(col, u_glow_color, pow(1.0 - mask, 4.0));
      outColor = fireShown(clamp(col, 0.0, 1.0), u_bright);
      outAlpha = clamp(nw, 0.0, 1.0) * vExtra.w;`,
};
PORTS['fire_effects/fire_forcefield_01'] = {
  uniforms: { main_color: [1, 0.24, 0], edge_color: [1, 0.45, 0], glow_color: [1, 1, 0.68], fresnel_multiplier: 0, displace_strength: 0.01, texture_scale: [1, 1] },
  samplers: ['noise_texture', 'mask_texture'],
  helpers: FIRE_FRESNEL_GLSL,
  blend: 'mix',
  vertex: `
      vec3 d = vec3(sin(n.z * u_time), sin(n.z * u_time), sin(n.x * u_time)) * 0.005;
      d += sin(uv.y * u_time * 0.4 * 20.0) * u_displace_strength;
      p += n * d;`,
  fragment: `
      float mask = texture2D(mask_texture, vUV).r;
      float fres = fireFresnel(1.5, vNormal, vView) * mask;
      float wave = clamp(sin((fres + u_time * 0.2) * 20.0) * 0.4 * fres, 0.0, 1.0);
      float noise = texture2D(noise_texture, (vUV + vec2(u_time * 0.1)) * u_texture_scale).r;
      float n1 = smoothstep(0.1, 0.2, fres * noise + pow(fres, 4.0));
      float n2 = fres * (noise * 0.2 + 0.8);
      float value = max(n1, n2) - wave;
      vec3 col = mix(u_main_color, u_edge_color, noise);
      col = mix(col, u_glow_color, pow(fres, 2.0) * 0.3);
      col += pow(1.0 - mask, 5.0);
      outColor = fireShown(clamp((col + fres * u_fresnel_multiplier), 0.0, 1.0), u_bright);
      outAlpha = clamp(min(1.0, value + pow(1.0 - mask, 5.0) * 0.5 + fres * u_fresnel_multiplier), 0.0, 1.0) * vExtra.w;`,
};
// The fireballs' cores. 01 and 06: a sphere whose top half is a white-hot tip and whose lower half burns away in
// scrolling noise (the flame shape of a ball in flight). 02 and 03: a solid ball of banded or mottled fire (03 with a
// pale rim). In the pack 02 and 03 are opaque; here they fade with the effect's level like the rest.
const FIRE_BALL_UNIFORMS = { texture_scale: [1, 1], edge_softness: 0.5, mask_from: 0.3, mask_to: 1 };
const fireBallTip = (body: string): ShaderPort => ({
  uniforms: FIRE_BALL_UNIFORMS,
  samplers: ['noise_texture_1'],
  helpers: FIRE_PORT_GLSL,
  blend: 'mix',
  vertex: `p += n * (sin((uv.y + u_time * 0.4) * 40.0) * 0.01);`,
  fragment: `
      float mask = smoothstep(u_mask_from, u_mask_to, vUV.y);
      float noise = texture2D(noise_texture_1, vUV * u_texture_scale + vec2(0.0, u_time)).r;
      float mn = smoothstep(0.15, 0.2, mask * noise);
      float tip = smoothstep(0.5, 1.0, mask);
      outColor = fireShown(clamp(mix(${body}, vec3(1.0, 0.9, 0.8), tip), 0.0, 1.0), u_bright);
      outAlpha = clamp(mn + tip, 0.0, 1.0) * vExtra.w;`,
});
PORTS['fire_effects/fire_ball_01'] = fireBallTip('vec3(1.0, noise * mask, 0.0)');
PORTS['fire_effects/fire_ball_06'] = fireBallTip('vec3(1.0, noise * mask * 0.5 + 0.5, 0.2)');
PORTS['fire_effects/fire_ball_02'] = {
  uniforms: FIRE_BALL_UNIFORMS,
  samplers: ['noise_texture_1'],
  helpers: FIRE_PORT_GLSL,
  blend: 'mix',
  vertex: `p += n * (sin((uv.y + u_time * 0.4) * 20.0) * 0.005) * (sin((p.x + u_time * 0.2) * 60.0) * 2.0);`,
  fragment: `
      float noise = texture2D(noise_texture_1, vUV + vec2(0.0, u_time * 0.1)).r;
      float mask = abs(sin((vUV.y - u_time * 0.1) * 30.0));
      float mn = smoothstep(0.1, 0.3, pow(mask * noise, 2.0));
      vec3 col = mix(vec3(0.5, noise * 0.5, 0.0), vec3(1.0, noise * 0.5 + 0.5, 0.2), mn);
      outColor = fireShown(clamp(col, 0.0, 1.0), u_bright);
      outAlpha = vExtra.w;`,
};
PORTS['fire_effects/fire_ball_03'] = {
  uniforms: { ...FIRE_BALL_UNIFORMS, glow_color: [1, 0.9, 0.8] },
  samplers: ['noise_texture_1'],
  helpers: FIRE_FRESNEL_GLSL,
  blend: 'mix',
  vertex: `
      vec3 d = vec3(sin(n.z * u_time), sin(n.z * u_time), sin(n.x * u_time)) * 0.005;
      d += sin(uv.y * u_time * 0.4 * 20.0) * 0.01;
      p += n * d;`,
  fragment: `
      float noise = texture2D(noise_texture_1, vUV + vec2(0.0, u_time * 0.1)).r;
      float mask = texture2D(noise_texture_1, vUV + vec2(0.0, -u_time * 0.1)).r;
      float mn = smoothstep(0.1, 0.3, pow(mask * noise, 2.0));
      vec3 col = mix(vec3(0.5, noise * 0.5, 0.0), vec3(1.0, noise * 0.5 + 0.5, 0.2), mn);
      col = mix(col, u_glow_color, fireFresnel(2.0, vNormal, vView));
      outColor = fireShown(clamp(col, 0.0, 1.0), u_bright);
      outAlpha = vExtra.w;`,
};

/**
 * A big blast's core as a ball of fire (content/vfx.json `colors.fireball`; docs/LOOK.md, "A vehicle's blast"), in place
 * of `explosion_core`, which is one flat white, cut out hard: from 5 m a vehicle's covered 44 % of the screen nearly white.
 * Here a small white heart, gone within a tenth of a second, yellow and orange round it, a red rim that goes over into
 * smoke, and an edge that fades. The same sphere, noise and draw.
 */
PORTS.explosion_fireball = {
  uniforms: { noise_scroll: [0, 0.2] },
  samplers: ['noise_texture'],
  near: true,
  blend: 'mix',
  lit: true,
  cull: false,
  // (Close by it is smaller than the pack's and grows less, so its front stays off the eye, where a blast's pieces thin
  // out, NEAR_FADE; from 12 m on it is as big as the pack's.)
  vertex: `
      float nz = texture2D(noise_texture, uv * vec2(2.0, 1.5)).r;
      float off = smoothstep(5.0, 12.0, length(eye - (fw * vec4(0.0, 0.0, 0.0, 1.0)).xyz));
      p *= mix(mix(0.85, 0.52, 1.0 - pcolor.a), 1.0, off);
      p += n * (nz - 0.5) * mix(0.12, 0.3, off);`,
  fragment: `
      float age = 1.0 - vColor.a;
      vec3 toEye = eye - vWorld;
      float side = dot(normalize(vNormal), normalize(toEye));
      float face = abs(side);
      vec2 drift = u_time * u_noise_scroll;
      float n1 = texture2D(noise_texture, vUV * vec2(2.0, 1.5) + drift).r;
      float n2 = texture2D(noise_texture, vUV * vec2(6.0, 4.0) + vec2(n1 * 0.35, -n1 * 0.25) - drift * 0.6).r;
      float noise = mix(n1, n2, 0.55);
      // Soft at the rim; then holes open in it as it dies.
      outAlpha = smoothstep(0.0, 0.7, face + (noise - 0.5) * 0.3 - 0.08)
        * (1.0 - smoothstep(-0.35, 0.2, (age - 0.78) * 1.9 - (noise - 0.45) * 0.9 - face * 0.1));
      // Its far side only from within, and thinner: nobody inside a blast looks at a wall of light.
      if (side < 0.0) outAlpha *= 0.7 * (1.0 - smoothstep(2.0, 4.0, length(toEye)));
      float heat = pow(face, 1.5) + (noise - 0.5) * 0.55 + 0.12 - age * 0.95;
      vec3 smoke = vec3(0.14, 0.13, 0.133) * SMOKE_LIFT * (u_ambient + u_sunColor * 0.5) * (0.6 + 0.6 * noise);
      vec3 fire = mix(vec3(0.93, 0.105, 0.015), vec3(2.9, 0.78, 0.13), smoothstep(0.2, 0.5, heat));
      fire = mix(fire, vec3(5.2, 2.7, 0.73), smoothstep(0.5, 0.85, heat));
      fire = mix(fire, vec3(7.0, 6.0, 4.2), smoothstep(0.92, 1.15, heat) * (1.0 - smoothstep(0.12, 0.3, age)));
      outColor = mix(smoke, fire, smoothstep(0.04, 0.26, heat));`,
};

/** The smoke trails of a blast's embers: as `smoke_trail`, but thin and soft where the pack's are cut out in one flat grey. */
PORTS.smoke_trail_soft = {
  uniforms: { tertiary_color: [0.13, 0.13, 0.13] },
  samplers: ['noise_texture'],
  near: true,
  blend: 'mix',
  lit: true,
  billboardUniform: true,
  fragment: `
      float radius = length(vUV * 2.0 - 1.0);
      float noise = texture2D(noise_texture, vUV * 0.5 + vColor.r).r;
      outAlpha = 0.45 * vColor.a * smoothstep(0.0, 0.7, 1.0 - radius) * (0.4 + 0.8 * noise);
      outColor = u_tertiary_color * SMOKE_LIFT * (u_ambient + u_sunColor * 0.6);`,
};

const VERTEX = `
precision highp float;
attribute vec3 position;
attribute vec3 normal;
attribute vec2 uv;
#ifdef INSTANCES
attribute vec4 world0;
attribute vec4 world1;
attribute vec4 world2;
attribute vec4 world3;
#endif
attribute vec4 pcolor;
attribute vec4 pextra;
uniform mat4 world;
uniform mat4 view;
uniform mat4 viewProjection;
uniform vec3 eye;
uniform float u_time;
UNIFORMS
varying vec2 vUV;
varying vec4 vColor;
varying vec4 vExtra;
varying vec3 vNormal;
varying vec3 vView;
varying vec3 vWorld;
HELPERS
void main(void) {
  mat4 fw = world;
#ifdef INSTANCES
  fw = world * mat4(world0, world1, world2, world3);
#endif
  vec3 p = position;
  vec3 n = normal;
  VERTEX_BODY
#ifdef BILLBOARD
  vec3 centre = (fw * vec4(0.0, 0.0, 0.0, 1.0)).xyz;
  vec3 right = vec3(view[0][0], view[1][0], view[2][0]);
  vec3 up = vec3(view[0][1], view[1][1], view[2][1]);
  float ca = cos(pextra.z);
  float sa = sin(pextra.z);
  vec2 q = vec2(p.x * ca - p.y * sa, p.x * sa + p.y * ca);
  vec3 wp = centre + right * q.x * length(fw[0].xyz) + up * q.y * length(fw[1].xyz);
  vec3 wn = -vec3(view[0][2], view[1][2], view[2][2]);
#else
  vec3 wp = (fw * vec4(p, 1.0)).xyz;
  vec3 wn = normalize(mat3(fw) * n);
#endif
  vUV = uv;
  vColor = pcolor;
  vExtra = pextra;
  vNormal = (view * vec4(wn, 0.0)).xyz;
  vView = (view * vec4(eye - wp, 0.0)).xyz;
  vWorld = wp;
#ifdef WORLD_NORMAL
  vNormal = wn;
#endif
  gl_Position = viewProjection * vec4(wp, 1.0);
}`;

const FRAGMENT = `
precision highp float;
varying vec2 vUV;
varying vec4 vColor;
varying vec4 vExtra;
varying vec3 vNormal;
varying vec3 vView;
varying vec3 vWorld;
#define SMOKE_LIFT 3.5
uniform float u_time;
uniform float u_bright;
uniform float u_gain;
// The frame is tone mapped after this (High): the colour to write for the colour to show (frameFit.ts). 0: it isn't,
// and what is written here is what one sees.
uniform float u_framed;
uniform vec3 u_way[18];
uniform vec3 u_sunDir;
uniform vec3 u_sunColor;
uniform vec3 u_ambient;
#ifdef NEAR_FADE
uniform vec3 eye;
#endif
UNIFORMS
float overlay(float base, float blend) {
  float limit = step(0.5, base);
  return mix(2.0 * base * blend, 1.0 - 2.0 * (1.0 - base) * (1.0 - blend), limit);
}
HELPERS
void main(void) {
  vec3 outColor = vec3(0.0);
  float outAlpha = 1.0;
  FRAGMENT_BODY
  // Godot shows these through a tone map with glow; a soft roll-off keeps the hues instead of clipping to white.
  // (Not named c: the shader bodies use that name.)
  vec3 toned = vec3(1.0) - exp(-max(outColor, vec3(0.0)) * u_bright);
  // Brightness of this play (1, or less where Reduce flashing dims a blast near the camera: GodotVfx gain). Light that
  // adds to the scene is scaled down; a piece drawn over it (smoke, debris, a cut-out fireball) is capped instead, so a
  // dimmed blast's bright parts come down while its smoke keeps its own grey: scaling those turned smoke black.
#ifdef ADDITIVE
  toned *= u_gain;
#else
  // (Scaled down to the cap, keeping its hue: capping each channel turned a dimmed orange fireball olive.)
  float peak = max(max(toned.r, toned.g), toned.b);
  float cap = 0.3 + 0.7 * u_gain;
  if (peak > cap) toned *= cap / peak;
#endif
  float keep = 1.0;
#ifdef NEAR_FADE
  // A blast's piece fades out as it nears the camera (ShaderPort.near): from inside a blast the room shows through.
  keep = smoothstep(NEAR_IN, NEAR_OUT, length(vWorld - eye));
  if (keep < 0.01) discard;
#ifdef ADDITIVE
  toned *= keep;
#endif
#endif
#ifdef CUT
  if (outAlpha < CUT) discard;
#endif
#ifdef CUT
  float cover = keep;
#else
#ifdef ADDITIVE
  float cover = clamp(outAlpha, 0.0, 1.0);
#else
  float cover = clamp(outAlpha, 0.0, 1.0) * keep;
#endif
#endif
  float brightest = max(max(toned.r, toned.g), toned.b);
  // (Only where there is something to see: light fainter than this is a step or two of 255 on the screen, and may keep the
  // frame's hue. Most of a flame's rectangle is empty; worked out there too, the colour below cost 9 % of a frame with
  // fire all over the view on a machine without a graphics card, and 2 % this way.)
  if (u_framed > 0.5 && brightest * cover > 0.002) {
    // The same colour as on the levels without the frame's tone map (frameFit.ts, terms), never written brighter than it was.
    float hi = brightest;
    float lo = min(min(toned.r, toned.g), toned.b);
    vec3 kept = u_way[0] * toned.r + u_way[1] * toned.g + u_way[2] * toned.b + u_way[3] * hi + u_way[4] * lo
      + hi * (u_way[5] * toned.r + u_way[6] * toned.g + u_way[7] * toned.b + u_way[8] * hi + u_way[9] * lo
      + hi * (u_way[10] * toned.r + u_way[11] * toned.g + u_way[12] * toned.b + u_way[13] * hi + u_way[14] * lo))
      + u_way[15] * (toned.r * toned.r) + u_way[16] * (toned.g * toned.g) + u_way[17] * (toned.b * toned.b);
    kept = max(kept, vec3(0.0));
    kept *= kept;
    kept *= min(1.0, hi / max(max(max(kept.r, kept.g), kept.b), 0.0001));
    // Added light, and a layer one sees through, is as bright as it was, whatever floor it falls on: a cloud that
    // warns must not get fainter. (A solid one hides what is behind it, and keeps the colour worked out above.)
#ifdef ADDITIVE
    float light = 1.0;
#else
    float light = 1.0 - smoothstep(0.6, 1.0, cover);
#endif
    const vec3 LUM = vec3(0.2126, 0.7152, 0.0722);
    kept *= mix(1.0, dot(toned, LUM) / max(dot(kept, LUM), 0.0001), light);
    // (What added light falls on is already in the frame's own colours: the whole way back came out redder than on
    // Medium. A quarter less of it matches.)
#ifdef ADDITIVE
    kept = mix(kept, toned, 0.25);
#endif
    toned = kept;
  }
  gl_FragColor = vec4(toned, cover);
}`;

function glslUniforms(port: ShaderPort): string {
  const lines: string[] = [];
  for (const [k, v] of Object.entries(port.uniforms)) lines.push(`uniform ${Array.isArray(v) ? (v.length === 2 ? 'vec2' : v.length === 4 ? 'vec4' : 'vec3') : 'float'} u_${k};`);
  for (const s of port.samplers ?? []) lines.push(`uniform sampler2D ${s};`);
  return lines.join('\n');
}

/** A port's name as a shader-store id (`ElectricFX/glow` → `ElectricFX_glow`). */
const shaderId = (name: string): string => name.replace(/[^A-Za-z0-9_]/g, '_');
/** A pack's port of a shader: its own (`<set>/<name>`, where two packs' shaders share a name), else the shared one. */
export function portName(set: string | undefined, name: string): string | null {
  if (set && PORTS[`${set}/${name}`]) return `${set}/${name}`;
  return PORTS[name] ? name : null;
}

let registered = false;
function registerShaders(): void {
  if (registered) return;
  registered = true;
  for (const [key, port] of Object.entries(PORTS)) {
    const u = glslUniforms(port);
    const name = shaderId(key);
    Effect.ShadersStore[`gv_${name}VertexShader`] = VERTEX.replace('UNIFORMS', u).replace('HELPERS', port.helpers ?? '').replace('VERTEX_BODY', port.vertex ?? '');
    Effect.ShadersStore[`gv_${name}FragmentShader`] = FRAGMENT.replace('UNIFORMS', u).replace('HELPERS', port.helpers ?? '').replace('FRAGMENT_BODY', port.fragment);
  }
}

/** Which way back (its version) a material has: 0, none, for one that was never given any. */
const framed = new WeakMap<ShaderMaterial, number>();
/** Gives a material the way back through the frame's tone map (frameFit.ts), so its colours come out on High as on the other levels. */
function setFrame(m: ShaderMaterial, w: FrameWay): void {
  m.setFloat('u_framed', w.version ? 1 : 0);
  m.setArray3('u_way', w.way);
  framed.set(m, w.version);
}

/** What a blast drawn as a ball of fire (`FxColors.fireball`) draws the pack's pieces with. */
const FIREBALL_PORTS: Record<string, string> = { explosion_core: 'explosion_fireball', smoke_trail: 'smoke_trail_soft' };

/** Uniform values from the Godot material (and the effect root's shared colours), falling back to the shader's defaults. */
function materialFor(scene: Scene, mat: Json, root: Json, set: string | undefined, billboardAlign: boolean, key: string, cache: Map<string, ShaderMaterial>, gain = 1, tint?: string, colors?: FxColors): ShaderMaterial | null {
  const packs = portName(set, String((mat.shader as Json | undefined)?.shader ?? ''));
  if (!packs) return null;
  // (An ember's trail is soft in every blast: cut out, as the pack has it, it flew behind the embers as hard grey flakes.)
  const portKey = ((colors?.fireball || (packs === 'smoke_trail' && perfOn('embertrail'))) && FIREBALL_PORTS[packs]) || packs;
  const port = PORTS[portKey]!;
  const shaderName = shaderId(portKey);
  const hit = cache.get(key);
  if (hit) return hit;
  registerShaders();
  const billboard = billboardAlign || port.billboard === true || (port.billboardUniform === true && bool(mat['shader_parameter/billboard'], false));
  const defines = [...(billboard ? ['#define BILLBOARD'] : []), ...(port.blend === 'cut' || (port.cut !== undefined && port.blend !== 'add') ? [`#define CUT ${(port.cut ?? 0.5) < 0 ? '-1.0' : (port.cut ?? 0.5).toFixed(3)}`] : []), ...(port.lit ? ['#define WORLD_NORMAL'] : []), ...(port.blend === 'add' ? ['#define ADDITIVE'] : []), ...(port.near ? ['#define NEAR_FADE', `#define NEAR_IN ${NEAR_FADE[0].toFixed(2)}`, `#define NEAR_OUT ${NEAR_FADE[1].toFixed(2)}`] : [])];
  const uniforms = ['world', 'view', 'viewProjection', 'eye', 'u_time', 'u_bright', 'u_gain', 'u_framed', 'u_way', 'u_sunDir', 'u_sunColor', 'u_ambient', ...Object.keys(port.uniforms).map((k) => `u_${k}`)];
  const m = new ShaderMaterial(`gv_${key}`, scene, { vertex: `gv_${shaderName}`, fragment: `gv_${shaderName}` }, {
    attributes: ['position', 'normal', 'uv', 'pcolor', 'pextra'],
    uniforms,
    samplers: port.samplers ?? [],
    defines,
    // (A blast's cut-out pieces are blended too: they fade near the camera, NEAR_FADE.)
    needAlphaBlending: !!port.near || (port.blend !== 'cut' && !(port.cut !== undefined && port.blend === 'mix')),
  });
  m.backFaceCulling = port.cull !== false && !billboard;
  if (port.blend === 'add') m.alphaMode = Constants.ALPHA_ADD;
  else if (port.blend === 'mix' || port.near) m.alphaMode = Constants.ALPHA_COMBINE;
  // Solid cut-outs write depth, except a blast's: a card at the camera hid everything behind it.
  if (port.blend !== 'cut' || port.near) m.disableDepthWrite = true;
  const effect = key.split('/', 2).join('/');
  if (SMOKE_EFFECTS.has(effect) || colors?.fireball) hidesShading(m);
  else if (isFireEffect(effect)) fireHidesShading(m);
  const tinted = tint ? hexColor(tint) : null;
  const param = (k: string): unknown => {
    // An effect's own colours put in place of the pack's (content/vfx.json `colors`).
    if (colors?.fireball && k === 'primary_color' && portKey === 'explosion_bits') return { '@Color': hexColor('#ffb03c') };
    if (colors && k === 'primary_color') return { '@Color': hexColor(colors.primary) };
    if (colors && k === 'secondary_color') return { '@Color': hexColor(colors.secondary) };
    // (The embers thrown out of a ball of fire glow yellow as its middle does: darker, two of them before it looked like eyes.)
    if (colors && k === 'emission') return colors.fireball && portKey === 'explosion_bits' ? colors.emission * 3 : colors.emission;
    // A tint (content/vfx.json `tint`) takes the effect's own colour: the secondary (and tertiary) one its controller sets.
    if (tinted && (k === 'secondary_color' || k === 'tertiary_color')) return { '@Color': tinted };
    // ...and the white-hot core takes a pale wash of it, so the whole burst reads as that colour.
    if (tinted && k === 'primary_color') return { '@Color': [0.55 + 0.45 * tinted[0], 0.55 + 0.45 * tinted[1], 0.55 + 0.45 * tinted[2], 1] };
    const own = mat[`shader_parameter/${k}`];
    if (own !== undefined) return own;
    // The effect's controller sets these on every material (VFXControllerBB / VFXExplosionBB).
    if (['primary_color', 'secondary_color', 'tertiary_color', 'emission', 'noise_scale', 'noise_scroll', 'noise_shape'].includes(k)) return root[k];
    return undefined;
  };
  for (const [k, d] of Object.entries(port.uniforms)) {
    const v = param(k);
    if (Array.isArray(d) && d.length === 4) {
      const a = ctor(v, 'Vector4') ?? (d as number[]);
      m.setVector4(`u_${k}`, new Vector4(a[0] ?? 0, a[1] ?? 0, a[2] ?? 0, a[3] ?? 0));
    } else if (Array.isArray(d) && d.length === 3) {
      const c = color(v, [d[0]!, d[1]!, d[2]!, 1]);
      m.setColor3(`u_${k}`, new Color3(c[0], c[1], c[2]));
    } else if (Array.isArray(d)) {
      const c = vec2(v, [d[0]!, d[1]!]);
      m.setVector2(`u_${k}`, new Vector2(c[0], c[1]));
    } else m.setFloat(`u_${k}`, typeof v === 'boolean' ? (v ? 1 : 0) : num(v, d as number));
  }
  for (const s of port.samplers ?? []) {
    let spec = (mat[`shader_parameter/${s}`] ?? (s === 'noise_texture' ? root.noise_texture : s === 'smoke_texture' ? root.smoke_texture : null)) as Json | null;
    if (s === 'normal_texture' && !spec && root.smoke_texture) spec = { ...(root.smoke_texture as Json), as_normal_map: true, bump_strength: 32 };
    m.setTexture(s, spec && typeof spec.texture === 'string' ? packTexture(scene, spec.texture) : spec && (spec.type === 'GradientTexture2D' || spec.type === 'GradientTexture1D' || (spec.gradient && !spec.noise)) ? gradientTexture(scene, spec) : noiseTexture(scene, spec, port.pingPong === true));
  }
  m.setFloat('u_bright', 0.55);
  m.setFloat('u_gain', gain);
  setFrame(m, frameWay(scene));
  cache.set(key, m);
  return m;
}

// ------------------------------------------------------------------ particles

interface Proc {
  shape: number;
  radius: number;
  box: [number, number, number];
  offset: [number, number, number];
  shapeScale: [number, number, number];
  ring?: { axis: [number, number, number]; height: number; radius: number; inner: number };
  dir: [number, number, number];
  spread: number;
  vel: [number, number];
  gravity: [number, number, number];
  damp: [number, number];
  scale: [number, number];
  scaleCurve: [number[][] | null, number[][] | null, number[][] | null] | null;
  alpha: number[][] | null;
  ramp: Gradient | null;
  initRamp: Gradient | null;
  angle: [number, number];
  radial: [number, number];
  radialCurve: number[][] | null;
  radialVel: [number, number];
  velLimit: number[][] | null;
  orbit: number[][] | null;
  /** Turns a second about Y, each particle its own between the two, where the curve is Godot's three (a CurveXYZTexture: Status FX); else null and the curve is the speed. */
  orbitVel: [number, number] | null;
  alignY: boolean;
  rotateY: boolean;
  /** Cached by spawnVelocity / spawnPosition (the same for every particle of the emitter). */
  dirBasis?: Basis;
  ringBasis?: Basis;
}

function procOf(p: Json): Proc {
  const ring = num(p.emission_shape, 0) === 6;
  return {
    shape: num(p.emission_shape, 0),
    radius: num(p.emission_sphere_radius, 1),
    box: vec3(p.emission_box_extents, [1, 1, 1]),
    offset: vec3(p.emission_shape_offset, [0, 0, 0]),
    shapeScale: vec3(p.emission_shape_scale, [1, 1, 1]),
    ...(ring ? { ring: { axis: vec3(p.emission_ring_axis, [0, 0, 1]), height: num(p.emission_ring_height, 1), radius: num(p.emission_ring_radius, 1), inner: num(p.emission_ring_inner_radius, 0) } } : {}),
    dir: vec3(p.direction, [1, 0, 0]),
    spread: num(p.spread, 45),
    vel: [num(p.initial_velocity_min, 0), num(p.initial_velocity_max, 0)],
    gravity: vec3(p.gravity, [0, -9.8, 0]),
    damp: [num(p.damping_min, 0), num(p.damping_max, 0)],
    scale: [num(p.scale_min, 1), num(p.scale_max, 1)],
    scaleCurve: scaleCurves(p.scale_curve),
    alpha: curveOf(p.alpha_curve),
    ramp: p.color_ramp ? gradientOf(p.color_ramp) : null,
    initRamp: p.color_initial_ramp ? gradientOf(p.color_initial_ramp) : null,
    angle: [num(p.angle_min, 0), num(p.angle_max, 0)],
    radial: [num(p.radial_accel_min, 0), num(p.radial_accel_max, 0)],
    radialCurve: curveOf(p.radial_accel_curve),
    radialVel: [num(p.radial_velocity_min, 0), num(p.radial_velocity_max, 0)],
    velLimit: curveOf(p.velocity_limit_curve),
    orbit: (p.orbit_velocity_curve as Json | undefined)?.type === 'CurveXYZTexture' ? curveOf((p.orbit_velocity_curve as Json).curve_y) : curveOf(p.orbit_velocity_curve),
    orbitVel: (p.orbit_velocity_curve as Json | undefined)?.type === 'CurveXYZTexture' ? [num(p.orbit_velocity_min, 0), num(p.orbit_velocity_max, 0)] : null,
    alignY: bool(p.particle_flag_align_y, false),
    rotateY: bool(p.particle_flag_rotate_y, false),
  };
}

interface Particle {
  born: number;
  life: number;
  pos: Vector3;
  vel: Vector3;
  scale: number;
  angle: number;
  damp: number;
  radial: number;
  radialVel: number;
  orbit: number;
  init: number[];
  id: number;
  nextSub: number;
  /** A trail's particle (Emitter.world): the emitter's place where it was born; it stays there as the effect moves on. */
  frame?: Matrix;
}

/**
 * The effects' random draws (where each piece starts, its way and size, its colour along a ramp): Math.random, or a
 * seeded run (mulberry32) while a check takes pictures of one effect (GodotVfx.seedDraws; the e2e flow blastview: how
 * much of a room shows through a blast hung on where its smoke balls happened to start).
 */
let vfxDraw: () => number = Math.random;

/** Seed the effects' draws (the same pieces every run), or back to Math.random (null). */
export function seedVfxDraws(seed: number | null): void {
  if (seed === null) {
    vfxDraw = Math.random;
    return;
  }
  let a = seed >>> 0;
  vfxDraw = () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const rnd = (a: number, b: number) => a + vfxDraw() * (b - a);
const DEG = Math.PI / 180;

/** A unit axis and two axes square to it (cached per Proc: the same for every particle). */
interface Basis {
  d: Vector3;
  t1: Vector3;
  t2: Vector3;
}
const UP = Vector3.Up();
const RIGHT = Vector3.Right();
function basisOf(axis: readonly number[], fallback: boolean): Basis {
  const d = new Vector3(axis[0], axis[1], axis[2]);
  if (fallback && d.lengthSquared() < 1e-9) d.set(1, 0, 0);
  d.normalize();
  const t1 = Math.abs(d.y) < 0.9 ? Vector3.Cross(d, UP).normalize() : Vector3.Cross(d, RIGHT).normalize();
  const t2 = Vector3.Cross(d, t1);
  return { d, t1, t2 };
}

/** Where a particle starts, written into `out` (no new vectors: big battles step 4). */
function spawnPosition(pr: Proc, out: Vector3): Vector3 {
  let x = 0;
  let y = 0;
  let z = 0;
  if (pr.shape === 1 || pr.shape === 2) {
    // Sphere (volume) or its surface.
    const u = vfxDraw() * 2 - 1;
    const a = vfxDraw() * Math.PI * 2;
    const s = Math.sqrt(1 - u * u);
    const r = pr.radius * (pr.shape === 2 ? 1 : Math.cbrt(vfxDraw()));
    x = s * Math.cos(a) * r;
    y = u * r;
    z = s * Math.sin(a) * r;
  } else if (pr.shape === 3) {
    x = rnd(-1, 1) * pr.box[0];
    y = rnd(-1, 1) * pr.box[1];
    z = rnd(-1, 1) * pr.box[2];
  } else if (pr.shape === 6 && pr.ring) {
    const a = vfxDraw() * Math.PI * 2;
    const r = rnd(pr.ring.inner, pr.ring.radius);
    const h = rnd(-0.5, 0.5) * pr.ring.height;
    // Ring around its axis (Godot's default axis is Z).
    const b = (pr.ringBasis ??= basisOf(pr.ring.axis, false));
    const c = Math.cos(a) * r;
    const sn = Math.sin(a) * r;
    x = b.t1.x * c + b.t2.x * sn + b.d.x * h;
    y = b.t1.y * c + b.t2.y * sn + b.d.y * h;
    z = b.t1.z * c + b.t2.z * sn + b.d.z * h;
  }
  return out.set(x * pr.shapeScale[0] + pr.offset[0], y * pr.shapeScale[1] + pr.offset[1], z * pr.shapeScale[2] + pr.offset[2]);
}

/** A particle's starting velocity, written into `out`. */
function spawnVelocity(pr: Proc, out: Vector3): Vector3 {
  const { d, t1, t2 } = (pr.dirBasis ??= basisOf(pr.dir, true));
  const spread = pr.spread * DEG;
  // A random direction within the spread cone around `dir`.
  const cosT = 1 - vfxDraw() * (1 - Math.cos(spread));
  const sinT = Math.sqrt(Math.max(0, 1 - cosT * cosT));
  const phi = vfxDraw() * Math.PI * 2;
  const a = sinT * Math.cos(phi);
  const b = sinT * Math.sin(phi);
  const v = rnd(pr.vel[0], pr.vel[1]);
  return out.set((d.x * cosT + t1.x * a + t2.x * b) * v, (d.y * cosT + t1.y * a + t2.y * b) * v, (d.z * cosT + t1.z * a + t2.z * b) * v);
}

/**
 * Particles that have finished, kept for the next ones (any emitter's): a fight's effects put out thousands a second,
 * each living about a second, long enough to reach the old space and wait there for a full collection (the 315 ms
 * stall of the owner's recording). Kept up to PARTICLE_POOL_MAX.
 */
const particlePool: Particle[] = [];
export const PARTICLE_POOL_MAX = 4096;
/** Particles made new and taken from the pool (tests and the perf tools read it). */
export const particleStats = { made: 0, reused: 0 };
function freshParticle(): Particle {
  const p = particlePool.pop();
  if (p) {
    particleStats.reused++;
    return p;
  }
  particleStats.made++;
  return { born: 0, life: 0, pos: new Vector3(), vel: new Vector3(), scale: 1, angle: 0, damp: 0, radial: 0, radialVel: 0, orbit: 1, init: [1, 1, 1, 1], id: 0, nextSub: 0 };
}
function retireParticle(p: Particle): void {
  if (particlePool.length < PARTICLE_POOL_MAX) particlePool.push(p);
}

// Scratch for the particles' update (one frame's work at a time; nothing keeps them).
const sM = Matrix.Identity();
const sTmp = Matrix.Identity();
const sAxes = Matrix.Identity();
const sQ = new Quaternion();
const sScale = new Vector3();
const sMv = new Vector3();
const sV = new Vector3();
const sX = new Vector3();
const sZ = new Vector3();
const sR = new Vector3();
const sTrail = new Vector3();
const sCol: number[] = [1, 1, 1, 1];
/** The time and the seconds since the last picture, for Emitter.step (muzzleFlash.ts curveNumbers says why not passed). */
const stepNumbers = new Float64Array(2);

/** Where an emitter's particles put out a sub-emitter's (Godot's sub_emitter_mode: 1 constant, 4 at start). */
interface SubEmit {
  emitter: Emitter;
  freq: number;
  mode: 1 | 4;
  atStart: number;
  keep: boolean;
}

/** One GPUParticles3D of a playing effect. */
class Emitter {
  readonly mesh: Mesh;
  /** A second draw pass (Godot's draw_pass_2): another mesh drawn with the same particles. */
  readonly mesh2: Mesh | null;
  /** The playing effect's strength (fading in or out), handed to the shaders as pextra.w. */
  level = 1;
  private readonly proc: Proc;
  private parts: Particle[] = [];
  private spawned = 0;
  private emitFrom = -1;
  private emitTo = Infinity;
  private readonly matrices: Float32Array;
  private readonly colors: Float32Array;
  private readonly extras: Float32Array;
  private readonly node: Matrix;
  private readonly amount: number;
  readonly lifetime: number;
  private readonly explode: number;
  private readonly oneShot: boolean;
  readonly sub?: SubEmit;
  private readonly align: number;
  private readonly trail: boolean;
  private readonly cap: number;
  /**
   * Its particles stay where they were born as the effect moves (Godot's world-space particles, `local_coords` off:
   * VfxOptions.trail). Each keeps the emitter's place at its birth; others move with the effect.
   */
  world = false;
  /** The effect's place at the last update (where a world particle born now starts). */
  private readonly lastRoot = Matrix.Identity();
  /** Leave its particles where they are born (`world`), starting from the effect's place `root`. */
  leaveTrail(root: Matrix): void {
    this.world = true;
    this.lastRoot.copyFrom(root);
    root.getTranslationToRef(this.at);
    this.prevAt.copyFrom(this.at);
  }
  /** A trail's place now and at the last update. */
  private readonly at = new Vector3();
  private readonly prevAt = new Vector3();

  constructor(
    readonly piece: Piece,
    node: Json,
    nodeMatrix: Matrix,
    material: ShaderMaterial,
    sub?: SubEmit,
  ) {
    this.mesh = piece.mesh;
    this.mesh2 = piece.mesh2;
    this.mesh.material = material;
    if (this.mesh2) this.mesh2.material = material;
    this.proc = procOf((node.process_material ?? {}) as Json);
    this.amount = Math.max(1, Math.min(256, num(node.amount, 8)));
    this.lifetime = num(node.lifetime, 1);
    this.explode = num(node.explosiveness, 0);
    this.oneShot = bool(node.one_shot, false);
    this.align = num(node.transform_align, 0);
    this.trail = bool(node.trail_enabled, false);
    this.node = nodeMatrix;
    if (sub) this.sub = sub;
    this.cap = Emitter.room(node);
    this.matrices = piece.matrices;
    this.colors = piece.colors;
    this.extras = piece.extras;
    this.mesh.thinInstanceCount = 0;
    if (this.mesh2) this.mesh2.thinInstanceCount = 0;
  }

  /** The most particles this node's emitter holds at once. Sub-emitter targets may hold many more than their own amount over a burst. */
  static room(node: Json): number {
    return Math.max(1, Math.min(256, num(node.amount, 8))) * (node.__subTarget ? 4 : 1);
  }

  /** Starts as if it had been running (VfxOptions.prefill): most of its particles out already, at every age. */
  prefill = false;
  /** Its particles drawn this many times the pack's size (a far explosion's fewer, larger ones: frameGovernor.ts farBlastAmount). */
  size = 1;
  /** Particles alive now (tools/perf: a far blast's count). */
  get live(): number {
    return this.parts.length;
  }

  /** Emitting from `t` (seconds since the effect began) until `until`. */
  start(t: number, until: number): void {
    this.emitFrom = t;
    this.emitTo = until;
    this.spawned = 0;
    if (this.prefill && !this.oneShot) {
      const n = Math.floor(this.amount * 0.7);
      for (let i = 0; i < n; i++) this.spawnAt(t - ((i + vfxDraw()) / n) * this.lifetime * 0.9, null);
      // (The count is what the emission loop compares with the time passed: these are extra.)
      this.spawned = 0;
    }
  }

  /** Stop putting out particles at `t`; those out finish their lives. */
  stop(t: number): void {
    this.emitTo = Math.min(this.emitTo, t);
    if (this.oneShot && this.emitFrom >= 0) this.spawned = Math.max(this.spawned, this.amount);
  }

  /** A lasting effect's one-shot emitter that has finished goes again (Godot's looping emitters). */
  rearm(t: number): void {
    if (this.oneShot && this.emitFrom >= 0 && this.emitTo === Infinity && this.spawned >= this.amount && t >= this.emitFrom + this.lifetime) this.start(t, Infinity);
  }

  /** A particle at `pos` (sub-emitters: where the parent is now). */
  spawnAt(t: number, pos: Vector3 | null, carry: Vector3 | null = null): void {
    // Counted even when full: the emission loops run until `spawned` catches up, and a particle
    // skipped without counting would keep them spinning for ever (a frozen page).
    if (this.parts.length >= this.cap) {
      this.spawned++;
      return;
    }
    const pr = this.proc;
    // (Fields drawn in the order the object literal drew them before: the seeded pictures stay the same.)
    const p = freshParticle();
    p.born = t;
    p.life = this.lifetime;
    if (pos) p.pos.set(pos.x + pr.offset[0], pos.y + pr.offset[1], pos.z + pr.offset[2]);
    else spawnPosition(pr, p.pos);
    spawnVelocity(pr, p.vel);
    if (carry) p.vel.addInPlace(carry);
    p.scale = rnd(pr.scale[0], pr.scale[1]) * this.size;
    p.angle = rnd(pr.angle[0], pr.angle[1]) * DEG;
    p.damp = rnd(pr.damp[0], pr.damp[1]);
    p.radial = rnd(pr.radial[0], pr.radial[1]);
    p.radialVel = rnd(pr.radialVel[0], pr.radialVel[1]);
    p.orbit = pr.orbitVel ? rnd(pr.orbitVel[0], pr.orbitVel[1]) : 1;
    const init = p.init;
    init[0] = init[1] = init[2] = init[3] = 1;
    if (pr.initRamp) sampleGradient(pr.initRamp, vfxDraw(), init);
    p.id = this.spawned++;
    p.nextSub = t;
    if (this.world) this.node.multiplyToRef(this.lastRoot, (p.frame ??= Matrix.Identity()));
    this.parts.push(p);
    // Godot's sub-emitter "at start": each particle puts out its children where it is born (Fire VFX: the smoke each
    // flame leaves), with its own speed when `keep` says so.
    if (this.sub && this.sub.mode === 4) for (let i = 0; i < this.sub.atStart; i++) this.sub.emitter.spawnAt(t, p.pos, this.sub.keep ? p.vel : null);
  }

  private lastT = 0;
  get alive(): boolean {
    return this.parts.length > 0 || (this.emitFrom >= 0 && !this.doneEmitting);
  }

  private get doneEmitting(): boolean {
    return this.oneShot ? this.spawned >= this.amount : this.lastT >= this.emitTo;
  }

  update(t: number, dt: number, cam: Camera | null, root: Matrix): void {
    this.lastT = t;
    if (this.world) {
      this.prevAt.copyFrom(this.at);
      this.lastRoot.copyFrom(root);
      root.getTranslationToRef(this.at);
    }
    const pr = this.proc;
    // Emission: a one-shot puts out `amount` over the first (1 - explosiveness) of a lifetime; otherwise amount per lifetime while on.
    if (this.emitFrom >= 0 && t >= this.emitFrom) {
      if (this.oneShot) {
        const spanT = this.lifetime * (1 - this.explode);
        while (this.spawned < this.amount && t >= this.emitFrom + (spanT * this.spawned) / this.amount) this.spawnAt(this.emitFrom + (spanT * this.spawned) / this.amount, null);
      } else if (t < this.emitTo) {
        // Bounded per frame, whatever the lifetime (a zero one would ask for infinitely many).
        const want = Math.min(this.spawned + this.cap, Math.floor(((t - this.emitFrom) / Math.max(1e-3, this.lifetime)) * this.amount));
        if (this.world) {
          // A trail's particles born this frame are laid along the way it moved since the last, not all at its end.
          const from = sTrail.copyFrom(this.prevAt);
          const n = Math.max(1, want - this.spawned + 1);
          for (let k = 1; this.spawned <= want; k++) {
            Vector3.LerpToRef(from, this.at, k / n, sV);
            this.lastRoot.setTranslation(sV);
            this.spawnAt(t, null);
          }
          this.lastRoot.setTranslation(this.at);
        } else while (this.spawned <= want) this.spawnAt(t, null);
      }
    }
    const g = pr.gravity;
    let n = 0;
    const m = sM;
    const q = sQ;
    const tmp = sTmp;
    const col = sCol;
    const camView = cam?.getViewMatrix();
    // In place, in order (what `filter` kept before): finished particles go back to the pool.
    const parts = this.parts;
    let keep = 0;
    for (let i = 0; i < parts.length; i++) {
      const p = parts[i]!;
      stepNumbers[0] = t;
      stepNumbers[1] = dt;
      if (this.step(p, pr, g, n, m, q, tmp, col, camView, root)) {
        parts[keep++] = p;
        const age = t - p.born;
        if (age >= 0 && n < this.cap) n++;
      } else retireParticle(p);
    }
    parts.length = keep;
    const meshes = this.mesh2;
    for (let k = 0; k < (meshes ? 2 : 1); k++) {
      const mesh = k === 0 ? this.mesh : meshes!;
      mesh.thinInstanceCount = n;
      if (n) {
        mesh.thinInstanceBufferUpdated('matrix');
        if (this.piece.step.rest === 4) {
          mesh.thinInstanceBufferUpdated('pcolor');
          mesh.thinInstanceBufferUpdated('pextra');
        }
      }
      mesh.setEnabled(n > 0);
    }
  }

  /**
   * One particle's frame: moved, and written at slot `n` of the buffers when there is room. False: it has finished.
   * (Whether it took a slot the caller works out the same way: born, and `n` under the cap.)
   */
  private step(p: Particle, pr: Proc, g: readonly [number, number, number], n: number, m: Matrix, q: Quaternion, tmp: Matrix, col: number[], camView: Matrix | undefined, root: Matrix): boolean {
    {
      const t = stepNumbers[0]!;
      const dt = stepNumbers[1]!;
      const age = t - p.born;
      const x = age / p.life;
      if (x >= 1 || age < 0) return age < 0;
      // (Asked of every curve below.)
      const num = curveNumbers;
      num[AT] = x;
      // Motion.
      p.vel.x += g[0] * dt;
      p.vel.y += g[1] * dt;
      p.vel.z += g[2] * dt;
      if (p.radial) {
        const r = sR.copyFrom(p.pos);
        if (r.lengthSquared() > 1e-8) {
          curveAt(pr.radialCurve, 1);
          p.vel.addInPlace(r.normalize().scaleInPlace(p.radial * num[GAVE]! * dt));
        }
      }
      if (p.damp) {
        const s = p.vel.length();
        if (s > 0) p.vel.scaleInPlace(Math.max(0, s - p.damp * dt) / s);
      }
      if (pr.orbit && p.orbit) {
        curveAt(pr.orbit, 0);
        const w = num[GAVE]! * p.orbit * Math.PI * 2 * dt;
        const c = Math.cos(w);
        const s = Math.sin(w);
        const px = p.pos.x;
        p.pos.x = px * c - p.pos.z * s;
        p.pos.z = px * s + p.pos.z * c;
      }
      if (pr.velLimit) {
        // Godot's velocity limit: speed held under the curve over the particle's life.
        curveAt(pr.velLimit, Infinity);
        const lim = num[GAVE]!;
        const sp = p.vel.length();
        if (sp > lim && sp > 0) p.vel.scaleInPlace(lim / sp);
      }
      p.pos.addInPlaceFromFloats(p.vel.x * dt, p.vel.y * dt, p.vel.z * dt);
      if (p.radialVel) {
        // Godot's radial velocity: straight out from the emitter (in from it when negative), on top of the motion.
        const l = p.pos.length();
        if (l > 1e-6) p.pos.scaleInPlace(Math.max(0, l + p.radialVel * dt) / l);
      }
      if (this.sub && this.sub.mode === 1 && t >= p.nextSub) {
        p.nextSub = t + 1 / Math.max(1, this.sub.freq);
        this.sub.emitter.spawnAt(t, p.pos);
        // (One born asks its own colour there.)
        num[AT] = x;
      }
      if (n >= this.cap) return true;
      // Size.
      const sc = pr.scaleCurve;
      let sx = p.scale;
      let sy = p.scale;
      let sz = p.scale;
      if (sc) {
        curveAt(sc[0], 1);
        sx *= num[GAVE]!;
        curveAt(sc[1], 1);
        sy *= num[GAVE]!;
        curveAt(sc[2], 1);
        sz *= num[GAVE]!;
      }
      // Turn: Y along the motion (align_y), about Y (rotate_y), else about Z (camera-facing quads turn in the shader).
      let angle = 0;
      if (pr.alignY || this.align === 2 || this.trail) {
        // The way it moves, its radial velocity included (sparks round a ball point out from it).
        let mv = p.vel;
        if (p.radialVel && p.pos.lengthSquared() > 1e-8) {
          p.pos.normalizeToRef(sMv).scaleInPlace(p.radialVel);
          mv = sMv.set(p.vel.x + sMv.x, p.vel.y + sMv.y, p.vel.z + sMv.z);
        }
        const v = mv.lengthSquared() > 1e-8 ? mv.normalizeToRef(sV) : sV.copyFrom(UP);
        const ref = Math.abs(v.y) < 0.95 ? UP : RIGHT;
        const xAxis = Vector3.CrossToRef(v, ref, sX).normalize();
        const zAxis = Vector3.CrossToRef(xAxis, v, sZ);
        Matrix.FromValuesToRef(xAxis.x, xAxis.y, xAxis.z, 0, v.x, v.y, v.z, 0, zAxis.x, zAxis.y, zAxis.z, 0, 0, 0, 0, 1, sAxes);
        Quaternion.FromRotationMatrixToRef(sAxes, q);
      } else if (pr.rotateY) Quaternion.RotationYawPitchRollToRef(p.angle, 0, 0, q);
      else {
        Quaternion.RotationYawPitchRollToRef(0, 0, this.align === 1 ? 0 : p.angle, q);
        angle = p.angle;
      }
      if (this.align === 3 && camView) {
        // Camera-facing, turned so its Y follows the motion on screen.
        const v = Vector3.TransformNormalToRef(p.vel, camView, sV);
        angle = Math.atan2(-v.x, v.y);
      }
      let stretch = 1;
      if (this.trail) stretch = Math.max(0.2, p.vel.length() * 0.3);
      Matrix.ComposeToRef(sScale.set(sx, sy * stretch, sz), q, p.pos, m);
      if (this.world && p.frame) {
        m.multiplyToRef(p.frame, tmp);
        m.copyFrom(tmp);
      } else {
        m.multiplyToRef(this.node, tmp);
        tmp.multiplyToRef(root, m);
      }
      const step = this.piece.step;
      m.copyToArray(this.matrices, n * step.matrix);
      const at = n * step.rest;
      // Colour: initial ramp × ramp over life, alpha × the alpha curve (what the shaders read as COLOR).
      if (pr.ramp) gradientAt(pr.ramp, col);
      else col[0] = col[1] = col[2] = col[3] = 1;
      this.colors[at] = col[0]! * p.init[0]!;
      this.colors[at + 1] = col[1]! * p.init[1]!;
      this.colors[at + 2] = col[2]! * p.init[2]!;
      curveAt(pr.alpha, 1);
      this.colors[at + 3] = col[3]! * p.init[3]! * num[GAVE]!;
      this.extras[at] = p.id;
      this.extras[at + 1] = 0;
      this.extras[at + 2] = angle;
      this.extras[at + 3] = this.level;
      return true;
    }
  }

  /** It has ended: its particles and its meshes for the next effect. */
  end(pool: PiecePool): void {
    for (const p of this.parts) retireParticle(p);
    this.parts.length = 0;
    pool.give(this.piece);
  }
}

const pS = new Vector3();
const pT = new Vector3();
const pScale = new Vector3();
const pR = new Quaternion();
const pQ = new Quaternion();
const pQ2 = new Quaternion();
const pM = Matrix.Identity();
const pM2 = Matrix.Identity();

/** A MeshInstance3D the animation moves, scales and fades (effect_decay). */
class Prop {
  readonly mesh: Mesh;
  readonly matrix: Float32Array;
  readonly extraBuf: Float32Array;
  scale: [number, number, number] = [1, 1, 1];
  pos: [number, number, number];
  rot: [number, number, number] = [0, 0, 0];
  decay = 0;
  /** The playing effect's strength (pextra.w). */
  level = 1;
  /** Its own fade from the animation (an `alpha_multiplier` track: Poison VFX's `oneshot` swells and fades its puddle). */
  alpha = 1;
  /** How far shut (pextra.x; VfxHandle.setOpen): 0 open as the pack has it, 1 closed. Read by the portal shaders. */
  shut = 0;
  constructor(
    readonly piece: Piece,
    readonly name: string,
    readonly base: Matrix,
  ) {
    this.mesh = piece.mesh;
    this.matrix = piece.matrices;
    this.extraBuf = piece.extras;
    const t = base.getTranslation();
    this.pos = [t.x, t.y, t.z];
    this.extraBuf[3] = 1;
  }
  update(root: Matrix): void {
    // (Scratch, not new objects: big battles step 4.)
    const s = pS;
    const r = pR;
    this.base.decompose(s, r, pT);
    const q = Quaternion.RotationYawPitchRollToRef(this.rot[1], this.rot[0], this.rot[2], pQ).multiplyToRef(r, pQ2);
    Matrix.ComposeToRef(pScale.set(s.x * this.scale[0], s.y * this.scale[1], s.z * this.scale[2]), q, pT.set(this.pos[0], this.pos[1], this.pos[2]), pM).multiplyToRef(root, pM2);
    pM2.copyToArray(this.matrix, 0);
    this.extraBuf[0] = this.shut;
    this.extraBuf[1] = this.decay;
    this.extraBuf[3] = this.level * this.alpha;
    this.mesh.thinInstanceBufferUpdated('matrix');
    if (this.piece.step.rest === 4) this.mesh.thinInstanceBufferUpdated('pextra');
  }
}

/** A Godot Transform3D (rows) as a Babylon matrix (row-vector convention). */
function godotMatrix(v: unknown): Matrix {
  const t = ctor(v, 'Transform3D');
  if (!t) return Matrix.Identity();
  // Godot rows r0 = (t0 t1 t2), r1 = (t3 t4 t5), r2 = (t6 t7 t8); basis columns are its axes.
  return Matrix.FromValues(t[0]!, t[3]!, t[6]!, 0, t[1]!, t[4]!, t[7]!, 0, t[2]!, t[5]!, t[8]!, 0, t[9]!, t[10]!, t[11]!, 1);
}

interface Playing {
  t: number;
  length: number;
  root: Matrix;
  emitters: Map<string, Emitter>;
  props: Prop[];
  tracks: Track[];
  started: Set<string>;
  /** Time runs this many times faster than the pack's (an effect fitted to the game's timing). */
  speed: number;
  /** A lasting effect (a fire, a charge ball): runs until stopped. */
  loop: boolean;
  /** When a lasting effect was told to stop (its own time), or null. */
  stopAt: number | null;
  /** A slowed play (VfxOptions.slow): gone as soon as it has faded out, where others let their particles finish. */
  slowed: boolean;
  /** Strength now and wanted (lasting effects fade in and out over FADE seconds). */
  level: number;
  want: number;
  minor: boolean;
  /** Brightness wanted (VfxOptions.gain), reached over `fadeIn` seconds of wall time from the start (`age`). */
  gain: number;
  fadeIn: number;
  age: number;
  /** The brightness step its pieces are drawn at now (of GAIN_STEPS; GAIN_STEPS: their usual materials). */
  step: number;
  /** Its meshes, and their material at a brightness step. */
  pieces: { meshes: Mesh[]; at: (step: number) => ShaderMaterial | null }[];
  /** Wall time (s) of the frames it was not stepped in, handed to its next step (GodotVfx.update: far ones step less often). */
  owed: number;
  /** Which frame of a stride it steps on (spread by its number, so the far ones don't all step on one frame). */
  phase: number;
  /** Moved by its handle since it last stepped: it steps this frame, wherever it is (a moving ball never lags). */
  moved: boolean;
  /** An explosion (VfxOptions.blast): in view, every frame through its burst and every second frame after, however far (frameGovernor.ts governedStride). */
  smooth: boolean;
}

/** An effect's reach (m) round its place at scale 1, for whether any of it is on screen (an explosion's smoke and debris). */
const EFFECT_REACH = 8;

/** Brightness steps a dimmed play can be drawn at (each a material of its own, made when first needed). */
const GAIN_STEPS = 10;

/** Ways to place an effect. */
export interface VfxPlace {
  /** Times its size (all axes). */
  scale?: number;
  /** Turn it so its up follows this (a surface's normal, the way a bolt runs). */
  up?: Vector3;
  /** Turn it about its up by this much (radians), after `up`. */
  yaw?: number;
}

export interface VfxOptions extends VfxPlace {
  /** Time this many times faster than the pack's (fitted to how long the game's moment lasts). */
  speed?: number;
  /** Minor effects (an impact's accent, a pickup's sparkle) give way when many are playing. */
  minor?: boolean;
  /** Only these of its parts (node names). */
  only?: readonly string[];
  /** Leave these of its parts out (node names). */
  skip?: readonly string[];
  /** Its particle parts tuned (node name → ParticleTune; content/vfx.json `tune`): fewer of them, shorter lived, slower. */
  tune?: Readonly<Record<string, ParticleTune>>;
  /** Stretch these parts along their Y by `by` (a bolt's tube, made 6 m long, laid between two points). */
  stretch?: { nodes: readonly string[]; by: number };
  /**
   * One-shots: how bright (0..1; 1 as the pack made it). Reduce flashing dims a blast near the camera with it
   * (reduceFlashing.ts blastStrength). Drawn in steps of a tenth, each step its own copy of the materials.
   */
  gain?: number;
  /** One-shots: seconds its brightness takes to come up to `gain` from nothing, instead of popping in. */
  fadeIn?: number;
  /** Recolour it (#rrggbb): its secondary and tertiary colours, the ones Binbun's effect controllers set, and a pale wash of it on its core (content/vfx.json `tint`). */
  tint?: string;
  /** Its flame drawn in these colours in place of the pack's, its shape and motion as they are (content/vfx.json `colors`). */
  colors?: FxColors;
  /**
   * Held still (Reduce flashing's steady glow): its shaders' clock stays at zero, so nothing in it scrolls, bobs or
   * twinkles, and its particles are left out. Materials of its own (cached like a tint's).
   */
  steady?: boolean;
  /**
   * Slowed (Reduce flashing's calm for an effect that is all motion: an aura of particles): its shaders' clock and
   * its particles run at this share of the pack's speed (0..1). Materials of its own (cached like a tint's).
   */
  slow?: number;
  /**
   * Its particles stay where they were born as it moves (Godot's world-space particles): a trail left behind a moving
   * effect (a pack's `trail_enabled`). Otherwise they move with it.
   */
  trail?: boolean;
  /**
   * Lasting effects: its particles start as if it had been running a while (most of them out, at every age), not
   * from none: an aura on a status that lasts three seconds is whole at once (its level still fades it in).
   */
  prefill?: boolean;
  /**
   * Play this animation of the effect (its name in the pack: Poison VFX's `oneshot`, a puddle that swells and fades
   * in two seconds) in place of `main` (a one-shot) or `open` (a lasting effect); unknown names fall back.
   */
  anim?: string;
  /**
   * One-shots: an explosion (view.ts blastFx). In view it steps every frame through its burst at any distance (every
   * second frame after), even while the frame governor cuts, and far off it starts with fewer, larger particles to pay for that (frameGovernor.ts farBlastShare;
   * `?perfoff=farblast`: stepped and thrown like any other effect).
   */
  blast?: boolean;
}

/** A flame's own colours (content/vfx.json `colors`): its heart, its tips (#rrggbb) and how bright it glows. */
export interface FxColors {
  readonly primary: string;
  readonly secondary: string;
  readonly emission: number;
  /** A blast's core drawn as a ball of fire, not one flat white, and all of it over High's corner shading (PORTS.explosion_fireball). */
  readonly fireball?: boolean;
}

/**
 * A particle part of a pack effect tuned for the game (content/vfx.json `tune`), each a share of the pack's own:
 * `amount` how many it keeps out, `lifetime` how long each lives, `speed` how fast each sets off (its initial
 * velocity). A shorter life at a lower speed ends a rising particle lower (the goo puddle's bubbles: owner, 2026-12-11).
 */
export interface ParticleTune {
  readonly amount?: number;
  readonly lifetime?: number;
  readonly speed?: number;
}

/** A particle node (GPUParticles3D) with `t` applied: a new object, the pack's own left as it is. At least one particle. */
export function tuneParticles(node: Json, t: ParticleTune): Json {
  const out: Json = { ...node };
  if (t.amount !== undefined) out.amount = Math.max(1, Math.round(num(node.amount, 8) * t.amount));
  if (t.lifetime !== undefined) out.lifetime = num(node.lifetime, 1) * t.lifetime;
  const pm = node.process_material as Json | undefined;
  if (t.speed !== undefined && pm) {
    const p: Json = { ...pm };
    for (const k of ['initial_velocity_min', 'initial_velocity_max']) if (typeof p[k] === 'number') p[k] = (p[k] as number) * t.speed;
    out.process_material = p;
  }
  return out;
}

/** A lasting effect playing (GodotVfx.start): move it, fade it, stop it. */
export interface VfxHandle {
  /** Put it somewhere else (a ball over a moving turret). */
  move(at: Vector3, place?: VfxPlace): void;
  /** How strong it is, 0..1 (shaders fade or thin it; 0 hides it). */
  setLevel(level: number): void;
  /**
   * How far open, 0..1 (1 as the pack draws it): a portal's swirl shrinking shut and opening again (its `open_amount`,
   * the pack's controller's open and close). Read by the portal shaders only.
   */
  setOpen(open: number): void;
  /** Stop: no new particles, those out finish, then it is gone. */
  stop(): void;
  /** Gone (stopped and finished, or never fitted in). */
  readonly done: boolean;
}

/** Settings by graphics quality: how many effects may play at once (one-shots, minor ones, lasting ones). */
const QUALITY = {
  low: { playing: 6, minor: 3, loops: 4, density: 0.5 },
  medium: { playing: 12, minor: 7, loops: 10, density: 1 },
  high: { playing: 16, minor: 10, loops: 16, density: 1 },
} as const;
export type VfxQuality = keyof typeof QUALITY;

/** Seconds a lasting effect takes to fade in or out. */
const FADE = 0.25;

function rootMatrix(at: Vector3, place: VfxPlace): Matrix {
  const scale = place.scale ?? 1;
  const q = place.up && Math.abs(place.up.y) < 0.999 ? Quaternion.FromUnitVectorsToRef(Vector3.Up(), place.up.clone().normalize(), new Quaternion()) : place.up && place.up.y < 0 ? Quaternion.RotationAxis(Vector3.Right(), Math.PI) : Quaternion.Identity();
  if (place.yaw) q.multiplyInPlace(Quaternion.RotationAxis(Vector3.Up(), place.yaw));
  return Matrix.Compose(new Vector3(scale, scale, scale), q, at);
}

/** How often an effect placed by `root` steps (frameGovernor.ts governedStride): by its distance from `eye` and whether any of it is in view. */
function strideOf(root: Matrix, eye: Vector3, planes: readonly Plane[], level: number, blastAge: number): number {
  const m = root.m;
  const x = m[12]!;
  const y = m[13]!;
  const z = m[14]!;
  // (A play's scale is the same on every axis. Math.hypot allocates a call: sqrt.)
  const r = EFFECT_REACH * Math.sqrt(m[0]! * m[0]! + m[1]! * m[1]! + m[2]! * m[2]!);
  let on = true;
  for (const pl of planes)
    if (pl.normal.x * x + pl.normal.y * y + pl.normal.z * z + pl.d < -r) {
      on = false;
      break;
    }
  const dx = x - eye.x;
  const dy = y - eye.y;
  const dz = z - eye.z;
  // Measured to the nearest of its reach, so a big blast's near edge counts as near.
  const d = Math.max(0, Math.sqrt(dx * dx + dy * dy + dz * dz) - r);
  return governedStride(d * d, on, level, blastAge);
}

/**
 * Plays the packs' effects in a scene. `play` puts a one-shot at a point (scaled, optionally turned so its up
 * follows a surface normal); `start` a lasting one (a fire, a charge ball) that runs until its handle stops it;
 * `update` each frame. How many may play at once follows the graphics quality (`quality`).
 */
export class GodotVfx {
  private playing: Playing[] = [];
  private readonly materials = new Map<string, ShaderMaterial>();
  /** Materials of steady plays (VfxOptions.steady): their clock is never advanced. */
  private readonly still = new Set<ShaderMaterial>();
  /** Split screen's view budget (viewBudget.ts effects): the share of the cap effects away from every seat get. */
  share = 1;
  /** Split screen: every seat's camera, for what is near (GodotVfx.play); else the scene's camera. */
  eyes: (() => readonly Vector3[]) | null = null;
  /** Materials of slowed plays (VfxOptions.slow) and the share of the clock's speed they run at. */
  private readonly slowed = new Map<ShaderMaterial, number>();
  private readonly meshes = new Map<string, Mesh>();
  private serial = 0;
  private sun = { dir: new Vector3(-0.4, -1, 0.3).normalize(), color: new Color3(1, 0.97, 0.9), ambient: new Color3(0.45, 0.45, 0.5) };
  private caps: (typeof QUALITY)[VfxQuality] = QUALITY.medium;

  constructor(private readonly scene: Scene) {
    this.pieces = new PiecePool(scene);
  }

  /** Low graphics plays fewer effects at once and thins the lasting ones; high plays more. */
  set quality(q: VfxQuality) {
    this.caps = QUALITY[q] ?? QUALITY.medium;
  }

  /** Materials that have the sun as `litAt` holds it (`fxlight`). */
  private lit = new WeakSet<ShaderMaterial>();
  private litAt: { dir: Vector3; color: Color3; ambient: Color3 } | null = null;

  /** Whether the sun is as the materials in `lit` have it (false: it changed, and `lit` starts again; or `fxlight` off). */
  private litNow(): boolean {
    if (!perfOn('fxlight')) return false;
    const a = this.litAt;
    const s = this.sun;
    if (a && a.dir.equals(s.dir) && a.color.equals(s.color) && a.ambient.equals(s.ambient)) return true;
    this.litAt = { dir: s.dir.clone(), color: s.color.clone(), ambient: s.ambient.clone() };
    this.lit = new WeakSet();
    return true;
  }

  /** Light the lit effects (smoke) like the scene: the sun's direction and colour, and the sky's. */
  setLight(dir: Vector3, sunColor: Color3, ambient: Color3): void {
    this.sun = { dir: dir.normalize(), color: sunColor, ambient };
  }

  static async preload(...names: string[]): Promise<void> {
    await Promise.all(
      names.map(async (n) => {
        const p = await loadVfxPack(n);
        if (p) loaded.set(n, p);
      }),
    );
  }

  /** Whether that pack's effects can be played now. */
  static ready(pack: string): boolean {
    return loaded.has(pack);
  }

  /**
   * Play `effect` of `pack` at `at`, `scale` times its size; `up` turns it to stand on a surface. False when the pack
   * isn't in yet or too many are playing. `minor` effects (an impact's accent, a pickup's sparkle) stop at
   * MAX_MINOR, so they never crowd out an explosion.
   */
  play(pack: string, effect: string, at: Vector3, opts: VfxOptions = {}): boolean {
    const oneShots = this.playing.length - this.loopCount;
    // A big fight can ask for dozens at once: past the cap the caller's plain effect stands in. While the frame
    // governor cuts (frameGovernor.ts), the cap is smaller for effects away from the camera (a minor one's at most 60 %
    // less, another's 40 %); within GOVERN_NEAR of the camera the full cap stands: near combat feedback is never cut.
    // Split screen (the view budget, viewBudget.ts effects): every view draws every effect, so the ones away from all
    // the seats share a smaller cap (a quarter with three or four views); near any seat the full cap stands.
    const cap = opts.minor ? this.caps.minor : this.caps.playing;
    const cut = governor.level > 0 || this.share < 1;
    const eyes = !cut ? null : (this.eyes?.() ?? (this.scene.activeCamera ? [this.scene.activeCamera.globalPosition] : null));
    const near = !eyes || eyes.some((eye) => Vector3.DistanceSquared(eye, at) < GOVERN_NEAR * GOVERN_NEAR);
    if (oneShots >= (near ? cap : Math.max(1, Math.round(governed(cap, opts.minor ? 0.6 : 0.4) * this.share)))) return false;
    return !!this.begin(pack, effect, at, opts, false);
  }

  /**
   * Start a lasting effect (a fire, a charge ball, a glow): it runs, fading in, until its handle stops it. Null when
   * the pack isn't in or as many lasting effects play as the quality allows (callers keep their plain look).
   */
  start(pack: string, effect: string, at: Vector3, opts: VfxOptions = {}): VfxHandle | null {
    if (this.liveLoops >= this.caps.loops) return null;
    const p = this.begin(pack, effect, at, opts, true);
    if (!p) return null;
    const self = this;
    return {
      move(to: Vector3, place?: VfxPlace) {
        p.root = rootMatrix(to, { scale: opts.scale, up: opts.up, yaw: opts.yaw, ...place });
        p.moved = true;
      },
      setLevel(level: number) {
        p.want = Math.max(0, Math.min(1, level));
      },
      setOpen(open: number) {
        const shut = 1 - Math.max(0, Math.min(1, open));
        for (const pr of p.props) {
          if (pr.shut === shut) continue;
          pr.shut = shut;
          p.moved = true;
        }
      },
      stop() {
        if (p.stopAt === null) p.stopAt = p.t;
      },
      get done() {
        return !self.playing.includes(p);
      },
    };
  }

  /** The materials its pieces are drawn with (the comparison of passes leaves them out by these: passCompare.ts). */
  drawnWith(): Iterable<ShaderMaterial> {
    return this.materials.values();
  }

  /**
   * How many more lasting effects may start now (by graphics quality). One that was stopped and is fading out no
   * longer counts: it is on its way out (0.2-0.6 s), and on Low a flame trap cycling out of sight held one of the four
   * places through every fade, so the pads and portals in view lost theirs and faded in and out.
   */
  get loopRoom(): number {
    return Math.max(0, this.caps.loops - this.liveLoops);
  }

  /** Lasting effects playing now and not stopped (the ones fading out after a stop are left out). */
  get liveLoops(): number {
    let n = 0;
    for (const p of this.playing) if (p.loop && p.stopAt === null) n++;
    return n;
  }

  /**
   * Seed the effects' random draws (seedVfxDraws), or back to Math.random (null): for checks that take pictures. Seeded,
   * the effects' shader time (`u_time`), their frame count and the phase of the effects started from here count from
   * this moment too: the page's frozen clock (e2e/frameClock.mjs) starts wherever the real one was when it stopped, and
   * the frames and effects before it depend on how the page loaded, so without this the same seeded pieces were drawn
   * at another point of their noise and stepped on other frames run to run (the flicker check's farblast, CI03).
   */
  seedDraws(seed: number | null): void {
    seedVfxDraws(seed);
    this.timeFrom = seed === null ? 0 : performance.now();
    this.phaseFrom = seed === null ? 0 : this.serial;
    if (seed !== null) this.frameNo = 0;
  }

  /** Where the effects' shader time and phases count from (seedDraws); 0 when not seeded. */
  private timeFrom = 0;
  private phaseFrom = 0;

  /** Lasting effects playing now. */
  get loopCount(): number {
    let n = 0;
    for (const p of this.playing) if (p.loop) n++;
    return n;
  }

  private begin(pack: string, effect: string, at: Vector3, opts: VfxOptions, loop: boolean): Playing | null {
    const fx = loaded.get(pack)?.effects[effect];
    if (!fx) return null;
    const root = rootMatrix(at, opts);
    // A lasting effect opens (its `open` animation) and runs; a one-shot plays `main`.
    const anim = (opts.anim ? fx.animations[opts.anim] : undefined) ?? (loop ? (fx.animations.open ?? fx.animations.main) : fx.animations.main) ?? Object.values(fx.animations).find((a) => a.length > 0.01);
    const emitters = new Map<string, Emitter>();
    const props: Prop[] = [];
    const pieces: Playing['pieces'] = [];
    const dim = !loop && ((opts.gain ?? 1) < 1 || (opts.fadeIn ?? 0) > 0);
    const id = this.serial++;
    const wanted = (name: string) => (!opts.only || opts.only.includes(name)) && !opts.skip?.includes(name);
    // A tinted play draws with materials of its own (cached by tint).
    const slow = opts.slow !== undefined && opts.slow > 0 && opts.slow < 1 ? opts.slow : 1;
    const tk = `${opts.tint ? `#t${opts.tint}` : ''}${opts.colors ? `#c${opts.colors.primary}${opts.colors.secondary}${opts.colors.emission}${opts.colors.fireball ? 'f' : ''}` : ''}${opts.steady ? '#still' : ''}${slow < 1 ? `#slow${slow}` : ''}`;
    const byName = new Map(fx.nodes.map((n) => [String(n.name), n]));
    // A node's place in the effect: its own transform under its parents' (Godot nests them).
    const placeOf = (node: Json): Matrix => {
      let m = godotMatrix(node.transform);
      for (let parent = typeof node.parent === 'string' ? node.parent : null, guard = 0; parent && guard < 8; guard++) {
        const up = byName.get(parent.split('/').pop()!);
        if (!up) break;
        m = m.multiply(godotMatrix(up.transform));
        parent = typeof up.parent === 'string' ? up.parent : null;
      }
      const stretch = opts.stretch && opts.stretch.nodes.includes(String(node.name)) ? opts.stretch.by : 1;
      return stretch !== 1 ? m.multiply(Matrix.Scaling(1, stretch, 1)) : m;
    };
    // Sub-emitter targets first, so their parents can find them.
    // (The packs' data has a node's path as {'@NodePath': [path]}. Unread, a blast's embers fly without the smoke they
    // should trail, and it stands on the blast's own spot as a grey clump.)
    const linked = !!opts.colors?.fireball || perfOn('embertrail');
    const subOf = (n: Json): string | null => {
      const path = typeof n.sub_emitter === 'string' ? n.sub_emitter : linked ? (n.sub_emitter as { '@NodePath'?: string[] } | undefined)?.['@NodePath']?.[0] : undefined;
      return path ? path.replace(/^\.\.\//, '') : null;
    };
    const subTargets = new Set(fx.nodes.map(subOf).filter((s): s is string => !!s));
    // A far explosion's particles: fewer and larger (frameGovernor.ts farBlastShare), decided as it starts. A sub-emitter's
    // particles follow their parent's count, so they are only drawn larger, as their parent's are.
    const blast = !loop && !!opts.blast && this.farBlast;
    const cam = blast ? this.scene.activeCamera?.globalPosition : undefined;
    const share = cam ? farBlastShare(Vector3.Distance(cam, at)) : 1;
    if (share < 1) this.farBlasts++;
    const farOf = (node: Json) => farBlastAmount(Math.max(1, Math.min(256, num(node.amount, 8))), share);
    const parentOf = (name: string) => fx.nodes.find((n) => subOf(n) === name);
    const order = [...fx.nodes].sort((a, b) => Number(subTargets.has(String(b.name))) - Number(subTargets.has(String(a.name))));
    for (const packNode of order) {
      const name = String(packNode.name);
      if (!wanted(name) || packNode.visible === false) continue;
      const tune = packNode.type === 'GPUParticles3D' ? opts.tune?.[name] : undefined;
      const node = tune ? tuneParticles(packNode, tune) : packNode;
      if (node.type === 'GPUParticles3D') {
        if (opts.steady) continue;
        const meshSpec = node.draw_pass_1 as Json | undefined;
        // (Vol. 1 Fire VFX keeps its particles' material on the draw pass's mesh, not as an override.)
        const matSpec = (node.material_override ?? meshSpec?.material) as Json | undefined;
        if (!meshSpec || !matSpec) continue;
        const align = num(node.transform_align, 0) === 1 || num(node.transform_align, 0) === 3;
        const material = materialFor(this.scene, matSpec, fx.root, fx.set, align, `${pack}/${effect}/${name}${tk}`, this.materials, 1, opts.tint, opts.colors);
        if (!material) continue;
        if (slow < 1) this.slowed.set(material, slow);
        const subName = subOf(node);
        const target = subName ? emitters.get(subName) : undefined;
        const freq = num((node.process_material as Json | undefined)?.sub_emitter_frequency, 4);
        // Lasting effects on low graphics put out fewer particles (each a quad or a tube to fill).
        const thin = loop && this.caps.density < 1 && num(node.amount, 8) > 4 ? { amount: Math.max(2, Math.round(num(node.amount, 8) * this.caps.density)) } : {};
        const pm = (node.process_material ?? {}) as Json;
        // Godot's sub-emitter modes: 1 constant (`freq` a second), 4 at each particle's start (Fire VFX's smoke).
        const sub: SubEmit | undefined = target ? { emitter: target, freq, mode: num(pm.sub_emitter_mode, 1) === 4 ? 4 : 1, atStart: Math.max(1, Math.min(4, num(pm.sub_emitter_amount_at_start, 1))), keep: bool(pm.sub_emitter_keep_velocity, false) } : undefined;
        const sub2 = subTargets.has(name);
        const far = share < 1 ? farOf(sub2 ? (parentOf(name) ?? node) : node) : null;
        const fewer = far && !sub2 && far.amount < num(node.amount, 8) ? { amount: far.amount } : {};
        const own = { ...(sub2 ? { ...node, __subTarget: true } : node), ...thin, ...fewer };
        const pass2 = num(node.draw_passes, 1) > 1 ? (node.draw_pass_2 as Json | undefined) : undefined;
        const piece = this.pieces.take(this.baseMesh(`${pack}/${effect}/${name}`, meshSpec), pass2 ? this.baseMesh(`${pack}/${effect}/${name}#2`, pass2) : null, Emitter.room(own), false, `gv_${name}_${id}`, `gv_${name}2_${id}`);
        const e = new Emitter(piece, own, placeOf(node), material, sub);
        if (far) e.size = far.size;
        if (opts.trail) e.leaveTrail(root);
        if (opts.prefill && loop) e.prefill = true;
        if (dim) pieces.push({ meshes: e.mesh2 ? [e.mesh, e.mesh2] : [e.mesh], at: (s) => (s >= GAIN_STEPS ? material : materialFor(this.scene, matSpec, fx.root, fx.set, align, `${pack}/${effect}/${name}${tk}#g${s}`, this.materials, s / GAIN_STEPS, opts.tint, opts.colors)) });
        emitters.set(name, e);
      } else if (node.type === 'MeshInstance3D') {
        const meshSpec = node.mesh as Json | undefined;
        const matSpec = (node.material_override ?? node['surface_material_override/0'] ?? meshSpec?.material) as Json | undefined;
        if (!meshSpec || !matSpec) continue;
        const material = materialFor(this.scene, matSpec, fx.root, fx.set, false, `${pack}/${effect}/${name}${tk}`, this.materials, 1, opts.tint, opts.colors);
        if (!material) continue;
        if (opts.steady) this.still.add(material);
        else if (slow < 1) this.slowed.set(material, slow);
        const piece = this.pieces.take(this.baseMesh(`${pack}/${effect}/${name}`, meshSpec), null, 1, true, `gv_${name}_${id}`, '');
        const mesh = piece.mesh;
        mesh.material = material;
        mesh.setEnabled(true);
        if (dim) pieces.push({ meshes: [mesh], at: (s) => (s >= GAIN_STEPS ? material : materialFor(this.scene, matSpec, fx.root, fx.set, false, `${pack}/${effect}/${name}${tk}#g${s}`, this.materials, s / GAIN_STEPS, opts.tint, opts.colors)) });
        const prop = new Prop(piece, name, placeOf(node));
        prop.decay = num(matSpec['shader_parameter/effect_decay'], 0);
        props.push(prop);
      }
    }
    if (!emitters.size && !props.length) return null;
    // Emitters with no animation track start at once (Godot's `emitting` default).
    const tracks = anim?.tracks ?? [];
    const started = new Set<string>();
    for (const [name, e] of emitters) {
      const node = byName.get(name)!;
      const tr = tracks.find((t) => t.path === `${name}:emitting`);
      if (!tr && node.emitting !== false && ![...emitters.values()].some((x) => x.sub?.emitter === e)) {
        e.start(0, loop ? Infinity : (anim?.length ?? 1));
        started.add(name);
      }
    }
    const level = loop ? 0 : 1;
    const gain = dim ? Math.max(0, Math.min(1, opts.gain ?? 1)) : 1;
    const p: Playing = { t: 0, length: anim?.length ?? 1, root, emitters, props, tracks, started, speed: (opts.speed ?? 1) * slow, slowed: slow < 1, loop, stopAt: null, level, want: 1, minor: !!opts.minor, gain, fadeIn: dim ? Math.max(0, opts.fadeIn ?? 0) : 0, age: 0, step: GAIN_STEPS, pieces, owed: 0, phase: (((id - this.phaseFrom) % 6) + 6) % 6, moved: false, smooth: blast };
    if (dim) this.applyGain(p);
    this.settleNew(p);
    this.playing.push(p);
    return p;
  }

  /** A dimmed play's pieces drawn at the brightness step its gain (and fade-in) calls for now. */
  private applyGain(p: Playing): void {
    const g = p.gain * (p.fadeIn > 0 ? Math.min(1, p.age / p.fadeIn) : 1);
    const step = Math.max(1, Math.min(GAIN_STEPS, Math.round(g * GAIN_STEPS)));
    if (step === p.step) return;
    p.step = step;
    for (const piece of p.pieces) {
      const m = piece.at(step);
      if (!m) continue;
      if (this.live) this.settle(m, this.clock(), this.litNow(), frameWay(this.scene));
      for (const mesh of piece.meshes) mesh.material = m;
    }
  }

  /** The parts of effects that have ended, for the next ones. */
  readonly pieces: PiecePool;

  /** An effect's meshes given back (it has ended). */
  private end(p: Playing): void {
    for (const e of p.emitters.values()) e.end(this.pieces);
    for (const pr of p.props) this.pieces.give(pr.piece);
  }

  /** Base meshes by what they are made from (`baseMesh`). */
  private readonly shapes = new Map<string, Mesh>();

  private baseMesh(key: string, spec: Json): Mesh {
    let m = this.meshes.get(key);
    if (m) return m;
    // (Many parts are the same quad: one base for all of a shape, so that any of them can use an ended one's again.)
    const shape = this.pieces.on ? JSON.stringify(spec, (k, v: unknown) => (k === 'material' ? undefined : v)) : key;
    m = this.shapes.get(shape);
    if (!m) {
      m = godotMesh(this.scene, spec, `gvBase_${this.shapes.size}`);
      // (No caster of shadows either: a fight's 319 of them stood in the shadow map's list, atmosphere.ts worldly.)
      m.metadata = EFFECT;
      m.setEnabled(false);
      this.shapes.set(shape, m);
    }
    this.meshes.set(key, m);
    return m;
  }

  update(dtMs: number): void {
    if (!this.playing.length) return;
    const t0 = performance.now();
    this.frame(dtMs);
    this.updateMs += performance.now() - t0;
  }

  /** The effects' shader time (s). */
  private clock(): number {
    return (performance.now() - this.timeFrom) / 1000;
  }

  /** `?perfoff=fxlive`: every material ever made is brought up to date every frame. */
  readonly live = perfOn('fxlive');
  private readonly used = new Set<ShaderMaterial>();

  /** What a material is drawn with in this frame: the way colours are written, the time, the sun and the eye. */
  private settle(m: ShaderMaterial, now: number, lit: boolean, way: FrameWay): void {
    // (The graphics level or the sky's grade may have changed since it was made, or last drawn.)
    if ((framed.get(m) ?? 0) !== way.version) setFrame(m, way);
    m.setFloat('u_time', this.still.has(m) ? 0 : (now % 1000) * (this.slowed.get(m) ?? 1));
    if (!lit || !this.lit.has(m)) {
      m.setVector3('u_sunDir', this.sun.dir);
      m.setColor3('u_sunColor', this.sun.color);
      m.setColor3('u_ambient', this.sun.ambient);
      if (lit) this.lit.add(m);
    }
    m.setVector3('eye', this.scene.activeCamera?.globalPosition ?? Vector3.Zero());
  }

  /** The same for an effect that has just begun: it may be drawn before the next `frame`. */
  private settleNew(p: Playing): void {
    if (!this.live) return;
    const lit = this.litNow();
    const way = frameWay(this.scene);
    const now = this.clock();
    for (const e of p.emitters.values()) this.settle(e.mesh.material as ShaderMaterial, now, lit, way);
    for (const pr of p.props) this.settle(pr.mesh.material as ShaderMaterial, now, lit, way);
  }

  private frame(dtMs: number): void {
    const wall = Math.min(0.05, dtMs / 1000);
    // The sun's direction and colours are set on a material only when they changed since it last had them (`fxlight`:
    // each set is a lookup through the material's uniform list, five a material a frame for every effect material made;
    // docs/PERF_DRAWS_2026-11-23.md). The time and the eye change every frame.
    // Only the materials something playing is drawn with (`fxlive`): the loading screen makes some seven hundred, a fight
    // draws with fifty. One that comes into use later gets all of it there and then (`begin`, `applyGain`).
    const lit = this.litNow();
    const way = frameWay(this.scene);
    const now = this.clock();
    if (this.live) {
      const used = this.used;
      used.clear();
      for (const p of this.playing) {
        for (const e of p.emitters.values()) used.add(e.mesh.material as ShaderMaterial);
        for (const pr of p.props) used.add(pr.mesh.material as ShaderMaterial);
      }
      for (const m of used) this.settle(m, now, lit, way);
    } else for (const m of this.materials.values()) this.settle(m, now, lit, way);
    const cam = this.scene.activeCamera;
    // While the frame governor cuts (frameGovernor.ts governedStride), effects far off or off screen step every second
    // or third frame, each with the frames' time it missed summed: they keep their timing and end when they would have,
    // only in bigger steps where nobody can tell. Near and on-screen ones step every frame, so they look the same.
    // Nothing the game plays by reads an effect (they are pictures only; a lasting one's `done` may come a frame or two
    // later, and its callers only start another).
    const level = governor.level;
    const eye = level > 0 && cam && this.stride ? cam.globalPosition : null;
    // (This frame's view: the view and projection brought up to date first, so an effect coming into view as the camera
    // turns is judged by where the camera looks now, not where it looked at the last render.)
    if (eye) {
      cam!.getViewMatrix();
      cam!.getProjectionMatrix();
    }
    const planes = eye ? (Frustum.GetPlanesToRef(cam!.getTransformationMatrix(), this.planes), this.planes) : null;
    const frame = ++this.frameNo;
    // In place, in order (what `filter` kept before).
    const playing = this.playing;
    let kept = 0;
    for (let i = 0; i < playing.length; i++) {
      const p = playing[i]!;
      p.owed += wall;
      if (eye && !p.moved) {
        const stride = strideOf(p.root, eye, planes!, level, p.smooth ? p.t : -1);
        if (stride > 1 && (frame + p.phase) % stride !== 0) {
          this.skipped++;
          playing[kept++] = p;
          continue;
        }
      }
      const owed = p.owed;
      p.owed = 0;
      p.moved = false;
      this.stepped++;
      if (this.advance(p, owed, cam)) playing[kept++] = p;
    }
    playing.length = kept;
  }

  private frameNo = 0;
  /** Far and off-screen effects step less often while the governor cuts (`?perfoff=fxstride`: never; tools/perf/crowd-cost CROWD_STRIDE_AB switches it). */
  stride = perfOn('fxstride');
  /**
   * Explosions (VfxOptions.blast) step every frame in view through their burst and start with fewer, larger particles far off
   * (`?perfoff=farblast`: like any other effect, tools/perf/far-blast-cost switches it).
   */
  farBlast = perfOn('farblast');
  /** Explosions started with fewer, larger particles (far off while the governor cuts), since the page opened (the flicker check's `farblast`). */
  farBlasts = 0;
  /** Script time in `update` (ms) since the page opened (tools/perf/crowd-cost). */
  updateMs = 0;
  /** The camera's view planes this frame (kept: no garbage a frame). */
  private readonly planes: Plane[] = [0, 1, 2, 3, 4, 5].map(() => new Plane(0, 0, 0, 0));
  /** Effect steps taken and put off (far ones while the governor cuts), since the page opened (tools/perf/crowd-cost). */
  stepped = 0;
  skipped = 0;

  /** One effect's frame (`wall`: the seconds since its last one). False: it has ended (and its meshes are gone). */
  private advance(p: Playing, wall: number, cam: Camera | null): boolean {
    {
      const dt = wall * p.speed;
      p.t += dt;
      p.age += wall;
      if (p.pieces.length) this.applyGain(p);
      if (p.loop) {
        // Fade toward what's wanted (out once stopped); the emitters stop putting out particles when told.
        const target = p.stopAt !== null ? 0 : p.want;
        p.level += Math.sign(target - p.level) * Math.min(Math.abs(target - p.level), wall / FADE);
        if (p.stopAt !== null) for (const e of p.emitters.values()) e.stop(p.stopAt);
        else for (const e of p.emitters.values()) e.rearm(p.t);
      }
      // The animation: emitters switched on (and off), props moved, scaled and faded.
      for (const tr of p.tracks) {
        const [node, prop] = trackPath(tr);
        if (!node || !prop) continue;
        const v = trackAt(tr, p.t);
        if (prop === 'emitting') {
          const e = p.emitters.get(node);
          if (!e) continue;
          const on = v === true;
          if (on && !p.started.has(node) && p.stopAt === null) {
            p.started.add(node);
            // Off again at the next key that says false (a lasting effect's `open` leaves them on).
            const times = tr.keys.times?.['@PackedFloat32Array'] ?? [];
            const vals = tr.keys.values ?? [];
            const i = vals.findIndex((x, k) => x === false && times[k]! > p.t - dt);
            e.start(p.t, i >= 0 ? times[i]! : Infinity);
          }
          continue;
        }
        let pr: Prop | undefined;
        for (const x of p.props)
          if (x.name === node) {
            pr = x;
            break;
          }
        if (!pr || v === undefined) continue;
        const v3 = ctor(v, 'Vector3');
        // (Copied into the prop's own arrays: `v` may be trackAt's scratch.)
        if (prop === 'scale' && v3) set3(pr.scale, v3);
        else if (prop === 'position' && v3) set3(pr.pos, v3);
        else if (prop === 'rotation' && v3) set3(pr.rot, v3);
        else if (prop.endsWith('effect_decay') && typeof v === 'number') pr.decay = v;
        // (One-shots only: the lasting effects were tuned before this track was read.)
        else if (!p.loop && typeof v === 'number' && tr.path.endsWith('alpha_multiplier')) pr.alpha = Math.max(0, Math.min(1, v));
      }
      const showProps = p.loop ? p.level > 0.001 : p.t < p.length;
      let alive = p.loop ? p.stopAt === null || p.level > 0.001 : p.t < p.length;
      for (const e of p.emitters.values()) {
        e.level = p.level;
        e.update(p.t, dt, cam, p.root);
        alive ||= e.alive;
      }
      for (const pr of p.props) {
        pr.level = p.level;
        pr.mesh.setEnabled(showProps);
        pr.update(p.root);
      }
      // A slowed play's particles live several times longer: once it has faded to nothing (its shaders draw none of
      // it then) it would hold one of the few lasting places for seconds, unseen.
      if (p.slowed && p.loop && p.stopAt !== null && p.level <= 0.001) alive = false;
      if (!alive) this.end(p);
      return alive;
    }
  }

  /**
   * Make an effect's meshes and materials before it's first needed (played out of sight and gone at once): its
   * first play otherwise built them mid-fight. What it made stays cached for later plays. (Not forceCompilation:
   * it polls every 16 ms until the material is ready, for ever once its mesh is gone.)
   */
  warm(pack: string, effect: string, draw = false): (() => void) | null {
    const p = this.begin(pack, effect, new Vector3(0, -10000, 0), {}, false);
    if (!p) return null;
    // (A blast somewhere played with a ball of fire for its core: that core too, and the embers' trails, whose shaders are their own.)
    const colors = fireballColors(pack, effect);
    const core = colors && this.begin(pack, effect, new Vector3(0, -10000, 0), { colors, only: ['Core', 'Bits', 'BitsTrail'] }, false);
    const end = () => {
      for (const one of [p, core]) {
        const i = one ? this.playing.indexOf(one) : -1;
        if (i < 0) continue;
        this.playing.splice(i, 1);
        this.end(one!);
      }
    };
    // `draw`: it plays out of sight (its pieces draw wherever they are) until `end` is called, so each piece's
    // shader, with the particles' instancing as played, is built now (GameView.prewarm: the loading gate waits).
    if (draw) return end;
    end();
    return null;
  }

  /** At most this many one-shot effects play at once on medium graphics (each is a handful of meshes and particles). */
  static MAX_PLAYING = QUALITY.medium.playing;
  /** Minor effects play only while fewer than this many one-shots are playing (medium graphics). */
  static MAX_MINOR = QUALITY.medium.minor;

  /** How many effects are playing (tests). */
  get count(): number {
    return this.playing.length;
  }

  /** Particles alive in every playing effect (tools/perf/far-blast-cost). */
  get particles(): number {
    let n = 0;
    for (const p of this.playing) for (const e of p.emitters.values()) n += e.live;
    return n;
  }

  dispose(): void {
    for (const p of this.playing) this.end(p);
    this.playing = [];
    this.pieces.dispose();
    for (const m of this.materials.values()) m.dispose();
    for (const m of this.shapes.values()) m.dispose();
  }
}
