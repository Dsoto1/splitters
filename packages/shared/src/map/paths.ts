import { pathGeometry, pathUses } from './track.ts';
import { MAX_GROUNDS, TERRAIN_SURFACES, groundIndex, terrainHeightAt, type TerrainData, type TerrainMaterial } from './terrain.ts';
import type { MapDocument, MapPath, PathStyle } from './schema.ts';
import { groundCutAt, type GroundCut } from './terrainCuts.ts';
import { drawnLine, pathJoins, pathsOverlap, type PathJoins } from './pathJoins.ts';
import { drawnPoints, type Line } from './pathLines.ts';

/**
 * Paths: roads, streets, trails and walkways, the race track and AI routes,
 * drawn in MapMaker. Each is a curve through its points (track.ts's
 * centre-line code, pathGeometry), `width` wide, open or closed. A drawn path
 * (a road or race road) that `lay`s levels the ground under it to the curve,
 * blends its edges back into the hills, paints the cells under it and clears
 * their plants. That is worked out when a map is loaded for play
 * (layPathsIntoTerrain, from loadMap), never stored, so MapMaker can move a
 * path and the ground follows. Paths are drawn only; nothing collides with
 * one, the ground under it is what you walk and drive on. Routes are never
 * drawn in the game and never shape the ground.
 */

/** Is the path a river (schema PATH_USES; map/rivers.ts)? */
export const pathRiver = (p: MapPath): boolean => pathUses(p, 'river');
/** A river's depth over its bed (m): 0.6 unless set, shallow enough to wade. */
export const RIVER_DEPTH = 0.6;
export const riverDepth = (p: MapPath): number => p.river?.depth ?? RIVER_DEPTH;
/** A river's current (m/s downstream): none unless set. */
export const riverCurrent = (p: MapPath): number => p.river?.current ?? 0;
/** A waterfall (map/rivers.ts): the river's line drops at least `FALL_DROP` m at `FALL_SLOPE` (rise over run: 35°) or steeper. */
export const FALL_SLOPE = 0.7;
export const FALL_DROP = 1.5;

/**
 * The drops along a line of heights `y` at distances `s`: each run of steps falling at `FALL_SLOPE` or steeper that
 * drops `FALL_DROP` or more in all, as the indices of its top and its foot.
 */
export function steepDrops(y: readonly number[], s: readonly number[]): { from: number; to: number; drop: number }[] {
  const out: { from: number; to: number; drop: number }[] = [];
  let from = -1;
  for (let i = 0; i < y.length; i++) {
    const steep = i + 1 < y.length && (y[i]! - y[i + 1]!) / Math.max(0.01, s[i + 1]! - s[i]!) >= FALL_SLOPE;
    if (steep && from < 0) from = i;
    if (!steep && from >= 0) {
      const drop = Math.round((y[from]! - y[i]!) * 100) / 100;
      if (drop >= FALL_DROP) out.push({ from, to: i, drop });
      from = -1;
    }
  }
  return out;
}
/** Does the path shape the ground at load: a laid road, or a river carving its bed? */
export const pathLays = (p: MapPath): boolean => p.lay && (pathDrawn(p) || pathRiver(p));

/**
 * The height a laid path holds along its samples: the ground along it, smoothed (an average over ~12 m), so it
 * follows the hills instead of cutting straight between its points. A river's is then made level or downhill from
 * its first point to its last (water does not run uphill: where the ground rises the bed is dug through it); that
 * is its water's surface, its bed `riverDepth` under it. Where a river's ground drops off a cliff (`steepDrops`) the
 * smoothing stops at the lip and at the foot, so the water falls there instead of running down a long ramp (v79).
 */
export function pathTargets(t: TerrainData, p: MapPath): number[] {
  const g = pathGeometry(p);
  const ground = g.samples.map((q) => terrainHeightAt(t, q.x, q.z) ?? q.y);
  // A river's reaches: the stretch above each cliff, its face (every sample its own), the stretch below.
  const reach = new Int32Array(ground.length);
  if (pathRiver(p)) {
    const drops = steepDrops(ground, g.samples.map((q) => q.s));
    let n = 0, d = 0;
    for (let i = 0; i < ground.length; i++) {
      while (d < drops.length && i > drops[d]!.to) d++;
      const on = d < drops.length && i > drops[d]!.from && i <= drops[d]!.to;
      if (on) n++;
      reach[i] = on && i < drops[d]!.to ? -1 - i : n;
    }
  }
  const target = ground.map((_, i) => {
    let sum = 0;
    let n = 0;
    for (let k = -6; k <= 6; k++) {
      const j = g.loop ? (i + k + ground.length) % ground.length : i + k;
      const v = ground[j];
      if (v === undefined || reach[j] !== reach[i]) continue;
      sum += v;
      n++;
    }
    return sum / n;
  });
  if (pathRiver(p)) for (let i = 1; i < target.length; i++) target[i] = Math.min(target[i]!, target[i - 1]!);
  return target;
}

