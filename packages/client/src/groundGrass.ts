import { cellGround, groundBase, type MapDocument, type TerrainData } from '@tiletrigger/shared';
import { perfOn } from './game/perfSwitches.ts';

/**
 * GROUND-GRASS (owner, 2026-12-31): St. Jasper's lawns don't look laid out by the metre (docs/verify/2026-12-31-ground-grass;
 * `?perfoff=groundgrass`: as before). In matches on the campus alone (`groundGrassFor`); MapMaker shows the plain lawn.
 *
 * What it changes is worked out once, as the ground is built: nothing is added to a picture but the soft borders on Low
 * (`softOnLow`). (The lawn's own colour goes on by a line in the merged ground's shader, levelMerge.ts `lawn`: on this ground alone.)
 * - the lawn's own colour goes a little lighter, darker, drier over 10 to 30 m, by its corners (the merged ground carries a
 *   tint a corner already), and its picture is a little finer and laid a little out of line, so its rows don't show;
 * - the carpet's tufts stand shorter and narrower than the taller ones among them (foliage.ts), the same ones in the same places;
 * - a painted border and a dirt trail's edge are ragged and fade, where they were ruled lines.
 */
export const LAWN = 'core.mown_lawn';

/** St. Jasper's: the map's id, which a version of it published from MapMaker keeps (shared map/slot.ts). */
export const CAMPUS = 'st_johns';
/** Whether a map is the campus: itself, built in or published, or a copy made of it in MapMaker (its `parentId`; a copy of a copy names that one and isn't). */
export const isCampus = (m: Pick<MapDocument['metadata'], 'id' | 'parentId'>): boolean => m.id === CAMPUS || m.parentId === CAMPUS;

/** Whether a match draws this map's ground so. */
export const groundGrassFor = (doc: Pick<MapDocument, 'metadata' | 'terrain'>, on = perfOn('groundgrass')): boolean =>
  on && !!doc.terrain && isCampus(doc.metadata) && groundBase(doc.terrain) === LAWN;

/** The most of a map's ground (a share of its cells, as played: its paths laid in) that may be painted for Low to draw soft borders. */
export const SPARSE_PAINT = 0.08;
/**
 * Whether Low draws this lawn's painted borders soft, as Medium and High do: each cell on a border is drawn once more, so
 * only where few are painted (the campus: 5.5 % of its cells).
 */
export function softOnLow(t: TerrainData): boolean {
  const base = groundBase(t);
  let painted = 0;
  for (let i = 0; i < t.materials.length; i++) if (cellGround(t, i) !== base) painted++;
  return painted <= t.materials.length * SPARSE_PAINT;
}

/** How a tuft of the carpet stands on this lawn against its own size, and a taller one. */
export interface TuftSizes {
  readonly grass: { readonly wide: number; readonly high: number };
  readonly tall: { readonly wide: number; readonly high: number };
}
/**
 * A little finer than their own size. Smaller still (Low's) the same plants covered under half of what they cover full
 * size, and the lawn looked bare; so they cover about four fifths.
 */
export const TUFTS: TuftSizes = { grass: { wide: 0.9, high: 0.87 }, tall: { wide: 0.95, high: 1 } };
/** On Low: as they were before the above (owner: Low unchanged). */
export const TUFTS_LOW: TuftSizes = { grass: { wide: 0.7, high: 0.6 }, tall: { wide: 0.85, high: 0.95 } };

/** Metres a repeat of the lawn's picture (its own: 3). */
export const LAWN_SCALE = 2.2;
/** How far the picture is pushed out of line (m). */
const WARP = 0.45;
/** How much lighter or darker, and how much drier or greener, at the most (shares of the colour). */
const SHADE = 0.17;
const DRY = 0.25;
/** The outermost metres of the ground go back to the plain lawn, which the land past the border is drawn in. */
const RIM = 20;

const hash = (x: number, z: number, seed: number): number => {
  let h = Math.imul(x, 0x27d4eb2d) ^ Math.imul(z, 0x165667b1) ^ Math.imul(seed, 0x9e3779b1);
  h = Math.imul(h ^ (h >>> 15), 0x85ebca6b);
  h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35);
  return ((h ^ (h >>> 16)) >>> 0) / 0xffffffff;
};

/** Smooth noise from -1 to 1, its hills about `size` metres apart: the same at a place on every machine. */
export function hills(x: number, z: number, size: number, seed: number): number {
  const u = x / size;
  const v = z / size;
  const c = Math.floor(u);
  const r = Math.floor(v);
  const ease = (t: number): number => t * t * (3 - 2 * t);
  const fx = ease(u - c);
  const fz = ease(v - r);
  const top = hash(c, r, seed) * (1 - fx) + hash(c + 1, r, seed) * fx;
  const low = hash(c, r + 1, seed) * (1 - fx) + hash(c + 1, r + 1, seed) * fx;
  return (top * (1 - fz) + low * fz) * 2 - 1;
}

