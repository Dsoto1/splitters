import type { MapEntity } from './schema.ts';
import type { TerrainData } from './terrain.ts';

/**
 * Lakes to a height (docs/MAPMAKER_TERRAIN.md, T4; map format v71). A water entity marked `lake` is not a box: it
 * fills the ground below its level (its top: position y + size y) outward from its own point until it meets higher
 * ground, so its shore follows the terrain. The flood is worked out from the point, the level and the ground as
 * played, here, by the sim, the bots' navigation, the client and MapMaker alike; it is never stored. Whole
 * centimetres, so it is the same on every machine.
 */
export type LakeEntity = Extract<MapEntity, { kind: 'water' }>;

export interface LakeFlood {
  /** 1 for each flooded cell ((cols − 1) × (rows − 1), row by row). */
  cells: Uint8Array;
  /** The flooded cells' bounds (cell indices, inclusive) and how many there are. */
  c0: number;
  r0: number;
  c1: number;
  r1: number;
  count: number;
  /** The water level (world Y) and the lowest ground under it. */
  level: number;
  lowest: number;
  /** The water reaches the terrain's edge: it would run off the map. */
  spills: boolean;
}

/** A rectangle of flooded cells (cell indices, inclusive). */
export interface LakeRect {
  c0: number;
  r0: number;
  c1: number;
  r1: number;
}

/**
 * The flood from (x, z) up to `level`: the ground points lower than the level that can be reached from the point
 * without crossing higher ground, and every cell with such a point at a corner. Null when the point is off the
 * terrain or its ground is at or above the level (a dry lake).
 */
export function lakeFlood(t: TerrainData, x: number, z: number, level: number): LakeFlood | null {
  const { cols, rows } = t;
  const fc = (x - t.origin[0]) / t.spacing, fr = (z - t.origin[1]) / t.spacing;
  if (!(fc >= 0 && fr >= 0 && fc <= cols - 1 && fr <= rows - 1)) return null;
  const top = Math.round((level - t.baseY) * 100);
  const wet = (i: number): boolean => t.heights[i]! < top;
  // Start from the lowest wet corner of the cell the point is in.
  const c = Math.min(cols - 2, Math.floor(fc)), r = Math.min(rows - 2, Math.floor(fr));
  let start = -1;
  for (const i of [r * cols + c, r * cols + c + 1, (r + 1) * cols + c, (r + 1) * cols + c + 1]) if (wet(i) && (start < 0 || t.heights[i]! < t.heights[start]!)) start = i;
  if (start < 0) return null;
  const reached = new Uint8Array(cols * rows);
  const queue = new Int32Array(cols * rows);
  let head = 0, tail = 0;
  reached[start] = 1;
  queue[tail++] = start;
  let low = t.heights[start]!;
  let spills = false;
  while (head < tail) {
    const i = queue[head++]!;
    const vc = i % cols, vr = (i - vc) / cols;
    if (t.heights[i]! < low) low = t.heights[i]!;
    if (vc === 0 || vr === 0 || vc === cols - 1 || vr === rows - 1) spills = true;
    if (vc > 0 && !reached[i - 1] && wet(i - 1)) { reached[i - 1] = 1; queue[tail++] = i - 1; }
    if (vc < cols - 1 && !reached[i + 1] && wet(i + 1)) { reached[i + 1] = 1; queue[tail++] = i + 1; }
    if (vr > 0 && !reached[i - cols] && wet(i - cols)) { reached[i - cols] = 1; queue[tail++] = i - cols; }
    if (vr < rows - 1 && !reached[i + cols] && wet(i + cols)) { reached[i + cols] = 1; queue[tail++] = i + cols; }
  }
  const cc = cols - 1, rc = rows - 1;
  const cells = new Uint8Array(cc * rc);
  let c0 = cc, r0 = rc, c1 = -1, r1 = -1, count = 0;
  for (let cr = 0; cr < rc; cr++) {
    for (let ccx = 0; ccx < cc; ccx++) {
      const v = cr * cols + ccx;
      if (!(reached[v] || reached[v + 1] || reached[v + cols] || reached[v + cols + 1])) continue;
      cells[cr * cc + ccx] = 1;
      count++;
      if (ccx < c0) c0 = ccx;
      if (ccx > c1) c1 = ccx;
      if (cr < r0) r0 = cr;
      if (cr > r1) r1 = cr;
    }
  }
  return { cells, c0, r0, c1, r1, count, level: t.baseY + top / 100, lowest: t.baseY + low / 100, spills };
}

