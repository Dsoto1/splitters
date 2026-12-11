import type { MapWeather } from './weather.ts';

/**
 * Moving clouds and their shadows (Look pass 1, docs/LOOK.md "Moving clouds and cloud shadows"; map format v64): one
 * tiling noise picture, made here from a fixed seed, is a cloud layer drifting with the wind over the photo sky
 * (game/cloudLayer.ts) and the same noise, seen from the ground along the sun, darkens the sun's light (and a little
 * of the sky's) on the ground, walls and props as soft shadows sliding by (game/cloudShadows.ts). How much of the sky is cloud is the map's
 * `weather.clouds` (MapMaker's Sky & weather: clear 0 to overcast 1), else it follows the weather (cloudAmount).
 *
 * Headless, so the tests check what the shaders compute: cloudCover and cloudShade are the shaders' sums on the CPU.
 * Slow and soft by design (Reduce flashing, docs/LOOK.md): a shadow's edge is tens of metres wide and slides at a few
 * metres a second, so a point darkens over seconds, never in a blink (the tests measure it: under a fifth of the
 * sun's light a second in a gale, a tenth with Reduce flashing).
 */

/** The noise picture's side (texels): 256² bytes, one channel. */
export const CLOUD_TEXTURE_SIZE = 256;
/** Metres of the cloud layer one repeat of the picture covers. */
export const CLOUD_TILE_M = 700;
/** The cloud layer's height (m) over the world's zero: the shadows are the layer seen along the sun from each point. */
export const CLOUD_HEIGHT_M = 1000;
/** The second, finer sample: its scale against the first, and its share of the sum (it drifts a little faster and to one side, so shapes change as they go). */
export const CLOUD_DETAIL_SCALE = 2;
export const CLOUD_DETAIL_SHARE = 0.35;
/** Half the width of a cloud's edge, in noise units (the shaders' smoothstep). Wider with Reduce flashing. */
export const CLOUD_EDGE = 0.17;
export const CLOUD_EDGE_CALM = 0.3;
/**
 * How much a cloud takes off the sun's light where it covers it: 0.95 (0.8 with Reduce flashing; 0.8 and 0.65 before
 * the owner's "make cloud shadows darker", 2026-12-07).
 */
export const CLOUD_SHADOW = 0.95;
export const CLOUD_SHADOW_CALM = 0.8;
/**
 * And off the sky's light (the hemispheric light; lamps and reflections stay): 0.35 (0.25 with Reduce flashing), so a
 * shaded patch reads as shade against the sunlit ground beside it yet keeps most of the sky's light, never near black.
 */
export const CLOUD_SKY_SHADOW = 0.35;
export const CLOUD_SKY_SHADOW_CALM = 0.25;
/** The wind's direction on the ground (unit), as the rain's (weatherVisuals.ts: from the west-south-west). */
export const CLOUD_WIND_DIR: readonly [number, number] = [9 / Math.hypot(9, 4), 4 / Math.hypot(9, 4)];

/** The layer's drift (m/s) at a wind (0-1): clouds always move a little, faster in a gale. */
export function cloudSpeed(wind: number): number {
  return 1 + 4 * Math.max(0, Math.min(1, wind));
}

/**
 * How much of the sky is cloud, 0 (clear) to 1 (overcast): the map's own `clouds` when it has one, else from the
 * weather: a few clouds on a clear day, more in fog, rain and snow under a nearly closed sky.
 */
export function cloudAmount(w: Pick<MapWeather, 'fall' | 'amount' | 'fog'> & { clouds?: number | undefined }): number {
  if (typeof w.clouds === 'number' && Number.isFinite(w.clouds)) return Math.max(0, Math.min(1, w.clouds));
  if (w.fall !== 'none' && w.amount > 0) return Math.min(1, 0.65 + 0.35 * w.amount);
  return Math.min(1, 0.3 + 0.5 * w.fog);
}

