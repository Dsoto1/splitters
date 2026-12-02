import type { NavWorld } from './index.ts';

/**
 * MapMaker's Walkable overlay (View menu; MapMaker phase 0): the navmesh the map's checks already build (the one the
 * Test plays), as triangles to draw over the map, each marked whether it is in the main area (routes there from the
 * spawns and back: NavWorld.inMain) or cut off from it (a roof nobody gets onto, a pit nobody gets out of, ground
 * behind a fence), which the overlay draws in a second colour.
 */
export interface WalkableAreas {
  /** Triangles, three corners each (x, y, z). */
  positions: Float32Array;
  /** Per triangle: 1 in the main area, 0 cut off from it. */
  main: Uint8Array;
  /** Navmesh polygons in and out of the main area. */
  polys: { main: number; cut: number };
}

export function walkableAreas(nav: NavWorld): WalkableAreas {
  const g = nav.graph();
  const pos: number[] = [];
  const main: number[] = [];
  let inMain = 0;
  let cut = 0;
  for (let i = 0; i < g.count; i++) {
    if (g.type[i] !== 0) continue;
    const a = g.vstart[i]!;
    const b = g.vstart[i + 1]!;
    if (b - a < 3) continue;
    let cx = 0;
    let cy = 0;
    let cz = 0;
    for (let k = a; k < b; k++) {
      cx += g.vxyz[k * 3]!;
      cy += g.vxyz[k * 3 + 1]!;
      cz += g.vxyz[k * 3 + 2]!;
    }
    const n = b - a;
    const m = nav.inMain({ x: cx / n, y: cy / n, z: cz / n }) ? 1 : 0;
    if (m) inMain++;
    else cut++;
    for (let k = a + 1; k + 1 < b; k++) {
      for (const v of [a, k, k + 1]) pos.push(g.vxyz[v * 3]!, g.vxyz[v * 3 + 1]!, g.vxyz[v * 3 + 2]!);
      main.push(m);
    }
  }
  return { positions: Float32Array.from(pos), main: Uint8Array.from(main), polys: { main: inMain, cut } };
}
