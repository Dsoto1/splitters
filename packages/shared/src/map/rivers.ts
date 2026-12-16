import { pathLays, pathRiver, pathTargets, riverCurrent, riverDepth, steepDrops } from './paths.ts';
import type { Liquid, MapPath } from './schema.ts';
import { terrainHeightAt, type TerrainData } from './terrain.ts';
import { pathGeometry } from './track.ts';

/**
 * Rivers along a path (docs/MAPMAKER_TERRAIN.md, T5; map format v72). A path with the `river` use carves its bed
 * into the terrain at load (paths.ts layPathsIntoTerrain: level or downhill from its first point to its last, its
 * banks the ground as it was) and carries water `riverDepth` deep: shallow to wade unless made deeper. Where its line
 * drops off a cliff it is a waterfall (`falls`); with a `current` (v79) its water pushes whoever is in it downstream,
 * twice as hard down a fall.
 * The water is worked out here from the path and the ground, by the sim, the bots' navigation, the client and
 * MapMaker alike; it is never stored.
 */
export interface RiverLine {
  path: MapPath;
  liquid: Liquid;
  /** Half the water's width (m). */
  half: number;
  /** Along the path's samples: the water's surface and the bed under it (world Y). The surface never rises downstream. */
  surface: number[];
  bed: number[];
  /** Its current (m/s downstream; 0: none). */
  current: number;
  /** Its waterfalls: sample indices of each one's top and foot, and its drop (m). */
  falls: RiverFall[];
}

export interface RiverFall {
  from: number;
  to: number;
  drop: number;
}

/**
 * A river's water along its path on ground `t`: the ground as made while the path still lays (MapMaker's document:
 * the surface is the height the bed is carved from), or the ground as played once it has (the carved bed's own
 * height plus the depth). Null for a path that is not a river or has under two points.
 */
export function riverLine(t: TerrainData, p: MapPath): RiverLine | null {
  if (!pathRiver(p) || p.points.length < 2) return null;
  const depth = riverDepth(p);
  let surface: number[];
  if (pathLays(p)) surface = pathTargets(t, p);
  else {
    surface = pathGeometry(p).samples.map((q) => (terrainHeightAt(t, q.x, q.z) ?? q.y) + depth);
    for (let i = 1; i < surface.length; i++) surface[i] = Math.min(surface[i]!, surface[i - 1]!);
  }
  surface = surface.map((y) => Math.round(y * 100) / 100);
  const falls = steepDrops(surface, pathGeometry(p).samples.map((q) => q.s));
  return { path: p, liquid: p.river?.liquid ?? 'water', half: p.width / 2, surface, bed: surface.map((y) => Math.round((y - depth) * 100) / 100), current: riverCurrent(p), falls };
}

/** The map's rivers on ground `t`. */
export const riverLines = (t: TerrainData | null | undefined, paths: readonly MapPath[] | null | undefined): RiverLine[] => (t && paths ? paths.flatMap((p) => riverLine(t, p) ?? []) : []);

/** A river's water as the sim sees it: a box over a run of terrain cells, flat on top. */
export interface RiverBox {
  min: [number, number, number];
  max: [number, number, number];
  liquid: Liquid;
  /** The river's push on whoever is in this water (m/s along x and z), when it has a current. */
  flow?: [number, number];
}

/** How much harder a river's current pushes down a waterfall. */
export const FALL_CURRENT = 2;

/** How far under its bed a river's water goes (m): feet on the bed are in it. */
const RIVER_UNDER = 0.5;

/**
 * A river's water as boxes: every terrain cell whose centre is over the water (within half its width of the line,
 * not past an open river's ends), up to the surface where the line passes nearest; cells side by side in a row at the
 * same height (and the same push) are one box. The surface steps down a few centimetres from box to box as the river
 * falls. A river with a current gives each box its push: downstream along the line there, to 0.1 m/s.
 */
export function riverBoxes(t: TerrainData, r: RiverLine): RiverBox[] {
  const g = pathGeometry(r.path);
  let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity;
  for (const s of g.samples) {
    x0 = Math.min(x0, s.x);
    x1 = Math.max(x1, s.x);
    z0 = Math.min(z0, s.z);
    z1 = Math.max(z1, s.z);
  }
  const c0 = Math.max(0, Math.floor((x0 - r.half - t.origin[0]) / t.spacing)), c1 = Math.min(t.cols - 2, Math.floor((x1 + r.half - t.origin[0]) / t.spacing));
  const r0 = Math.max(0, Math.floor((z0 - r.half - t.origin[1]) / t.spacing)), r1 = Math.min(t.rows - 2, Math.floor((z1 + r.half - t.origin[1]) / t.spacing));
  const out: RiverBox[] = [];
  for (let row = r0; row <= r1; row++) {
    let run: RiverBox | null = null;
    for (let c = c0; c <= c1; c++) {
      const x = t.origin[0] + (c + 0.5) * t.spacing, z = t.origin[1] + (row + 0.5) * t.spacing;
      const near = g.nearest(x, z, r.half + t.spacing);
      let top: number | null = null;
      let flow: [number, number] | undefined;
      if (near && Math.abs(near.lateral) <= r.half && near.dist <= r.half + 0.01) {
        const end = g.loop ? 0 : near.index === 0 ? -1 : near.index === g.samples.length - 1 ? 1 : 0;
        const past = end ? ((x - near.sample.x) * near.sample.dx + (z - near.sample.z) * near.sample.dz) * end : -1;
        if (past <= 0) top = r.surface[near.index]!;
        if (r.current > 0) {
          const v = r.current * (r.falls.some((f) => near.index >= f.from && near.index <= f.to) ? FALL_CURRENT : 1);
          flow = [Math.round(near.sample.dx * v * 10) / 10 || 0, Math.round(near.sample.dz * v * 10) / 10 || 0];
        }
      }
      if (top === null) {
        run = null;
        continue;
      }
      if (run && run.max[1] === top && run.flow?.[0] === flow?.[0] && run.flow?.[1] === flow?.[1]) run.max[0] = t.origin[0] + (c + 1) * t.spacing;
      else {
        run = { min: [t.origin[0] + c * t.spacing, r.bed[near!.index]! - RIVER_UNDER, t.origin[1] + row * t.spacing], max: [t.origin[0] + (c + 1) * t.spacing, top, t.origin[1] + (row + 1) * t.spacing], liquid: r.liquid, ...(flow ? { flow } : {}) };
        out.push(run);
      }
    }
  }
  return out;
}

/** The stretches where a river's ground rises along its way (m along the path, from and to, and by how much): the bed is dug through them. */
export function riverUphill(t: TerrainData, p: MapPath, over = 0.5): { from: number; to: number; rise: number }[] {
  if (!pathRiver(p) || p.points.length < 2) return [];
  const g = pathGeometry(p);
  const out: { from: number; to: number; rise: number }[] = [];
  let low = Infinity;
  let open: { from: number; to: number; rise: number } | null = null;
  for (const q of g.samples) {
    const y = terrainHeightAt(t, q.x, q.z) ?? q.y;
    low = Math.min(low, y);
    if (y - low > over) {
      if (!open) out.push((open = { from: q.s, to: q.s, rise: 0 }));
      open.to = q.s;
      open.rise = Math.max(open.rise, Math.round((y - low) * 10) / 10);
    } else open = null;
  }
  return out;
}