/**
 * A weather with the clouds a map asks for (`weather.clouds`), kept apart from cleanWeather so the menu's download
 * doesn't carry them: a host's weather choice (`chosen`) brings its own sky, so the map's clouds are left out then.
 */
export function withClouds<W extends MapWeather>(w: W, map: { weather?: { clouds?: number | undefined } | undefined } | null | undefined, chosen = false): W {
  const c = map?.weather?.clouds;
  return chosen || typeof c !== 'number' || !Number.isFinite(c) ? w : { ...w, clouds: Math.max(0, Math.min(1, c)) };
}

/** A few words for an amount (MapMaker's slider): Clear, A few clouds, Cloudy, Mostly cloudy, Overcast. */
export function cloudLabel(amount: number): string {
  return amount <= 0.02 ? 'Clear' : amount < 0.3 ? 'A few clouds' : amount < 0.6 ? 'Cloudy' : amount < 0.9 ? 'Mostly cloudy' : 'Overcast';
}

/** xorshift32 from a seed: the lattice the noise is made from. */
function lattice(n: number, seed: number): Float32Array {
  const out = new Float32Array(n * n);
  let h = seed >>> 0 || 1;
  for (let i = 0; i < out.length; i++) {
    h ^= h << 13;
    h ^= h >>> 17;
    h ^= h << 5;
    out[i] = (h >>> 0) / 4294967296;
  }
  return out;
}

/**
 * The cloud noise: `size`² bytes that tile both ways, four octaves of smooth value noise (puffy lumps over a few broad
 * banks), stretched to fill 0-255. The same seed makes the same picture on every machine (the clouds are cosmetic and
 * each player's own, but everyone sees the same sky).
 */
export function cloudNoise(size = CLOUD_TEXTURE_SIZE, seed = 0xc10d5): Uint8Array {
  const sum = new Float32Array(size * size);
  let amp = 1;
  for (let o = 0; o < 4; o++) {
    const cells = 4 << o;
    const g = lattice(cells, seed + o * 7919);
    for (let y = 0; y < size; y++) {
      const fy = (y / size) * cells;
      const y0 = Math.floor(fy);
      const ty = fy - y0;
      const sy = ty * ty * (3 - 2 * ty);
      const r0 = (y0 % cells) * cells;
      const r1 = ((y0 + 1) % cells) * cells;
      for (let x = 0; x < size; x++) {
        const fx = (x / size) * cells;
        const x0 = Math.floor(fx);
        const tx = fx - x0;
        const sx = tx * tx * (3 - 2 * tx);
        const c0 = x0 % cells;
        const c1 = (x0 + 1) % cells;
        const a = g[r0 + c0]! + (g[r0 + c1]! - g[r0 + c0]!) * sx;
        const b = g[r1 + c0]! + (g[r1 + c1]! - g[r1 + c0]!) * sx;
        sum[y * size + x]! += (a + (b - a) * sy) * amp;
      }
    }
    amp *= 0.5;
  }
  let lo = Infinity;
  let hi = -Infinity;
  for (const v of sum) {
    if (v < lo) lo = v;
    if (v > hi) hi = v;
  }
  const out = new Uint8Array(size * size);
  for (let i = 0; i < sum.length; i++) out[i] = Math.round(((sum[i]! - lo) / (hi - lo || 1)) * 255);
  return out;
}

/** The noise at a point in picture repeats (u, v), bilinear and wrapping: what the GPU's linear filter reads (0-1). */
export function sampleCloudNoise(noise: Uint8Array, u: number, v: number, size = CLOUD_TEXTURE_SIZE): number {
  const fx = (u - Math.floor(u)) * size - 0.5;
  const fy = (v - Math.floor(v)) * size - 0.5;
  const x0 = Math.floor(fx);
  const y0 = Math.floor(fy);
  const tx = fx - x0;
  const ty = fy - y0;
  const at = (x: number, y: number) => noise[(((y % size) + size) % size) * size + (((x % size) + size) % size)]! / 255;
  const a = at(x0, y0) + (at(x0 + 1, y0) - at(x0, y0)) * tx;
  const b = at(x0, y0 + 1) + (at(x0 + 1, y0 + 1) - at(x0, y0 + 1)) * tx;
  return a + (b - a) * ty;
}

