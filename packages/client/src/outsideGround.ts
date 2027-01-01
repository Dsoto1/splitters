import { RawTexture } from '@babylonjs/core/Materials/Textures/rawTexture.js';
import { Texture } from '@babylonjs/core/Materials/Textures/texture.js';
import type { BaseTexture } from '@babylonjs/core/Materials/Textures/baseTexture.js';
import type { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial.js';
import type { Scene } from '@babylonjs/core/scene.js';
import type { MaterialDefinition } from '@tiletrigger/shared';
import { sliced } from './game/sliced.ts';

/**
 * The land outside a map without rows (docs/LOOK.md, "The land outside"). A ground's picture repeats every few metres,
 * and where it has light and dark patches (snow, dirt, moss, rock) open land shows them in rows. For that land the
 * picture is laid MIX_TILES by MIX_TILES times into one of its own and shifted copies are strewn over it, once, while
 * the map loads: drawn as before (one read, the same shader), it repeats MIX_TILES times as far apart. Always the same
 * (a fixed seed), in small steps, and never once the match is on: a picture that comes too late leaves the land as it was.
 */
export const MIX_TILES = 4;
/** The mixed picture's side (texels): the land outside is a few metres off at the nearest. */
export const MIX_SIZE = 1024;
/** The same on High: from the border at eye height the smaller one is softer than the ground's own picture. */
export const MIX_SIZE_HIGH = 2048;
/** After a lost context every picture of the match is loaded again at once, and no loading screen waits: a longer wait (ms). */
export const WAIT_AGAIN_MS = 120000;
/** Shifted copies strewn over it. */
const COPIES = MIX_TILES * MIX_TILES * 5;
/** How deep a copy's edge is torn, and how wide its rim fades (shares of a tile). */
const RAGGED = 0.2;
const RIM = 0.05;

/**
 * How far brightness swings between the picture's eighths (their standard deviation, 0 to 255) before it is mixed.
 * Grass, gravel and sand have 0.4 to 1.5 and show no rows; dirt 5, moss 6, mossy rock 7, snow 20.
 */
export const UNEVEN = 4.5;

/** Whether a ground lies as it fell. (Paving, tiles and planks are laid in a pattern: strewing pieces over them would break it. Lava glows by a third picture.) */
export const looseGround = (def: Pick<MaterialDefinition, 'category' | 'surface' | 'texture' | 'emissive'>): boolean => !!def.texture && !def.emissive && (def.category === 'Ground' || def.surface === 'rock');

/** How uneven a picture is, from its copy 8 by 8 texels small (rgba). */
export function unevenness(px: ArrayLike<number>): number {
  const n = Math.floor(px.length / 4);
  let sum = 0;
  let squares = 0;
  for (let i = 0; i < n; i++) {
    const l = 0.2126 * px[i * 4]! + 0.7152 * px[i * 4 + 1]! + 0.0722 * px[i * 4 + 2]!;
    sum += l;
    squares += l * l;
  }
  return n ? Math.sqrt(Math.max(0, squares / n - (sum / n) ** 2)) : 0;
}

/** Where the copies go: the shift of each and its middle, in tiles. The colours and the bumps take the same, so they stay together. */
export function strewn(): { ox: number; oy: number; cx: number; cy: number }[] {
  let s = 7;
  const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647;
  return Array.from({ length: COPIES }, () => ({ ox: rnd(), oy: rnd(), cx: rnd() * MIX_TILES, cy: rnd() * MIX_TILES }));
}

/** A field of soft bumps from 0 to 1 over `P` x `P` texels, `cells` of them a side, the same every time. */
function bumpy(P: number, cells: number, seed: number): (x: number, y: number) => number {
  let s = seed;
  const at = Float64Array.from({ length: (cells + 1) ** 2 }, () => (s = (s * 16807) % 2147483647) / 2147483647);
  return (x, y) => {
    const [i, j] = [Math.floor((x * cells) / P), Math.floor((y * cells) / P)];
    const [u, v] = [(x * cells) / P - i, (y * cells) / P - j].map((f) => f * f * (3 - 2 * f)) as [number, number];
    const row = (k: number) => at[k * (cells + 1) + i]! * (1 - u) + at[k * (cells + 1) + i + 1]! * u;
    return row(j) * (1 - v) + row(j + 1) * v;
  };
}

/**
 * How much a copy covers at each of its texels, in 256ths (whole numbers, so every device mixes the same bytes): a round
 * patch with a ragged and narrow rim. A wide soft one leaves two pictures half see-through over each other: it looks
 * washed out from close by, a seventh of the contrast gone.
 */
function patch(P: number): Uint16Array {
  const cover = new Uint16Array(P * P);
  const [coarse, fine] = [bumpy(P, 8, 3), bumpy(P, 20, 5)];
  for (let y = 0; y < P; y++)
    for (let x = 0; x < P; x++) {
      const d = Math.sqrt((x - P / 2) ** 2 + (y - P / 2) ** 2) / P;
      const rim = 0.5 - RAGGED * (coarse(x, y) * 0.6 + fine(x, y) * 0.4);
      cover[y * P + x] = Math.round(256 * Math.min(1, Math.max(0, (rim - d) / RIM)));
    }
  return cover;
}

/** A square picture (rgba) as a mix `size` wide (a power of two) in steps: the first lays the tiles, each after it strews one copy. */
export function mixSteps(src: ArrayLike<number>, side: number, size = MIX_SIZE): { px: Uint8Array; steps: (() => void)[] } {
  const P = size / MIX_TILES;
  const px = new Uint8Array(size * size * 4);
  const tile = new Uint8Array(P * P * 4);
  const lay = () => {
    // A texel of the tile is the mean of those of the picture it covers.
    const k = Math.max(1, Math.round(side / P));
    for (let y = 0; y < P; y++)
      for (let x = 0; x < P; x++)
        for (let c = 0; c < 4; c++) {
          let sum = 0;
          for (let b = 0; b < k; b++) for (let a = 0; a < k; a++) sum += src[((Math.floor((y * side) / P) + b) * side + Math.floor((x * side) / P) + a) * 4 + c]!;
          tile[(y * P + x) * 4 + c] = Math.round(sum / (k * k));
        }
    for (let y = 0; y < size; y++) for (let i = 0; i < MIX_TILES; i++) px.set(tile.subarray((y % P) * P * 4, ((y % P) + 1) * P * 4), (y * size + i * P) * 4);
  };
  const cover = patch(P);
  const strew = ({ ox, oy, cx, cy }: { ox: number; oy: number; cx: number; cy: number }) => () => {
    const [mx, my, sx, sy] = [Math.round(cx * P), Math.round(cy * P), Math.round(ox * P), Math.round(oy * P)];
    // (Both sides are powers of two: `&` brings a place back in over the edge.)
    for (let y = 0; y < P; y++) {
      const to = ((my + y) & (size - 1)) * size;
      const from = ((sy + y) & (P - 1)) * P;
      for (let x = 0; x < P; x++) {
        const w = cover[y * P + x]!;
        if (!w) continue;
        const a = (to + ((mx + x) & (size - 1))) * 4;
        const b = (from + ((sx + x) & (P - 1))) * 4;
        px[a] = (px[a]! * (256 - w) + tile[b]! * w + 128) >> 8;
        px[a + 1] = (px[a + 1]! * (256 - w) + tile[b + 1]! * w + 128) >> 8;
        px[a + 2] = (px[a + 2]! * (256 - w) + tile[b + 2]! * w + 128) >> 8;
      }
    }
  };
  return { px, steps: [lay, ...strewn().map(strew)] };
}

/** The mixed pictures of one ground. */
export interface MixedGround {
  colour: Texture;
  bump: Texture | null;
  dispose(): void;
}

/** How long the pictures may take to come before the land keeps its own: the loading screen never waits longer for them. */
const WAIT_MS = 15000;

async function come(tex: BaseTexture, stop: () => boolean, wait: number): Promise<boolean> {
  // (Asked, not awaited by its signal: a picture that comes again after a lost context gives none.)
  for (const end = Date.now() + wait; !tex.isReady(); await new Promise((r) => setTimeout(r, 30))) if (stop() || Date.now() > end) return false;
  return true;
}

/**
 * The mixed pictures for a ground drawn in `mat`, or null where the land keeps its own: an even picture, one that didn't
 * come, a page that can't read a picture back, or `stop()` (the land went). The scene isn't ready meanwhile, so the
 * loading screen waits for it.
 */
export async function mixGround(scene: Scene, mat: StandardMaterial, stop: () => boolean, size = MIX_SIZE, wait = WAIT_MS): Promise<MixedGround | null> {
  const from = [mat.diffuseTexture, mat.bumpTexture] as const;
  if (!from[0]) return null;
  const pending = {};
  scene.addPendingData(pending);
  const made: Texture[] = [];
  try {
    if (!(await Promise.all(from.map((t) => (t ? come(t, stop, wait) : true)))).every(Boolean) || stop()) return null;
    const side = from[0].getSize().width;
    if (side < 8 || side !== from[0].getSize().height) return null;
    const small = await from[0].readPixels(0, Math.round(Math.log2(side / 8)));
    if (!small || stop() || unevenness(bytes(small)) < UNEVEN) return null;
    for (const t of from) {
      if (!t) continue;
      // (As it lies in the card's memory, so nothing is turned over on the way back.)
      const { width, height } = t.getSize();
      const px = width === height ? await t.readPixels() : null;
      if (!px || stop()) return null;
      const mix = mixSteps(bytes(px), width, size);
      await sliced(mix.steps, (step) => step(), 8, stop);
      if (stop()) return null;
      const tex = RawTexture.CreateRGBATexture(mix.px, size, size, scene, true, false, Texture.TRILINEAR_SAMPLINGMODE);
      // Babylon would keep the bytes for a lost context (34 MB on High). That is rare: BackdropVisuals mixes again then.
      tex.getInternalTexture()!._bufferView = null;
      tex.name = `outside_${t.name}`;
      tex.wrapU = tex.wrapV = Texture.WRAP_ADDRESSMODE;
      tex.anisotropicFilteringLevel = t.anisotropicFilteringLevel;
      made.push(tex);
    }
    const [colour, bump = null] = made.splice(0) as [Texture, Texture?];
    return { colour, bump, dispose: () => (colour.dispose(), bump?.dispose()) };
  } catch (e) {
    console.warn('the land outside keeps its own picture:', e);
    return null;
  } finally {
    for (const t of made) t.dispose();
    scene.removePendingData(pending);
  }
}

const bytes = (v: ArrayBufferView): Uint8Array => new Uint8Array(v.buffer, v.byteOffset, v.byteLength);