/** The lawn's colour at a corner of the ground, as shares of its own (written into `out` at `at`). */
export function lawnColour(t: TerrainData, x: number, z: number, out: { [i: number]: number }, at = 0): void {
  const far = Math.min(x - t.origin[0], z - t.origin[1], t.origin[0] + (t.cols - 1) * t.spacing - x, t.origin[1] + (t.rows - 1) * t.spacing - z);
  const rim = Math.max(0, Math.min(1, far / RIM));
  const light = (hills(x, z, 27, 1) * 0.6 + hills(x, z, 11, 2) * 0.4) * SHADE * rim;
  const dry = (hills(x, z, 34, 3) * 0.6 + hills(x, z, 13, 4) * 0.4) * DRY * rim;
  out[at] = 1 + light + dry;
  out[at + 1] = 1 + light + dry * 0.25;
  out[at + 2] = 1 + light - dry * 0.4;
}

/** How far past the ground's edge the lawn's tufts go on (m), by a line that wanders between the two. */
const PAST: readonly [number, number] = [8, 12];
/** How far along the edge a tuft past it stands from its mirror image, at most (m): so the two sides are no picture of each other. */
const ASIDE = 1.5;
/**
 * Where tufts stand past the ground's edge because of the one at (x, z), so that the lawn has no straight end
 * (`?perfoff=grasspast`: none): about its mirror image over the side near it, and near a corner over both. At the edge
 * every tuft has one, so the lawn goes on as dense as it is; further out fewer and fewer, unevenly, none past 8 to 12 m.
 * foliage.ts takes as many from the whole lawn (`takenBefore`), so there is not one more.
 */
export function pastEdge(t: TerrainData, x: number, z: number): [number, number][] {
  const mirror = (v: number, from: number, to: number): [number, number] => (v - from < to - v ? [v - from, 2 * from - v] : [to - v, 2 * to - v]);
  const [gx, mx] = mirror(x, t.origin[0], t.origin[0] + (t.cols - 1) * t.spacing);
  const [gz, mz] = mirror(z, t.origin[1], t.origin[1] + (t.rows - 1) * t.spacing);
  if (Math.min(gx, gz) >= PAST[1]) return [];
  const seed = (n: number): number => hash(Math.round(x * 1000), Math.round(z * 1000), n);
  const out: [number, number][] = [];
  const over = (d: number, px: number, pz: number, n: number): void => {
    const reach = PAST[0] + ((PAST[1] - PAST[0]) * (hills(x, z, 9, 9) + 1)) / 2;
    if (d < reach && seed(n) < (1 - d / reach) ** (2 + hills(x, z, 3, 10))) out.push([px, pz]);
  };
  const aside = (seed(14) * 2 - 1) * ASIDE;
  // (Along the edge, never back over a corner of the ground.)
  over(gx, mx, gz > ASIDE ? z + aside : z, 11);
  over(gz, gx > ASIDE ? x + aside : x, mz, 12);
  over(Math.hypot(gx, gz), mx, mz, 13);
  return out;
}

/** The order the lawn's tufts are taken in for those past its edge: a fixed draw by place, so even over the lawn and the same every time. */
export const takenBefore = (x: number, z: number): number => hash(Math.round(x * 1000), Math.round(z * 1000), 15);

/** Where in its picture the lawn is read at a corner of the ground (metres, before the picture's own scale). */
export const lawnAt = (x: number, z: number): [number, number] => [x + hills(x, z, 14, 5) * WARP, z + hills(x, z, 14, 6) * WARP];

/** How ragged a border is at a place: -1 to 1, by the metre. */
export const ragged = (x: number, z: number): number => hills(x, z, 1.7, 7) * 0.6 + hills(x, z, 0.8, 8) * 0.4;

/** A trail's cover at `d` metres from the edge of one `width` wide: none at the edge, whole a little way in, by a wandering line. */
export const trailCover = (d: number, width: number, x: number, z: number): number => {
  if (d <= 1e-4) return 0;
  const by = Math.min(1, width / 2.4);
  const v = Math.max(0, Math.min(1, (d - TRAIL_WANDER * by * (1 + ragged(x, z))) / (TRAIL_FADE * by)));
  return v * v * (3 - 2 * v);
};
const TRAIL_WANDER = 0.16;
const TRAIL_FADE = 0.6;
/** A trail's columns are this far apart (m), so that its fade has corners to lie on. */
export const TRAIL_COLUMN = 0.3;
