/**
 * Where an edit changed the map (MapMaker phase 1 step 2: the editor redraws only the changed piece). The document is
 * never changed in place, and set pieces keep their parts between edits (map/setPieces.ts), so what an edit leaves
 * alone is the very same tile and entity objects: the tiles and entities that are not are what it changed. The region
 * is where their boxes were and are, before and after, widened by a margin (a tile's sides take their look from the
 * cells beside it). Null: too much changed, or something the whole map hangs on (the grid, the theme), so redo it all.
 */

import { worldBoxBounds, type WorldBox } from '../map/geometry.ts';
import type { MapDocument } from '../map/schema.ts';
import type { TerrainData } from '../map/terrain.ts';

/** A rectangle on the ground: min x, min z, max x, max z (m). */
export type EditRect = readonly [number, number, number, number];

/** Past this share of the tiles or entities changed, the whole map is taken as changed (as cheap to redo all). */
const MOST = 0.25;

/**
 * The ground rectangles an edit from `prev` to `next` touched (one per changed tile or entity), with the boxes each
 * was drawn as (`prevBoxes`, `nextBoxes`: the maps' boxes, any list whose `sourceId` names the piece). `margin` widens
 * each (default a cell). Empty: nothing a box is made of changed. Null: redo everything.
 */
export function editRegion(prev: MapDocument | null, next: MapDocument, prevBoxes: readonly WorldBox[], nextBoxes: readonly WorldBox[], margin = next.classicStructure.cellSize): EditRect[] | null {
  if (!prev) return null;
  const a = prev.classicStructure;
  const b = next.classicStructure;
  if (a.cellSize !== b.cellSize || a.levelHeight !== b.levelHeight || a.theme !== b.theme) return null;
  const ids = new Set<string>();
  const diff = <T extends { id: string }>(was: readonly T[], now: readonly T[]): boolean => {
    if (was === now) return true;
    const old = new Set(was);
    const kept = new Set<T>();
    for (const x of now) {
      if (old.has(x)) kept.add(x);
      else ids.add(x.id);
    }
    for (const x of was) if (!kept.has(x)) ids.add(x.id);
    return ids.size <= Math.max(16, MOST * Math.max(was.length, now.length));
  };
  if (!diff(a.tiles, b.tiles) || !diff(prev.entities, next.entities)) return null;
  if (!ids.size) return [];
  const rects = new Map<string, [number, number, number, number]>();
  const add = (id: string, x0: number, z0: number, x1: number, z1: number) => {
    const r = rects.get(id);
    if (!r) rects.set(id, [x0, z0, x1, z1]);
    else {
      r[0] = Math.min(r[0], x0);
      r[1] = Math.min(r[1], z0);
      r[2] = Math.max(r[2], x1);
      r[3] = Math.max(r[3], z1);
    }
  };
  for (const list of [prevBoxes, nextBoxes]) {
    for (const box of list) {
      if (!ids.has(box.sourceId)) continue;
      const { min, max } = worldBoxBounds(box);
      add(box.sourceId, min[0]!, min[2]!, max[0]!, max[2]!);
    }
  }
  // Pieces that draw no box (a light, a spawn): where they were and are.
  const at = (e: { id: string; position: readonly number[] }) => ids.has(e.id) && add(e.id, e.position[0]!, e.position[2]!, e.position[0]!, e.position[2]!);
  for (const e of prev.entities) at(e);
  for (const e of next.entities) at(e);
  const cell = b.cellSize;
  for (const t of [...a.tiles, ...b.tiles]) if (ids.has(t.id) && !rects.has(t.id)) add(t.id, t.x * cell - cell / 2, t.y * cell - cell / 2, t.x * cell + cell / 2, t.y * cell + cell / 2);
  return [...rects.values()].map((r) => [r[0] - margin, r[1] - margin, r[2] + margin, r[3] + margin] as const);
}

/** Whether the point (x, z) is in any of the rectangles (null: everything is). */
export function inEditRegion(region: readonly EditRect[] | null, x: number, z: number): boolean {
  if (!region) return true;
  for (const r of region) if (x >= r[0] && x <= r[2] && z >= r[1] && z <= r[3]) return true;
  return false;
}

/** The squares (m) `regionTest` sorts a region's rectangles into. */
const TEST_SQUARE = 16;

/**
 * inEditRegion for many points of one region: the same answer, asked only of the rectangles in the point's own square. A
 * structure's Save changes some two thousand rectangles (a part, a run of ground each), and a big map asks for each of
 * its thousands of props and entities.
 */