/** Is the path drawn in the game (a road, or a race track drawn as a road)? */
export const pathDrawn = (p: MapPath): boolean => pathUses(p, 'road');

/**
 * Per style: the surface drawn (materials.ts), the ground painted under it, and edge lines. `size`: how large its pattern
 * is drawn beside the material's own size (1). Underfoot bricks and setts are half as large as on walls, floors and
 * blocks, about as small as real ones: with the walk's 3 m as the ruler a brick was 53 to 68 cm long, a sett 34 by 27.
 */
export const PATH_LOOKS: Record<PathStyle, { label: string; surface: string; tint: string | null; ground: TerrainMaterial; lines: boolean; size?: number }> = {
  asphalt: { label: 'Asphalt road', surface: 'core.pbr_asphalt', tint: null, ground: 'gravel', lines: true },
  concrete: { label: 'Concrete', surface: 'core.pbr_concrete', tint: null, ground: 'gravel', lines: false },
  cobble: { label: 'Cobbles', surface: 'core.pbr_mossy_cobble', tint: null, ground: 'gravel', lines: false, size: 0.5 },
  flagstone: { label: 'Flagstones', surface: 'core.pbr_flagstone', tint: null, ground: 'stone', lines: false },
  gravel: { label: 'Gravel', surface: 'core.pbr_gravel', tint: null, ground: 'gravel', lines: false },
  dirt: { label: 'Dirt trail', surface: 'core.pbr_dusty_road', tint: null, ground: 'dirt', lines: false },
  sand: { label: 'Sand', surface: 'core.pbr_sand', tint: null, ground: 'sand', lines: false },
  planks: { label: 'Boardwalk', surface: 'core.pbr_weathered_planks', tint: null, ground: 'dirt', lines: false },
  // A red brick walk (St. Jasper's step 4; map format v43): Red Brick laid flat, stone ground under it.
  brick: { label: 'Brick walk', surface: 'core.pbr_brick_red', tint: null, ground: 'stone', lines: false, size: 0.5 },
};

/** How far past a drawn path's edge (m) the ground's own plants keep off it (owner, 2026-12-14). */
export const PATH_PLANT_MARGIN = 0.5;

/**
 * Where the ground's own plants may not grow (owner, 2026-12-14: "bushes, trees, grass and any other foliage should
 * not appear where paths, roads, rivers … are drawn"): on every drawn path (a road, trail, walk or race road, laid or
 * not), its width plus `margin` either side, ends included, round the bend where two are drawn as one, and on the
 * rounded corners where one opens into another (pathJoins.ts). Null when the map draws none. Plants placed by hand (props)
 * are the author's and stay where they are. Fast for every plant of a big map: each segment of each path's centre line
 * is filed in the 4 m squares it reaches, and a point looks only at its own square's.
 */
export function onDrawnPath(paths: readonly MapPath[] | undefined, margin = PATH_PLANT_MARGIN): ((x: number, z: number) => boolean) | null {
  const SQ = 4;
  const segs: { ax: number; az: number; bx: number; bz: number; r2: number }[] = [];
  const squares = new Map<number, number[]>();
  const key = (i: number, j: number) => i * 65536 + j;
  const file = (a: { x: number; z: number }, b: { x: number; z: number }, r: number) => {
    const id = segs.push({ ax: a.x, az: a.z, bx: b.x, bz: b.z, r2: r * r }) - 1;
    for (let i = Math.floor((Math.min(a.x, b.x) - r) / SQ); i <= Math.floor((Math.max(a.x, b.x) + r) / SQ); i++)
      for (let j = Math.floor((Math.min(a.z, b.z) - r) / SQ); j <= Math.floor((Math.max(a.z, b.z) + r) / SQ); j++) {
        const kk = key(i, j);
        const list = squares.get(kk);
        if (list) list.push(id);
        else squares.set(kk, [id]);
      }
  };
  const joins = pathJoins(paths);
  for (const p of paths ?? []) {
    if (!pathDrawn(p) || p.points.length < 2) continue;
    drawnLine(p, joins).forEach((b, k, pts) => {
      const a = pts[k - 1];
      if (a) file(a, b, Math.max(a.half ?? p.width / 2, b.half ?? p.width / 2) + margin);
    });
    // (A corner's paving, from its edge as far in as the two paths' own edges may be.)
    for (const m of (joins.mouths.get(p.id) ?? []).flat())
      for (const c of m.corners) for (let u = 1; u < 8; u++) file(c.at(u / 8, 0), c.at(u / 8, Math.min(p.width, m.on.width) / 4), margin);
  }
  if (!segs.length) return null;
  return (x, z) => {
    const list = squares.get(key(Math.floor(x / SQ), Math.floor(z / SQ)));
    if (!list) return false;
    for (const id of list) {
      const s = segs[id]!;
      const dx = s.bx - s.ax;
      const dz = s.bz - s.az;
      const len2 = dx * dx + dz * dz;
      const t = len2 > 0 ? Math.max(0, Math.min(1, ((x - s.ax) * dx + (z - s.az) * dz) / len2)) : 0;
      const ex = s.ax + dx * t - x;
      const ez = s.az + dz * t - z;
      if (ex * ex + ez * ez <= s.r2) return true;
    }
    return false;
  };
}

