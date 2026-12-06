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

/**
 * Where the heights of ground `b` differ from `a`'s: each run of changed vertices along a row, a cell and `reach` (m)
 * wider all round (what stands on the ground reads it round itself: a prop under its footprint). Null when they can't
 * be compared (no ground before, another grid).
 */
export function groundRegion(a: TerrainData | null, b: TerrainData | null, reach = 0): EditRect[] | null {
  if (!a || !b || a.cols !== b.cols || a.rows !== b.rows || a.spacing !== b.spacing || a.baseY !== b.baseY || a.origin[0] !== b.origin[0] || a.origin[1] !== b.origin[1]) return null;
  const out: EditRect[] = [];
  const s = b.spacing;
  for (let r = 0; r < b.rows; r++) {
    let from = -1;
    for (let c = 0; c <= b.cols; c++) {
      const i = r * b.cols + c;
      const changed = c < b.cols && a.heights[i] !== b.heights[i];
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
