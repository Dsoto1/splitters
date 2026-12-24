import type { Scene } from '@babylonjs/core/scene';
import { Mesh } from '@babylonjs/core/Meshes/mesh';
import type { LinesMesh } from '@babylonjs/core/Meshes/linesMesh';
import { Color3 } from '@babylonjs/core/Maths/math.color';
import { Vector3 } from '@babylonjs/core/Maths/math.vector';
import { CreateDashedLines, CreateLineSystem } from '@babylonjs/core/Meshes/Builders/linesBuilder';
import type { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial';
import { PATH_LOOKS, bentRows, coreMaterials, joinedPlan, pathBaseLift, endAtTunnels, pathDrawLevels, pathDrawn, pathGeometry, pathJoins, pathRing, pathTunnels, racePath, terrainHeightAt, type MapDocument, type MapPath, type PathTunnel, type RibbonPart, type RibbonPlan, type TerrainData } from '@tiletrigger/shared';
import type { MapStyler } from './mapMeshes.ts';
import { endsAt, flat, layStrip, pathDepthBias, strip } from './roadMeshes.ts';
import type { RibbonRows } from './ribbonTriangles.ts';
import type { FloorsOverWalks } from './underFloors.ts';

/** Height of a path's surface at (x, z): on the ground wherever there is ground (a path drapes over it), the curve's own height elsewhere. */
export function pathSurfaceY(terrain: TerrainData | null, curveY: number, x: number, z: number): number {
  return terrain ? (terrainHeightAt(terrain, x, z) ?? curveY) : curveY;
}

/** How far a path's surface stands above the ground: a boardwalk a little proud of it, everything else just on it. */
export function pathLift(p: MapPath): number {
  return pathBaseLift(p);
}

/**
 * Rows of points across a path (left edge to right) following the ground,
 * like roadStrip for the race track. Where the path turns tighter than half
 * its width, the inside of the bend would run backwards and fold the ribbon
 * over itself: there each line along the path is cut where it crosses itself
 * (bentRows). Where it runs into another path it opens into that one's side
 * (`joined`: joinedPlan). In the `tunnels` it runs through there is none of it
 * (pathTunnels.ts).
 */
function pathStrip(terrain: TerrainData | null, p: MapPath, tunnels: readonly PathTunnel[], from: number, to: number, cols: number, lift: number, joined: (plan: RibbonPlan, y?: number[]) => { plan: RibbonPlan; y: number[] }): RibbonRows {
  const bent = tunnels.length ? null : bentRows(p, from, to, cols);
  const { plan, y } = joined(endAtTunnels(bent ?? heldRows(p, from, to, cols), tunnels, p.width), bent?.y);
  const lay = (row: readonly number[], r: number): number[] => {
    const out: number[] = [];
    for (let i = 0; i < row.length; i += 2) out.push(row[i]!, pathSurfaceY(terrain, y[r]!, row[i]!, row[i + 1]!) + lift + (plan.up?.[r] ?? 0), row[i + 1]!);
    return out;
  };
  return { ...plan, rows: plan.rows.map(lay) };
}

/** A row for each point of a path's line, each line along it held at its last point where it would run back (a bend in a tunnel). */
function heldRows(p: MapPath, from: number, to: number, cols: number): RibbonPlan {
  const ring = pathRing(pathGeometry(p));
  const last: ([number, number] | null)[] = Array.from({ length: cols + 1 }, () => null);
  const plan = ring.map((q) =>
    last.flatMap((prev, c) => {
      const off = from + ((to - from) * c) / cols;
      let x = q.x + q.dz * off;
      let z = q.z - q.dx * off;
      if (prev && (x - prev[0]) * q.dx + (z - prev[1]) * q.dz < 0) [x, z] = prev;
      last[c] = [x, z];
      return [x, z];
    }),
  );
  return { rows: plan, s: ring.map((q) => q.s) };
}

/**
 * The map's paths (paths.ts): each a ribbon of its style's surface laid on
 * the ground it follows (a few centimetres above it, with a depth bias so it
 * never fights the terrain), asphalt roads with white edge lines and a dashed
 * centre line. Where drawn paths overlap, a road lies over a footpath or trail
 * and otherwise the later one in the map's list lies on top (pathDrawLevels,
 * pathDepthBias: each rank a little higher and some depth steps nearer), never
 * fighting the other in jagged patches. Shared by the game
 * and MapMaker; `terrain` is the ground as played (with the paths laid in).
 */
/** Which path a ribbon or paint line was built for (MapMaker draws again only the paths the ground changed under). */
const pathOf = new WeakMap<Mesh, string>();
export function pathOfMesh(m: Mesh): string | undefined {
  return pathOf.get(m);
}

/** What each of those was laid from: its rows, and how they come to be (its path's line, the tunnels that runs through). */
interface Laid {
  road: RibbonRows;
  rows: (ground: TerrainData | null, through: readonly PathTunnel[]) => RibbonRows;
  path: MapPath;
  tunnels: readonly PathTunnel[];
  mat: StandardMaterial;
  lift: number;
  uv?: (col: number, s: number) => [number, number];
  keep?: (s: number) => boolean;
}
const laid = new WeakMap<Mesh, Laid>();

/**
 * MapMaker after an edit that moved the ground under these ribbons (`inside`: where it did): laid on it again where they
 * are, the very ribbons building them on that ground makes. (The ground's grid the same: which points have ground under
 * them doesn't change.) Where a tunnel came, went or moved, the path through it ends anew. A structure's Save eases the
 * ground round its copies, near a road or two; building a road's ribbon and its three paint lines again was a twentieth
 * of the redraw.
 */
export function movePathMeshes(meshes: readonly Mesh[], terrain: TerrainData, inside: (x: number, z: number) => boolean): void {
  for (const m of meshes) {
    const was = laid.get(m);
    if (!was) continue;
    const tunnels = tunnelsOf(was.path, terrain);
    let road: RibbonRows;
    if (JSON.stringify(tunnels) !== JSON.stringify(was.tunnels)) road = was.rows(terrain, tunnels);
    else {
      // (A point stays where it is and only its ground moves; the ground may have moved between a ribbon's points alone.)
      const rows = was.road.rows.map((row, r) => {
        let now: number[] | null = null;
        const up = was.road.up?.[r] ?? 0;
        for (let i = 0; i < row.length; i += 3) {
          const h = inside(row[i]!, row[i + 2]!) ? terrainHeightAt(terrain, row[i]!, row[i + 2]!) : null;
          if (h !== null && h + was.lift + up !== row[i + 1]) (now ??= row.slice())[i + 1] = h + was.lift + up;
        }
        return now ?? row;
      });
      road = { ...was.road, rows };
    }
    laid.set(m, { ...was, road, tunnels });
    // (All of it in a tunnel now: nothing left to draw.)
    if (layStrip(m, road, was.uv, was.keep, { terrain, lift: was.lift })) m.material = was.mat;
    else m.geometry?.releaseForMesh(m, true);
  }
}

const tunnelsOf = (p: MapPath, terrain: TerrainData | null) => pathTunnels(pathRing(pathGeometry(p)), terrain);

/**
 * The drawn paths' ribbons (and an asphalt road's paint lines), one mesh each; `only`: just these paths' (by id);
 * `floors` (the game; MapMaker draws them whole): what they run in under, where they end.
 */
export function buildPathMeshes(scene: Scene, doc: MapDocument, terrain: TerrainData | null, styler: MapStyler, name = 'path', only?: ReadonlySet<string>, floors?: FloorsOverWalks): Mesh[] {
  const out: Mesh[] = [];
  const mats = new Map<string, StandardMaterial>();
  const race = racePath(doc);
  const levels = pathDrawLevels(doc.paths);
  const joins = pathJoins(doc.paths);
  const drawnAt = (id: string) => levels.get(id)?.lift ?? 0;
  for (const p of doc.paths ?? []) {
    // Roads only (routes are never drawn; the race track is drawn as a race road, roadMeshes.ts).
    if (p.points.length < 2 || !pathDrawn(p) || p === race || (only && !only.has(p.id))) continue;
    const look = PATH_LOOKS[p.style];
    const level = levels.get(p.id) ?? { rank: 0, lift: pathLift(p) };
    const rank = level.rank;
    let mat = mats.get(`${p.style}|${rank}`);
    if (!mat) {
      mat = styler.ownSurfaceMaterial(doc, look.surface, look.tint, `${name}_ribbon_${p.style}${rank ? `_${rank}` : ''}`);
      const bias = pathDepthBias(rank);
      mat.zOffset = bias.factor;
      mat.zOffsetUnits = bias.units;
      mats.set(`${p.style}|${rank}`, mat);
    }
    const half = p.width / 2;
    // Columns about a metre apart, so the ribbon follows the ground's bumps across it.
    const cols = Math.max(2, Math.ceil(p.width));
    const scale = coreMaterials.get(look.surface)?.scale ?? 4;
    const lift = level.lift;
    const tunnels = tunnelsOf(p, terrain);
    const lay = (id: string, part: RibbonPart, from: number, to: number, cols: number, up: number, mat: StandardMaterial, uv?: Laid['uv'], keep?: Laid['keep']): void => {
      const rows: Laid['rows'] = (ground, through) => pathStrip(ground, p, through, from, to, cols, up, (plan, y) => joinedPlan(p, joins, drawnAt, plan, from, to, part, y));
      const road = rows(terrain, tunnels);
      const mesh = strip(scene, id, road, mat, uv, keep, terrain && { terrain, lift: up }, endsAt(floors, up - lift));
      pathOf.set(mesh, p.id);
      laid.set(mesh, { road, rows, path: p, tunnels, mat, lift: up, uv, keep });
      out.push(mesh);
    };
    lay(`${name}_${p.id}`, 'paving', -half, half, cols, lift, mat, (c, s) => [((c / cols) * p.width) / scale, s / scale]);
    if (look.lines && p.width >= 5) {
      const paint = pathDepthBias(rank, 1);
      const white = flat(scene, `${name}_paint`, '#e8e8e2', paint.factor, 0, paint.units);
      lay(`${name}_${p.id}_edge_l`, 'edge', -half + 0.3, -half + 0.5, 1, lift + 0.02, white);
      lay(`${name}_${p.id}_edge_r`, 'edge', half - 0.5, half - 0.3, 1, lift + 0.02, white);
      lay(`${name}_${p.id}_centre`, 'middle', -0.1, 0.1, 1, lift + 0.02, white, undefined, (s) => Math.floor(s / 3) % 2 === 0);
    }
  }
  for (const m of out) {
    m.isPickable = false;
    m.freezeWorldMatrix();
  }
  return out;
}

/** Paths are merged per material in squares this wide (m) in the game: far squares cull as a whole. */
export const PATH_MERGE_SQUARE = 128;

/**
 * The game's paths merged: every path was its own mesh (and an asphalt road four, with its paint lines), a draw each
 * in the view (St. John's 31 paths were about 50). Ribbons with the same material (style and rank, so their order on
 * the ground is kept) in the same PATH_MERGE_SQUARE square, by their middle, become one mesh: the same triangles and
 * material. MapMaker keeps one mesh a path (it picks and redraws them one by one).
 */
export function mergePathMeshes(meshes: readonly Mesh[]): Mesh[] {
  const groups = new Map<string, Mesh[]>();
  const out: Mesh[] = [];
  for (const m of meshes) {
    if (!m.material || !m.getTotalVertices()) {
      out.push(m);
      continue;
    }
    const c = m.getBoundingInfo().boundingBox.centerWorld;
    const key = `${m.material.uniqueId}|${Math.floor(c.x / PATH_MERGE_SQUARE)}:${Math.floor(c.z / PATH_MERGE_SQUARE)}`;
    let list = groups.get(key);
    if (!list) groups.set(key, (list = []));
    list.push(m);
  }
  for (const list of groups.values()) {
    const first = list[0]!;
    if (list.length < 2) {
      out.push(first);
      continue;
    }
    const mat = first.material;
    let one: Mesh | null = null;
    try {
      one = Mesh.MergeMeshes(list as Mesh[], false, true);
    } catch {
      // Meshes that can't be merged (different vertex layouts) stay as they are.
    }
    if (!one) {
      out.push(...list);
      continue;
    }
    for (const m of list) m.dispose();
    one.name = `${first.name}_merged`;
    one.material = mat;
    one.isPickable = false;
    one.freezeWorldMatrix();
    out.push(one);
  }
  return out;
}

/** A path's centre line as MapMaker draws it: along its curve on the ground (closing a loop), `lift` above the surface. */
export function pathLine(p: MapPath, terrain: TerrainData | null, lift: number): Vector3[] {
  const g = pathGeometry(p);
  const up = pathLift(p) + lift;
  const line = g.samples.map((q) => new Vector3(q.x, pathSurfaceY(terrain, q.y, q.x, q.z) + up, q.z));
  if (g.loop && line.length) line.push(line[0]!.clone());
  return line;
}

/** Arrowheads along a path the way it runs (its point order), about every 12 m, `size` metres long: lines for a line system. */
export function pathArrows(p: MapPath, terrain: TerrainData | null, lift: number, size = 1): Vector3[][] {
  const g = pathGeometry(p);
  const up = pathLift(p) + lift;
  const n = Math.max(2, Math.round(g.length / 12));
  const out: Vector3[][] = [];
  for (let k = 0; k < n; k++) {
    const q = g.at(((k + 0.5) * g.length) / n);
    const y = pathSurfaceY(terrain, q.y, q.x, q.z) + up;
    const tip = new Vector3(q.x + q.dx * size * 0.5, y, q.z + q.dz * size * 0.5);
    const back = (side: number) => new Vector3(q.x - q.dx * size * 0.5 + q.dz * size * 0.6 * side, y, q.z - q.dz * size * 0.5 - q.dx * size * 0.6 * side);
    out.push([back(-1), tip, back(1)]);
  }
  return out;
}

/**
 * MapMaker only: the paths not drawn in the game (routes, a race path that
 * isn't a road) as dashed lines with arrows, so they can be seen with any
 * tool. Lines in rendering group 1 (over the ground).
 */
export function buildGuideLines(scene: Scene, doc: MapDocument, terrain: TerrainData | null, name = 'guide'): LinesMesh[] {
  const out: LinesMesh[] = [];
  for (const p of doc.paths ?? []) {
    if (p.points.length < 2 || pathDrawn(p)) continue;
    const color = Color3.FromHexString(p.uses.includes('route') ? '#c58bff' : '#f2c14e');
    const line = CreateDashedLines(`${name}_${p.id}`, { points: pathLine(p, terrain, 0.05), dashSize: 3, gapSize: 2, dashNb: Math.max(8, Math.round(pathGeometry(p).length / 2)) }, scene);
    const arrows = CreateLineSystem(`${name}_${p.id}_arrows`, { lines: pathArrows(p, terrain, 0.06) }, scene);
    for (const m of [line, arrows]) {
      m.color = color;
      m.isPickable = false;
      m.renderingGroupId = 1;
      out.push(m);
    }
  }
  return out;
}

export function disposePathMeshes(meshes: readonly Mesh[]): void {
  for (const m of meshes) {
    const mat = laid.get(m)?.mat ?? m.material;
    const scene = m.getScene();
    m.dispose();
    // The ribbon's own material goes with its last mesh, one all in a tunnel among them (the shared paint materials stay).
    if (mat?.name.includes('_ribbon_') && !scene.meshes.some((x) => x.material === mat || laid.get(x as Mesh)?.mat === mat)) mat.dispose();
  }
}