const smooth = (v: number): number => {
  const t = Math.max(0, Math.min(1, v));
  return t * t * (3 - 2 * t);
};

/**
 * What a laid path does to a ground's grid, whatever the ground's heights: worked out once a path and grid (each vertex
 * and cell round the path looks for the nearest point of its line, most of what laying costs), so laying it again on a
 * ground an edit changed is a walk through these lists.
 */
interface LayPlan {
  /** The grid it is for: its origin, spacing, columns and rows. */
  grid: readonly number[];
  /** The vertices it lays, the point of its line each takes its height from, and how much (1: the path's own height; less over its shoulders). */
  at: Int32Array;
  from: Int32Array;
  share: Float64Array;
  /** The cells painted the path's ground, and the cells that lose their plants. */
  paint: Int32Array;
  bare: Int32Array;
}
const layPlans = new WeakMap<MapPath, LayPlan>();
const gridOf = (t: TerrainData): readonly number[] => [t.origin[0], t.origin[1], t.spacing, t.cols, t.rows];
const sameGrid = (a: readonly number[], b: readonly number[]): boolean => a.every((v, i) => v === b[i]);

function layPlan(t: TerrainData, p: MapPath): LayPlan {
  const grid = gridOf(t);
  const had = layPlans.get(p);
  if (had && sameGrid(had.grid, grid)) return had;
  const g = pathGeometry(p);
  const half = p.width / 2;
  const shoulder = Math.min(4, Math.max(1, p.width * 0.6));
  // Only the terrain round the path: its bounding box plus the shoulders.
  let x0 = Infinity;
  let x1 = -Infinity;
  let z0 = Infinity;
  let z1 = -Infinity;
  for (const s of g.samples) {
    x0 = Math.min(x0, s.x);
    x1 = Math.max(x1, s.x);
    z0 = Math.min(z0, s.z);
    z1 = Math.max(z1, s.z);
  }
  const reach = half + shoulder + 1;
  const c0 = Math.max(0, Math.floor((x0 - reach - t.origin[0]) / t.spacing));
  const c1 = Math.min(t.cols - 1, Math.ceil((x1 + reach - t.origin[0]) / t.spacing));
  const r0 = Math.max(0, Math.floor((z0 - reach - t.origin[1]) / t.spacing));
  const r1 = Math.min(t.rows - 1, Math.ceil((z1 + reach - t.origin[1]) / t.spacing));
  // The points within `reach + 1` of a point of the line (the rest find none: off the line, nearest scans every
  // point of it, and a ring road's box is the whole map).
  const within = (rad: number, cell: number) => {
    const cols = c1 - c0 + 1;
    const mask = new Uint8Array(Math.max(0, cols * (r1 - r0 + 1)));
    const o = cell ? 0.5 : 0;
    for (const q of g.samples) {
      const a0 = Math.max(c0, Math.floor((q.x - rad - t.origin[0]) / t.spacing - o));
      const a1 = Math.min(c1, Math.ceil((q.x + rad - t.origin[0]) / t.spacing - o));
      const b0 = Math.max(r0, Math.floor((q.z - rad - t.origin[1]) / t.spacing - o));
      const b1 = Math.min(r1, Math.ceil((q.z + rad - t.origin[1]) / t.spacing - o));
      for (let r = b0; r <= b1; r++) mask.fill(1, (r - r0) * cols + a0 - c0, (r - r0) * cols + a1 - c0 + 1);
    }
    return (c: number, r: number) => mask[(r - r0) * cols + c - c0] === 1;
  };
  const at: number[] = [];
  const from: number[] = [];
  const share: number[] = [];
  const lays = within(reach + 1, 0);
  for (let r = r0; r <= r1; r++) {
    for (let c = c0; c <= c1; c++) {
      if (!lays(c, r)) continue;
      const x = t.origin[0] + c * t.spacing;
      const z = t.origin[1] + r * t.spacing;
      const near = g.nearest(x, z, reach + 1);
      if (!near) continue;
      const d = Math.abs(near.lateral);
      if (d > half + shoulder || near.dist > reach) continue;
      at.push(r * t.cols + c);
      from.push(near.index);
      share.push(d <= half + 0.5 ? 1 : 1 - smooth((d - half - 0.5) / shoulder));
    }
  }
  const paint: number[] = [];
  const bare: number[] = [];
  const paints = within(half + 2, 1);
  for (let r = r0; r < Math.min(r1, t.rows - 1); r++) {
    for (let c = c0; c < Math.min(c1, t.cols - 1); c++) {
      if (!paints(c, r)) continue;
      const x = t.origin[0] + (c + 0.5) * t.spacing;
      const z = t.origin[1] + (r + 0.5) * t.spacing;
      const near = g.nearest(x, z, half + 2);
      if (!near) continue;
      const d = Math.abs(near.lateral);
      const i = r * (t.cols - 1) + c;
      // How far past an open path's end the cell's centre is (negative: short of it; 0 for a cell nearer a sample
      // between the ends). Past the end the lateral distance alone says nothing: a cell beyond the last point,
      // in line with the path, was painted, a square of path ground beside the path's end (shown hard-edged on
      // Low graphics, where the paint doesn't blend).
      const end = g.loop ? 0 : near.index === 0 ? -1 : near.index === g.samples.length - 1 ? 1 : 0;
      const past = end ? ((x - near.sample.x) * near.sample.dx + (z - near.sample.z) * near.sample.dz) * end : -Infinity;
      // Paint only cells wholly under the path (the ground is one material per cell, so painting the edge
      // cells drew a staircase of squares along the road); plants go a little wider.
      if (d <= half - t.spacing * 0.71 && past <= -t.spacing * 0.71) paint.push(i);
      if (d <= half + t.spacing * 0.35 && past <= t.spacing * 0.35) bare.push(i);
    }
  }
  const plan: LayPlan = { grid, at: Int32Array.from(at), from: Int32Array.from(from), share: Float64Array.from(share), paint: Int32Array.from(paint), bare: Int32Array.from(bare) };
  layPlans.set(p, plan);
  return plan;
}