/** Where the two samples sit at a time (picture repeats, wrapped to 0-1 so the GPU keeps its precision): [u1, v1, u2, v2]. */
export function cloudDrift(seconds: number, wind: number): [number, number, number, number] {
  const d = (cloudSpeed(wind) * seconds) / CLOUD_TILE_M;
  const [wx, wz] = CLOUD_WIND_DIR;
  const fr = (v: number) => v - Math.floor(v);
  // The fine sample: 1.4 times as fast and turned 25° off the wind, so lumps grow and fade as the banks pass.
  const c = Math.cos(0.44);
  const s = Math.sin(0.44);
  const d2 = d * 1.4 * CLOUD_DETAIL_SCALE;
  return [fr(-wx * d), fr(-wz * d), fr(-(wx * c - wz * s) * d2 + 0.37), fr(-(wx * s + wz * c) * d2 + 0.61)];
}

/** The two samples summed, as the shaders do (0-1). */
function field(noise: Uint8Array, u: number, v: number, drift: readonly number[]): number {
  const a = sampleCloudNoise(noise, u + drift[0]!, v + drift[1]!);
  const b = sampleCloudNoise(noise, u * CLOUD_DETAIL_SCALE + drift[2]!, v * CLOUD_DETAIL_SCALE + drift[3]!);
  return a * (1 - CLOUD_DETAIL_SHARE) + b * CLOUD_DETAIL_SHARE;
}

/**
 * The noise level a cloud starts at for an amount: the summed field's quantile, so that `amount` of the sky is cloud
 * (half covered or more past the edge's middle). Off the ends: nothing (amount 0) or all of it (1).
 */
export function cloudThreshold(noise: Uint8Array, amount: number, size = CLOUD_TEXTURE_SIZE): number {
  if (amount <= 0) return 2;
  if (amount >= 1) return -1;
  const step = 2;
  const vals: number[] = [];
  for (let y = 0; y < size; y += step) for (let x = 0; x < size; x += step) vals.push(field(noise, (x + 0.5) / size, (y + 0.5) / size, [0, 0, 0.37, 0.61]));
  vals.sort((a, b) => a - b);
  return vals[Math.min(vals.length - 1, Math.floor((1 - amount) * vals.length))]!;
}

export interface CloudParams {
  /** cloudThreshold for the amount. */
  threshold: number;
  /** Half the edge's width (CLOUD_EDGE, or CLOUD_EDGE_CALM). */
  edge: number;
  /** What a full cloud takes off the sun's light (0: no shadows). */
  strength: number;
  /** cloudDrift now. */
  drift: readonly number[];
  /** The direction to the sun (unit; y up). */
  toSun: readonly [number, number, number];
}

/** How much cloud covers the layer at a world point (x, z on the layer), 0-1: the shaders' smoothstep. */
export function cloudCover(noise: Uint8Array, x: number, z: number, p: Pick<CloudParams, 'threshold' | 'edge' | 'drift'>): number {
  const n = field(noise, x / CLOUD_TILE_M, z / CLOUD_TILE_M, p.drift);
  const t = Math.max(0, Math.min(1, (n - (p.threshold - p.edge)) / (2 * p.edge)));
  return t * t * (3 - 2 * t);
}

/**
 * The sun's steepest slant the shadows follow (its height over the ground, as the shaders clamp it): 0.3 (some 17°;
 * 0.12 before 2026-12-10). A point's shade is read along the sun at its own height, so as the sun moves its shadows
 * slide by the slant's change times that height: near 0.12, a wall's or a hilltop's at 20-60 m slid 5-15 m/s under the
 * day cycle (the owner's St. Jasper's walls "like the clouds were moving really fast"); from 0.3 on, at most a fifth of that.
 */