/** The flooded cells as a few rectangles: runs along each row, joined with the same run in the rows below. */
export function lakeRects(t: Pick<TerrainData, 'cols'>, f: LakeFlood): LakeRect[] {
  const cc = t.cols - 1;
  const out: LakeRect[] = [];
  let open = new Map<string, LakeRect>();
  for (let r = f.r0; r <= f.r1; r++) {
    const next = new Map<string, LakeRect>();
    for (let c = f.c0; c <= f.c1; c++) {
      if (!f.cells[r * cc + c]) continue;
      const from = c;
      while (c + 1 <= f.c1 && f.cells[r * cc + c + 1]) c++;
      const key = `${from}:${c}`;
      const above = open.get(key);
      if (above) {
        above.r1 = r;
        next.set(key, above);
      } else {
        const rect = { c0: from, r0: r, c1: c, r1: r };
        out.push(rect);
        next.set(key, rect);
      }
    }
    open = next;
  }
  return out;
}

/** A lake's level: its top, as a box's. */
export const lakeLevel = (e: LakeEntity): number => e.position[1] + e.size[1];

/** A lake's flood on `t` (null: no terrain, off it, or dry). */
export const lakeOf = (e: LakeEntity, t: TerrainData | null | undefined): LakeFlood | null => (e.lake && t ? lakeFlood(t, e.position[0], e.position[2], lakeLevel(e)) : null);

/**
 * The box a lake fills, as a plain water entity: its flooded cells' bounds, from under its lowest ground up to its
 * level. What draws and measures a box can take a lake as this (with the flood as the mask of what is water in it).
 */
export function lakeAsBox(e: LakeEntity, t: TerrainData, f: LakeFlood): LakeEntity {
  const x0 = t.origin[0] + f.c0 * t.spacing, x1 = t.origin[0] + (f.c1 + 1) * t.spacing;
  const z0 = t.origin[1] + f.r0 * t.spacing, z1 = t.origin[1] + (f.r1 + 1) * t.spacing;
  const floor = f.lowest - LAKE_UNDER;
  const { lake: _lake, ...rest } = e;
  return { ...rest, position: [(x0 + x1) / 2, floor, (z0 + z1) / 2], size: [x1 - x0, f.level - floor, z1 - z0] };
}

/** How far under its lowest ground a lake's water goes (m): feet on the bed are in it. */
export const LAKE_UNDER = 0.5;

/** Whether (x, z) is over a flooded cell. */
export function inLake(t: TerrainData, f: LakeFlood, x: number, z: number): boolean {
  const c = Math.floor((x - t.origin[0]) / t.spacing), r = Math.floor((z - t.origin[1]) / t.spacing);
  return c >= f.c0 && c <= f.c1 && r >= f.r0 && r <= f.r1 && f.cells[r * (t.cols - 1) + c] === 1;
}

/** How deep the palette's Lake card makes its water at the point it is put (m): the level is the ground there plus this. */
export const LAKE_CARD_DEPTH = 1.5;

/**
 * A new lake at (x, z) filled to `level`, as MapMaker's Lake card and the `lake` action make it: a water entity with
 * the Lake tick, its floor a little under its lowest ground (its width and length are not used). Null: dry there (the
 * ground is at or above the level) or off the terrain.
 */
export function newLake(t: TerrainData, x: number, z: number, level: number, liquid: LakeEntity['liquid'], id: string): { entity: LakeEntity; flood: LakeFlood } | null {
  const flood = lakeFlood(t, x, z, level);
  if (!flood) return null;
  const floor = Math.floor((flood.lowest - LAKE_UNDER) * 100) / 100;
  return { entity: { id, kind: 'water', position: [x, floor, z], size: [8, Math.round((level - floor) * 100) / 100, 8], liquid, lake: true }, flood };
}