/**
 * Where a path's ribbon leaves its own line at an end (pathLines.ts, endsTogether): the points of the one that aren't
 * points of the other as well, and how far (m) from them it may reach.
 */
function offLine(line: Line): OffLine {
  let off = offLines.get(line);
  if (!off) {
    const pts = drawnPoints(line);
    const key = (q: { s: number; x: number; z: number; half?: number }) => `${q.s} ${q.x} ${q.z} ${q.half ?? line.half}`;
    const mine = pathGeometry(line.path).samples;
    const [a, b] = [new Set(mine.map(key)), new Set(pts.map(key))];
    off = { points: [...pts.filter((q) => !a.has(key(q))), ...mine.filter((q) => !b.has(key(q)))], reach: Math.max(...pts.map((q) => q.half ?? line.half)) };
    offLines.set(line, off);
  }
  return off;
}
interface OffLine {
  points: readonly { x: number; z: number }[];
  reach: number;
}
const offLines = new WeakMap<Line, OffLine>();

/**
 * The painted and the bared cells (LayPlan) of a path whose ribbon leaves its own line at an end: about there (offLine)
 * those under the ribbon, elsewhere its own. Its own ground showed as a square beside the bend, and the plants grew
 * through the road where it runs on past its end.
 */
function cellsUnder(t: TerrainData, line: Line, own: LayPlan): Pick<LayPlan, 'paint' | 'bare'> {
  const { points, reach } = offLine(line);
  const wide = reach + t.spacing;
  const w = t.cols - 1;
  const cell = (v: number, o: number, n: number) => Math.max(0, Math.min(n - 2, Math.floor((v - o) / t.spacing)));
  const about = new Set<number>();
  for (const q of points)
    for (let c = cell(q.x - wide, t.origin[0], t.cols); c <= cell(q.x + wide, t.origin[0], t.cols); c++)
      for (let r = cell(q.z - wide, t.origin[1], t.rows); r <= cell(q.z + wide, t.origin[1], t.rows); r++) about.add(r * w + c);
  const [paint, bare] = [own.paint, own.bare].map((cells) => Array.from(cells).filter((i) => !about.has(i))) as [number[], number[]];
  // (Past its edge, and past its end; where it goes on into another path that one's cells begin.)
  const past = (s: number, way: 1 | -1) => (line.seams.some((m) => m.way === way) ? (s > 0 ? Infinity : -Infinity) : s);
  for (const i of about) {
    const near = line.near(t.origin[0] + ((i % w) + 0.5) * t.spacing, t.origin[1] + (Math.floor(i / w) + 0.5) * t.spacing);
    const out = Math.max(near.by - line.at(near.s, line.half).by, past(near.s - line.to, 1), past(line.from - near.s, -1));
    if (out <= -t.spacing * 0.71) paint.push(i);
    if (out <= t.spacing * 0.35) bare.push(i);
  }
  return { paint: Int32Array.from(paint), bare: Int32Array.from(bare) };
}