export function regionTest(region: readonly EditRect[] | null): (x: number, z: number) => boolean {
  if (!region) return () => true;
  if (region.length < 8) return (x, z) => inEditRegion(region, x, z);
  const squares = new Map<number, EditRect[]>();
  const wide: EditRect[] = [];
  const at = (v: number) => Math.floor(v / TEST_SQUARE);
  const id = (c: number, r: number) => (c + 32768) * 65536 + (r + 32768);
  for (const rect of region) {
    const [c0, r0, c1, r1] = [at(rect[0]), at(rect[1]), at(rect[2]), at(rect[3])];
    if ((c1 - c0 + 1) * (r1 - r0 + 1) > 1024) {
      wide.push(rect);
      continue;
    }
    for (let c = c0; c <= c1; c++)
      for (let r = r0; r <= r1; r++) {
        const l = squares.get(id(c, r));
        if (l) l.push(rect);
        else squares.set(id(c, r), [rect]);
      }
  }
  return (x, z) => {
    const l = squares.get(id(at(x), at(z)));
    return (!!l && inEditRegion(l, x, z)) || (wide.length > 0 && inEditRegion(wide, x, z));
  };
}

/**
 * Where the heights of ground `b` differ from `a`'s: each run of changed vertices along a row, a cell and `reach` (m)
 * wider all round (what stands on the ground reads it round itself: a prop under its footprint). Null when they can't
 * be compared (no ground before, another grid).
 */
export function groundRegion(a: TerrainData | null, b: TerrainData | null, reach = 0): EditRect[] | null {
  if (!a || !b || a.cols !== b.cols || a.rows !== b.rows || a.spacing !== b.spacing || a.baseY !== b.baseY || a.origin[0] !== b.origin[0] || a.origin[1] !== b.origin[1]) return null;
  const out: EditRect[] = [];
  if (a.heights === b.heights) return out;
  const { heights: was, cols } = a;
  const now = b.heights;
  const s = b.spacing;
  for (let r = 0; r < b.rows; r++) {
    let from = -1;
    for (let c = 0; c <= cols; c++) {
      const i = r * cols + c;
      const changed = c < cols && was[i] !== now[i];
      if (changed && from < 0) from = c;
      if (!changed && from >= 0) {
        const z = b.origin[1] + r * s;
        out.push([b.origin[0] + (from - 1) * s - reach, z - s - reach, b.origin[0] + c * s + reach, z + s + reach]);
        from = -1;
      }
    }
  }
  return out;
}

/** The ground rectangles of the cuts in one list and not the other (by their corners), widened by `reach` (m). */
export function cutsRegion(a: readonly { min: readonly number[]; max: readonly number[] }[], b: readonly { min: readonly number[]; max: readonly number[] }[], reach = 0): EditRect[] {
  const key = (c: { min: readonly number[]; max: readonly number[] }) => `${c.min.join(',')},${c.max.join(',')}`;
  const inA = new Set(a.map(key));
  const inB = new Set(b.map(key));
  const out: EditRect[] = [];
  for (const [list, other] of [
    [a, inB],
    [b, inA],
  ] as const)
    for (const c of list) if (!other.has(key(c))) out.push([c.min[0]! - reach, c.min[2]! - reach, c.max[0]! + reach, c.max[2]! + reach]);
  return out;
}

/**
 * Whether a path's line (each stretch between two of its points, `margin` metres beyond half its width: its shoulders
 * and its curve swinging out) meets a rectangle of `region`. MapMaker keeps a path's and road's meshes when the ground
 * changed only away from every path (EditorView.setMap: a structure's Save reshapes the ground round its copies, not
 * under the roads).
 */
export function pathsMeet(region: readonly EditRect[], paths: readonly { points: readonly (readonly number[])[]; width: number; closed?: boolean }[], margin: number): boolean {
  if (!region.length) return false;
  for (const p of paths) {
    const m = p.width / 2 + margin;
    const n = p.points.length;
    for (let i = 0; i < (p.closed ? n : n - 1); i++) {
      const a = p.points[i]!;
      const b = p.points[(i + 1) % n]!;
      const x0 = Math.min(a[0]!, b[0]!) - m;
      const x1 = Math.max(a[0]!, b[0]!) + m;
      const z0 = Math.min(a[2]!, b[2]!) - m;
      const z1 = Math.max(a[2]!, b[2]!) + m;
      for (const r of region) if (r[0] <= x1 && r[2] >= x0 && r[1] <= z1 && r[3] >= z0) return true;
    }
  }
  return false;
}
