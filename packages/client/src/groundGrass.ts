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

/** How a tuft of the carpet stands against today's size, and a taller one. */
export const CARPET = { wide: 0.7, high: 0.6 } as const;
export const TALLER = { wide: 0.85, high: 0.95 } as const;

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

/** How far the lawn's tufts go on past the ground's edge, and how far in they thin out for it (m), by a line that wanders between the two. */
const PAST: readonly [number, number] = [8, 12];
/**
 * Where the lawn's tuft at (x, z) stands once its edge is no straight line (`?perfoff=grasspast`: where it was): some of those near
 * the ground's edge, half of them at the edge itself and none from 8 to 12 m in, go over to the same distance outside. So they are as
 * dense on both sides of the edge, thin out evenly across it, and there is not one more. Null: it stays.
 */
export function pastEdge(t: TerrainData, x: number, z: number): [number, number] | null {
  const x1 = t.origin[0] + (t.cols - 1) * t.spacing;
  const z1 = t.origin[1] + (t.rows - 1) * t.spacing;
  const gaps = [x - t.origin[0], x1 - x, z - t.origin[1], z1 - z];
  const near = Math.min(...gaps);
  const reach = PAST[0] + ((PAST[1] - PAST[0]) * (hills(x, z, 9, 9) + 1)) / 2;
  if (near >= reach) return null;
  const share = 0.5 * (1 - near / reach) * (1 + 0.5 * hills(x, z, 3, 10));
  if (hash(Math.round(x * 1000), Math.round(z * 1000), 11) >= share) return null;
  const side = gaps.indexOf(near);
  return side === 0 ? [t.origin[0] - near, z] : side === 1 ? [x1 + near, z] : side === 2 ? [x, t.origin[1] - near] : [x, z1 + near];
}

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