/**
 * The order roads are laid in. The last one at a place has its own height there, so that is the one that goes on where
 * another joins it: walks first, then roads, then streets (pathRoadTier), each kind in the map's order, but one that ends
 * on another of its kind, or opens into it as it crosses it, before that one (pathJoins.ts). A drive drawn after the street
 * it ends on pressed its own height, half a metre off, across that street.
 */
function layOrder(roads: readonly MapPath[], joins: PathJoins): MapPath[] {
  const before = new Map<string, MapPath[]>();
  for (const p of roads)
    for (const m of (joins.mouths.get(p.id) ?? []).flat())
      for (const on of [m.on, ...(m.also ? [m.also] : [])]) if (pathRoadTier(on) === pathRoadTier(p)) before.set(on.id, [...(before.get(on.id) ?? []), p]);
  const out: MapPath[] = [];
  const seen = new Set<MapPath>();
  const put = (p: MapPath): void => {
    if (seen.has(p)) return;
    seen.add(p);
    before.get(p.id)?.forEach(put);
    out.push(p);
  };
  for (const tier of [0, 1, 2]) for (const p of roads) if (pathRoadTier(p) === tier) put(p);
  return out;
}

/**
 * The terrain with every laid path in it: under a path the ground is the
 * path's height, flat across; over `shoulder` metres either side it blends
 * back; the cells wholly under it are painted the path's ground, and the
 * cells it crosses lose their plants. Returns the same terrain when no path lays.
 * Where they lie over one another the road that goes on has its height (layOrder). Rivers keep their turn in the map's
 * list: one digs its bed through the roads drawn before it, and those drawn after it run over it.
 * Where a path runs through a buried tunnel (`cuts`: its point is inside a bore, the ground well over it: Tileset 04
 * step 6, a road through a road tunnel) the ground is left alone there: the hill stays over the tunnel, and the road
 * is the tunnel's floor.
 */
export function layPathsIntoTerrain(t: TerrainData, paths: readonly MapPath[], cuts: readonly GroundCut[] = []): TerrainData {
  const laid = paths.filter((p) => pathLays(p) && p.points.length >= 2);
  if (!laid.length) return t;
  const heights = t.heights.slice();
  let materials = t.materials.slice();
  const foliage = t.foliage.length ? t.foliage.slice() : [];
  // The path's ground is painted (a ground in the terrain's own list: it doesn't follow the Ground theme). Its place in that
  // list goes by the map's order of paths, whatever the order they are laid in (a full list: as each is painted, below).
  let grounds = t.grounds;
  const groundOf = (p: MapPath) => TERRAIN_SURFACES[PATH_LOOKS[p.style].ground];
  for (const p of laid) if ((grounds?.length ?? 0) < MAX_GROUNDS) grounds = groundIndex({ ...t, materials, grounds }, groundOf(p))?.terrain.grounds ?? grounds;
  // What the rivers reach: the vertices and the painted cells.
  const rivers = laid.filter(pathRiver);
  const [wet, wetCells] = [new Uint8Array(rivers.length && heights.length), new Uint8Array(rivers.length && materials.length)];
  for (const r of rivers) {
    for (const i of layPlan(t, r).at) wet[i] = 1;
    for (const i of layPlan(t, r).paint) wetCells[i] = 1;
  }
  /** One path laid, where the rivers reach or (`by`) everywhere else. */
  const lay = (p: MapPath, by: 0 | 1): void => {
    const g = pathGeometry(p);
    const plan = layPlan(t, p);
    const line = pathJoins(paths).lines.get(p.id);
    const { paint, bare } = line ? cellsUnder(t, line, plan) : plan;
    // The path's height along it (pathTargets); a river's bed lies its depth under that.
    const river = pathRiver(p);
    const buried = g.samples.map((q) => (terrainHeightAt(t, q.x, q.z) ?? q.y) - q.y > 2 && groundCutAt(cuts, q.x, q.y + 0.5, q.z));
    const target = pathTargets(t, p).map((y) => (river ? y - riverDepth(p) : y));
    const { at, from, share } = plan;
    for (let n = 0; n < at.length; n++) {
      const q = from[n]!;
      const i = at[n]!;
      if (buried[q] || (wet[i] ?? 0) !== by) continue;
      const want = Math.round((target[q]! - t.baseY) * 100);
      // (A river only ever digs: its banks are the ground as it was.)
      const to = Math.round(heights[i]! + (want - heights[i]!) * share[n]!);
      heights[i] = river ? Math.min(heights[i]!, to) : to;
    }
    const slot = groundIndex({ ...t, materials, grounds }, groundOf(p));
    if (slot) {
      materials = slot.terrain.materials;
      grounds = slot.terrain.grounds;
      if (slot.value >= 0) for (const i of paint) if ((wetCells[i] ?? 0) === by) materials[i] = slot.value;
    }
    if (foliage.length) for (const i of bare) foliage[i] = 0;
  };
  const inOrder = (roads: MapPath[]) => (roads.length < 2 ? roads : layOrder(roads, pathJoins(paths)));
  if (rivers.length) {
    let roads: MapPath[] = [];
    for (const p of [...laid, null]) {
      if (p && !pathRiver(p)) roads.push(p);
      else {
        for (const q of [...inOrder(roads), ...(p ? [p] : [])]) lay(q, 1);
        roads = [];
      }
    }
  }
  for (const p of inOrder(laid.filter((q) => !pathRiver(q)))) lay(p, 0);
  return { ...t, heights, materials, grounds, foliage };
}