export const CLOUD_SUN_MIN_Y = 0.3;

/** The least of the shadows' strength the fade keeps (night under the moon, a sun on the horizon). */
export const CLOUD_FADE_MIN = 0.25;

/**
 * How much of the shadows' strength shows for the light as it is (0.25-1): faint where there is little direct light to
 * shade (the moon's 0.48 against the day's 1.2; dusk, mist) and as the sun nears the horizon (its height `toSunY`,
 * 0.1-0.35). Both are where the sliding was fastest and the owner saw it (2026-12-10: "still kinda showing when moon
 * was out"); a full clear day keeps its shadows as approved.
 */
export function cloudShadowFade(toSunY: number, sunIntensity: number): number {
  const ss = (a: number, b: number, x: number) => {
    const t = Math.max(0, Math.min(1, (x - a) / (b - a)));
    return t * t * (3 - 2 * t);
  };
  return CLOUD_FADE_MIN + (1 - CLOUD_FADE_MIN) * ss(0.1, 0.35, toSunY) * ss(0.45, 0.9, sunIntensity);
}

/** [x, z] per metre of height a point's line to the sun moves (the shaders' `cloudSun.xy`). */
export function cloudSunSlant(toSun: readonly [number, number, number]): [number, number] {
  const y = Math.max(CLOUD_SUN_MIN_Y, toSun[1]);
  return [toSun[0] / y, toSun[2] / y];
}

/**
 * How fast (m/s over the ground) the shadows may slide because the sun moved (0.5 with Reduce flashing). The shade
 * picture holds the layer as the sun sees it: its offset is the sun's slant times the layer's height (1,000 m), so
 * under the day cycle (a day in 24 minutes: the sun 60 times as fast as the real one) the shadows raced over the ground
 * at 2 m/s at noon, 30-60 m/s in the morning and evening and over 200 m/s as the sun or moon neared the horizon: every
 * point flicking between sun and shade several times a second (owner, 2026-12-10: "the sun shining through clouds is
 * causing it to look like it flickers"). The offset now follows the sun at most this fast; which cloud is over which
 * patch of ground is the clouds' own business (nobody can tell), while a wall and the ground at its foot still agree
 * (each point slides along the light's own direction in the materials' shader).
 */
export const CLOUD_SUN_SLIDE = 1;
export const CLOUD_SUN_SLIDE_CALM = 0.5;

/**
 * The shade picture's sun offset (repeats, each in [0, 1)) moved from `from` toward `to` the shortest way round the
 * repeat, by at most `step` repeats; `from` null: at `to` at once (the first frame).
 */
export function followSunOffset(from: readonly [number, number] | null, to: readonly [number, number], step: number): [number, number] {
  const wrap = (v: number) => v - Math.floor(v);
  if (!from) return [wrap(to[0]), wrap(to[1])];
  const near = (d: number) => d - Math.round(d);
  const dx = near(to[0] - from[0]);
  const dz = near(to[1] - from[1]);
  const len = Math.hypot(dx, dz);
  const k = len > step && len > 0 ? step / len : 1;
  return [wrap(from[0] + dx * k), wrap(from[1] + dz * k)];
}

/**
 * What multiplies the sun's light at a world point: 1 in the open, down to 1 − strength under a full cloud. With
 * `strength` CLOUD_SKY_SHADOW(_CALM) it is what multiplies the sky's light there (the shade picture's second channel).
 */
export function cloudShade(noise: Uint8Array, at: { x: number; y: number; z: number }, p: CloudParams): number {
  if (p.strength <= 0) return 1;
  const [sx, sz] = cloudSunSlant(p.toSun);
  const up = CLOUD_HEIGHT_M - at.y;
  return 1 - p.strength * cloudCover(noise, at.x + sx * up, at.z + sz * up, p);
}