/**
 * The map as played: its terrain with the paths laid in, and each path
 * marked as laid (`lay: false`), so laying again (a host's map loaded by its
 * players) changes nothing. `cuts`: the map's buried tunnels' (groundBore.ts mapGroundBores), where a road runs
 * through a bore and leaves the hill alone. loadMap does this; MapMaker shows it without storing it.
 */
export function withPathsLaid(map: MapDocument, cuts: readonly GroundCut[] = []): MapDocument {
  if (!map.terrain || !map.paths?.some(pathLays)) return map;
  return { ...map, terrain: layPathsIntoTerrain(map.terrain, map.paths, cuts), paths: map.paths.map((p) => (pathLays(p) ? { ...p, lay: false } : p)) };
}

/**
 * The paths laid into ground `next` (layPathsIntoTerrain with `cuts`), from the last laying (`prevFrom` laid to
 * `prevLaid`, the same paths and the same cuts under them: cutsUnderPaths), when `next` differs from `prevFrom` only away
 * from every laid path: their heights, paint and plants copied over the old laying. Null when a change is near a path
 * (or the grid, its grounds or its other fields changed): lay them again. MapMaker uses it after an edit that moved the
 * ground elsewhere (a structure's Fit pad), where laying every road again took a tenth of the redraw.
 */
export function relaidPaths(prevFrom: TerrainData, prevLaid: TerrainData, next: TerrainData, paths: readonly MapPath[]): TerrainData | null {
  if (next === prevFrom) return prevLaid;
  // (No path lays: the ground as it is.)
  if (prevLaid === prevFrom) return paths.some((p) => pathLays(p) && p.points.length >= 2) ? null : next;
  for (const k of Object.keys(next) as (keyof TerrainData)[]) {
    if (k === 'heights' || k === 'materials' || k === 'foliage') continue;
    const a = next[k];
    const b = prevFrom[k];
    if (a !== b && JSON.stringify(a) !== JSON.stringify(b)) return null;
  }
  if (Object.keys(prevFrom).length !== Object.keys(next).length) return null;
  if (next.heights.length !== prevFrom.heights.length || next.materials.length !== prevFrom.materials.length || next.foliage.length !== prevFrom.foliage.length) return null;
  const sp = next.spacing;
  // Each laid path's reach round its line (layPathsIntoTerrain): the heights it lays (to its width and shoulders, a
  // metre on) and the ground it reads (the corners of the cell under each point of its line). A point outside its line's
  // box is clear at once; inside it, clear when no point of the line is that near.
  const near: { box: number[]; by: (x: number, z: number) => boolean }[] = [];
  const around = (pts: readonly { x: number; z: number }[], r: number): number[] => {
    let [x0, z0, x1, z1] = [Infinity, Infinity, -Infinity, -Infinity];
    for (const q of pts) {
      x0 = Math.min(x0, q.x);
      z0 = Math.min(z0, q.z);
      x1 = Math.max(x1, q.x);
      z1 = Math.max(z1, q.z);
    }
    return [x0 - r, z0 - r, x1 + r, z1 + r];
  };
  const joins = pathJoins(paths);
  for (const p of paths) {
    if (!pathLays(p) || p.points.length < 2) continue;
    const m = Math.max(p.width / 2 + Math.min(4, Math.max(1, p.width * 0.6)) + 1, sp * Math.SQRT2) + 0.01;
    const g = pathGeometry(p);
    near.push({ box: around(g.samples, m), by: (x, z) => !!g.nearest(x, z, m) });
    // (Where it goes round a bend into another path, or runs on past its end, it paints there: cellsUnder.)
    const line = joins.lines.get(p.id);
    if (!line) continue;
    const { points, reach } = offLine(line);
    near.push({ box: around(points, reach + 2 * sp), by: (x, z) => line.near(x, z).by < reach + sp });
  }
  const clear = (x: number, z: number) => !near.some((n) => x >= n.box[0]! && x <= n.box[2]! && z >= n.box[1]! && z <= n.box[3]! && n.by(x, z));
  let heights: number[] | null = null;
  for (let i = 0; i < next.heights.length; i++) {
    if (next.heights[i] === prevFrom.heights[i]) continue;
    if (!clear(next.origin[0] + (i % next.cols) * sp, next.origin[1] + Math.floor(i / next.cols) * sp)) return null;
    (heights ??= prevLaid.heights.slice())[i] = next.heights[i]!;
  }
  const w = next.cols - 1;
  const cells = (a: number[], b: number[], laid: number[]): number[] | null | undefined => {
    let out: number[] | undefined;
    for (let i = 0; i < a.length; i++) {
      if (a[i] === b[i]) continue;
      if (!clear(next.origin[0] + ((i % w) + 0.5) * sp, next.origin[1] + (Math.floor(i / w) + 0.5) * sp)) return null;
      (out ??= laid.slice())[i] = a[i]!;
    }
    return out;
  };
  const materials = cells(next.materials, prevFrom.materials, prevLaid.materials);
  if (materials === null) return null;
  const foliage = cells(next.foliage, prevFrom.foliage, prevLaid.foliage);
  if (foliage === null) return null;
  return { ...next, grounds: prevLaid.grounds, heights: heights ?? prevLaid.heights, materials: materials ?? prevLaid.materials, foliage: foliage ?? prevLaid.foliage };
}

/**
 * The cuts that decide how the paths lie on ground `t` (layPathsIntoTerrain): those a laid path's line passes through
 * where it runs well under the ground (a tunnel's floor). Laying with these alone comes out the same as with all of
 * them, so MapMaker lays the paths again only when these change (a basement dug beside or under a road at the surface
 * doesn't). The deep points are kept per ground and path list.
 */
export function cutsUnderPaths(t: TerrainData | null | undefined, paths: readonly MapPath[] | null | undefined, cuts: readonly GroundCut[]): GroundCut[] {
  if (!t || !cuts.length || !paths?.length) return [];
  let byPaths = deepPoints.get(t);
  if (!byPaths) deepPoints.set(t, (byPaths = new WeakMap()));
  let deep = byPaths.get(paths);
  if (!deep) {
    deep = [];
    for (const p of paths) {
      if (!pathLays(p) || p.points.length < 2) continue;
      for (const q of pathGeometry(p).samples) if ((terrainHeightAt(t, q.x, q.z) ?? q.y) - q.y > 2) deep.push(q.x, q.y + 0.5, q.z);
    }
    byPaths.set(paths, deep);
  }
  const out: GroundCut[] = [];
  for (const c of cuts) {
    for (let i = 0; i < deep.length; i += 3)
      if (groundCutAt([c], deep[i]!, deep[i + 1]!, deep[i + 2]!)) {
        out.push(c);
        break;
      }
  }
  return out;
}
const deepPoints = new WeakMap<TerrainData, WeakMap<readonly MapPath[], number[]>>();

/**
 * The ground the laid roads cover (x/z, each one's centre line plus half its
 * width), or null with none. A map with no terrain draws its ground and
 * keeps its floor under this as well as under what is built, so a road
 * drawn out past the buildings lies on level ground, not under the hills
 * the backdrop raises round the map. A path that doesn't lay (a raised
 * track) and routes get no ground of their own.
 */
export function pathsExtent(paths: readonly MapPath[] | null | undefined): { min: [number, number]; max: [number, number] } | null {
  let [x0, z0, x1, z1] = [Infinity, Infinity, -Infinity, -Infinity];
  for (const p of paths ?? []) {
    if (p.points.length < 2 || !pathLays(p)) continue;
    const half = p.width / 2;
    for (const s of pathGeometry(p).samples) {
      x0 = Math.min(x0, s.x - half);
      z0 = Math.min(z0, s.z - half);
      x1 = Math.max(x1, s.x + half);
      z1 = Math.max(z1, s.z + half);
    }
  }
  return Number.isFinite(x0) ? { min: [x0, z0], max: [x1, z1] } : null;
}

/** Height step (m) between overlapping drawn paths, one per draw rank (pathDrawRanks). */
export const PATH_RANK_LIFT = 0.03;

/** Width (m) from which a drawn path counts as a road (pathIsRoad): a car lane and more; asphalt lines start here too. */
export const ROAD_MIN_WIDTH = 5;

/**
 * Where a drawn path stands among the others it overlaps (pathDrawLevels): 2 for a street (the race track or an
 * asphalt road), 1 for another road (anything ROAD_MIN_WIDTH wide or more: a gravel track, a concrete way, a haul
 * road), 0 for a footpath, trail or boardwalk. A higher tier is drawn over a lower one where they meet, so a path
 * running into a road ends under its surface and the join looks seamless (owner, 2026-11-13).
 */
export const pathRoadTier = (p: MapPath): number => (pathUses(p, 'race') || p.style === 'asphalt' ? 2 : p.width >= ROAD_MIN_WIDTH ? 1 : 0);

/** Is this drawn path a road (pathRoadTier above 0) rather than a footpath, trail or boardwalk? */
export const pathIsRoad = (p: MapPath): boolean => pathRoadTier(p) > 0;

/** How far a drawn path's surface stands above the ground: a boardwalk a little proud of it, everything else just on it. */
export const pathBaseLift = (p: MapPath): number => (p.style === 'planks' ? 0.12 : 0.04);

/**
 * Which drawn path goes on top where drawn paths lie over one another (two that
 * run beside one another, two ends that make a corner): each drawn path's draw
 * rank and its surface's lift above the ground, by id. A street goes over the
 * other roads and a road over the footpaths and trails it overlaps
 * (pathRoadTier), whatever the map's list order; within a tier the later one in
 * the list goes over the earlier ones. Where one ends on another's side or two
 * cross, neither lies over the other: their ribbons meet at one height
 * (pathJoins.ts).
 * A path that overlaps none placed before it is rank 0 at its own lift
 * (pathBaseLift); otherwise one rank above the highest of those it overlaps,
 * and at least PATH_RANK_LIFT higher than each of them (so a road stays over a
 * boardwalk that runs beside it). Ribbons with the same rank lie at the same
 * height on the same ground, and where they cross the depth buffer picks a
 * winner pixel by pixel: hard, jagged patches of one through the other. The
 * renderer lifts each by its `lift` and pulls each rank toward the camera.
 * Worked out once when the paths are built; nothing per frame.
 */
export function pathDrawLevels(paths: readonly MapPath[] | null | undefined): Map<string, { rank: number; lift: number }> {
  const levels = new Map<string, { rank: number; lift: number }>();
  const shown = (paths ?? []).filter((p) => p.points.length >= 2 && pathDrawn(p));
  const joins = pathJoins(paths);
  // Footpaths and trails first, then roads, then streets over them; each tier in the map's order.
  const order = [0, 1, 2].flatMap((tier) => shown.filter((p) => pathRoadTier(p) === tier));
  const drawn: MapPath[] = [];
  for (const p of order) {
    let rank = 0;
    let lift = pathBaseLift(p);
    for (const o of drawn) {
      if (!pathsOverlap(p, o, joins)) continue;
      const under = levels.get(o.id)!;
      rank = Math.max(rank, under.rank + 1);
      lift = Math.max(lift, under.lift + PATH_RANK_LIFT);
    }
    levels.set(p.id, { rank, lift });
    drawn.push(p);
  }
  return levels;
}

/**
 * How high the drawn paths lie over the ground at (x, z) and up to `margin` beside them (pathDrawLevels: the highest where
 * they overlap), 0 where there is none. At a floor's edge the ground keeps that much lower (settle.ts meetFloors): a walk
 * that runs up to a door ends at the floor and isn't drawn over it. `most`: the highest of any path.
 */
export function pathLiftNear(paths: readonly MapPath[] | null | undefined, margin: number): PathLift {
  if (!paths?.length) return NO_LIFT;
  let known = liftsNear.get(paths);
  if (!known) liftsNear.set(paths, (known = new Map()));
  let near = known.get(margin);
  if (!near) {
    const levels = pathDrawLevels(paths);
    const lifts = [...new Set([...levels.values()].map((l) => l.lift))].sort((a, b) => b - a);
    const on = lifts.map((lift) => onDrawnPath(paths.filter((p) => levels.get(p.id)?.lift === lift), margin)!);
    near = Object.assign((x: number, z: number) => lifts[on.findIndex((at) => at(x, z))] ?? 0, { most: lifts[0] ?? 0 });
    known.set(margin, near);
  }
  return near;
}
/**
 * What pathLiftNear found for a map's paths (a list that is never changed, only replaced): MapMaker works the ground out after
 * every edit, the paths seldom move, and finding how they lie over each other was over half of that (St. Jasper's: 30 of 55 ms).
 */
const liftsNear = new WeakMap<readonly MapPath[], Map<number, PathLift>>();
type PathLift = ((x: number, z: number) => number) & { readonly most: number };
const NO_LIFT: PathLift = Object.assign(() => 0, { most: 0 });

/** Each drawn path's draw rank, by id (pathDrawLevels). */
export function pathDrawRanks(paths: readonly MapPath[] | null | undefined): Map<string, number> {
  return new Map([...pathDrawLevels(paths)].map(([id, l]) => [id, l.rank]));
}
