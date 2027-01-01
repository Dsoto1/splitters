import type { Scene } from '@babylonjs/core/scene';
import { Mesh } from '@babylonjs/core/Meshes/mesh';
import type { LinesMesh } from '@babylonjs/core/Meshes/linesMesh';
import { Color3 } from '@babylonjs/core/Maths/math.color';
import { Vector3 } from '@babylonjs/core/Maths/math.vector';
import { CreateDashedLines, CreateLineSystem } from '@babylonjs/core/Meshes/Builders/linesBuilder';
import type { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial';
import { EDGE_LINE, PATH_LOOKS, drawnLine, pathBaseLift, pathDrawLevels, pathDrawn, pathGeometry, pathJoins, pathRibbon, pathTunnels, racePath, ribbonInputs, terrainHeightAt, type MapDocument, type MapPath, type PathJoins, type PathTunnel, type RibbonPart, type RibbonPlan, type TerrainData } from '@tiletrigger/shared';
import type { MapStyler } from './mapMeshes.ts';
import { lyingTriangles } from './pathSkirt.ts';
import { endsAt, flat, layStrip, pathDepthBias, pavingRepeat, strip } from './roadMeshes.ts';
import type { RibbonRows } from './ribbonTriangles.ts';
import type { FloorsOverWalks } from './underFloors.ts';
import { LIGHT_TRIANGLES_LOW, isLight, squaresOf } from './lightSquares.ts';
import { tellCopies } from './game/sideCopies.ts';
import { perfOn } from './game/perfSwitches.ts';
import { TRAIL_COLUMN, trailCover } from './groundGrass.ts';

/** Height of a path's surface at (x, z): on the ground wherever there is ground (a path drapes over it), the curve's own height elsewhere. */
export function pathSurfaceY(terrain: TerrainData | null, curveY: number, x: number, z: number): number {
  return terrain ? (terrainHeightAt(terrain, x, z) ?? curveY) : curveY;
}

/** How far a path's surface stands above the ground: a boardwalk a little proud of it, everything else just on it. */
export function pathLift(p: MapPath): number {
  return pathBaseLift(p);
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

/** What each of those was laid from: its rows, and how they come to be (its path's line as it is drawn, the tunnels that runs through). */
interface Laid {
  road: RibbonRows;
  rows: (ground: TerrainData | null, through: readonly PathTunnel[]) => RibbonRows;
  line: ReturnType<typeof drawnLine>;
  tunnels: readonly PathTunnel[];
  mat: StandardMaterial;
  lift: number;
  uv?: (col: number, s: number) => [number, number];
  keep?: (s: number) => boolean;
  /** Whether its edges go down to the ground (pathSkirt.ts): paving does, but for a boardwalk, which stands over it; paint doesn't. */
  sides: boolean;
  /** Its path, that one's joins with others and its place among them (madeFrom). */
  made: readonly unknown[];
}
const laid = new WeakMap<Mesh, Laid>();
/** All that a path's ribbons, or the race road's strips, are made from but the ground: the very same things (sameMade), the same meshes. */
export const madeFrom = (p: MapPath, joins: PathJoins, levels: ReturnType<typeof pathDrawLevels>): readonly unknown[] => [levels.get(p.id)?.rank, ...ribbonInputs(p, joins, (id) => levels.get(id)?.lift ?? 0)];
export const sameMade = (a: readonly unknown[], b: readonly unknown[]): boolean => a.length === b.length && a.every((v, i) => v === b[i]);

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
    const tunnels = pathTunnels(was.line, terrain);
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
    if (layStrip(m, road, was.uv, was.keep, { terrain, lift: was.lift }, undefined, was.sides)) m.material = was.mat;
    else m.geometry?.releaseForMesh(m, true);
  }
}

/**
 * MapMaker after an edit of the paths: the ribbons building them all makes, from `was`, those drawn before it (in the same
 * theme, on ground of the same grid). Only the paths it changed are drawn `again`, and those joined with them, before it
 * or now; the others' ribbons stay as they are (where the ground moved under one: movePathMeshes). St. Jasper's streets
 * and walks together were most of moving a walk's end.
 */
export function redrawPathMeshes(scene: Scene, doc: MapDocument, terrain: TerrainData | null, styler: MapStyler, name: string, was: readonly Mesh[]): { meshes: Mesh[]; again: ReadonlySet<string> } {
  const [race, joins, levels] = [racePath(doc), pathJoins(doc.paths), pathDrawLevels(doc.paths)];
  const again = new Map((doc.paths ?? []).filter((p) => p.points.length >= 2 && pathDrawn(p) && p !== race).map((p) => [p.id, madeFrom(p, joins, levels)]));
  const stay = new Set<string>();
  for (const m of was) {
    const [id, made] = [pathOf.get(m)!, laid.get(m)!.made];
    const now = again.get(id);
    if (now && sameMade(now, made)) stay.add(id);
  }
  for (const id of stay) again.delete(id);
  const fresh = buildPathMeshes(scene, doc, terrain, styler, name, new Set(again.keys()), undefined, was);
  const [kept, gone] = [true, false].map((k) => was.filter((m) => stay.has(pathOf.get(m)!) === k)) as [Mesh[], Mesh[]];
  disposePathMeshes(gone);
  return { meshes: [...kept, ...fresh], again: new Set(again.keys()) };
}

/**
 * The drawn paths' ribbons (and an asphalt road's paint lines), one mesh each; `only`: just these paths' (by id);
 * `floors` (the game; MapMaker draws them whole): what they run in under, where they end; `was`: ribbons drawn before,
 * whose materials these go in too; `softTrails` (the game, on the campus): dirt trails' edges fade into the grass (groundGrass.ts).
 */
export function buildPathMeshes(scene: Scene, doc: MapDocument, terrain: TerrainData | null, styler: MapStyler, name = 'path', only?: ReadonlySet<string>, floors?: FloorsOverWalks, was: readonly Mesh[] = [], softTrails = false): Mesh[] {
  const out: Mesh[] = [];
  const mats = new Map(was.map((m) => [laid.get(m)!.mat.name, laid.get(m)!.mat]));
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
    const as = `${name}_ribbon_${p.style}${rank ? `_${rank}` : ''}`;
    let mat = mats.get(as);
    if (!mat) {
      mat = styler.ownSurfaceMaterial(doc, look.surface, look.tint, as);
      const bias = pathDepthBias(rank);
      mat.zOffset = bias.factor;
      mat.zOffsetUnits = bias.units;
      mats.set(as, mat);
    }
    const half = p.width / 2;
    // Columns about a metre apart, so the ribbon follows the ground's bumps across it.
    // (A dirt trail on a lawn has them closer: its edges fade into the grass, trailFades.)
    const soft = softTrails && !!terrain && p.style === 'dirt';
    const cols = soft ? Math.max(6, Math.ceil(p.width / TRAIL_COLUMN)) : Math.max(2, Math.ceil(p.width));
    const scale = pavingRepeat(look.surface, look);
    const lift = level.lift;
    const line = drawnLine(p, joins);
    const tunnels = pathTunnels(line, terrain);
    const made = madeFrom(p, joins, levels);
    const goesOn = (way: 1 | -1) => joins.lines.get(p.id)?.seams.some((m) => m.way === way) ?? false;
    const lay = (id: string, part: RibbonPart, from: number, to: number, cols: number, up: number, mat: StandardMaterial, uv?: Laid['uv'], keep?: Laid['keep']): void => {
      // The ribbon's points across the path (pathRibbon) laid on the ground, `up` over it.
      const rows: Laid['rows'] = (ground, through) => {
        const { plan, y } = pathRibbon(p, joins, drawnAt, through, from, to, cols, part);
        return { ...plan, ...(part === 'middle' ? { gaps: noStubs(plan, goesOn) } : {}), rows: plan.rows.map((row, r) => row.flatMap((x, i) => (i % 2 ? [] : [x, pathSurfaceY(ground, y[r]!, x, row[i + 1]!) + up + (plan.up?.[r] ?? 0), row[i + 1]!]))) };
      };
      const road = rows(terrain, tunnels);
      const sides = part === 'paving' && p.style !== 'planks' && !soft;
      const mesh = strip(scene, id, road, mat, uv, keep, terrain && { terrain, lift: up }, endsAt(floors, up - lift), sides);
      pathOf.set(mesh, p.id);
      laid.set(mesh, { road, rows, line, tunnels, mat, lift: up, uv, keep, sides, made });
      out.push(mesh);
    };
    lay(`${name}_${p.id}`, 'paving', -half, half, cols, lift, mat, (c, s) => [((c / cols) * p.width) / scale, s / scale]);
    if (soft) trailFades(out[out.length - 1]!, p.width, scale);
    if (look.lines && p.width >= 5) {
      const paint = pathDepthBias(rank, 1);
      const white = flat(scene, `${name}_paint`, '#e8e8e2', paint.factor, 0, paint.units);
      lay(`${name}_${p.id}_edge_l`, 'edge', -half + EDGE_LINE[0], -half + EDGE_LINE[1], 1, lift + 0.02, white);
      lay(`${name}_${p.id}_edge_r`, 'edge', half - EDGE_LINE[1], half - EDGE_LINE[0], 1, lift + 0.02, white);
      lay(`${name}_${p.id}_centre`, 'middle', -0.1, 0.1, 1, lift + 0.02, white, undefined, dashed);
    }
  }
  for (const m of out) {
    m.isPickable = false;
    m.freezeWorldMatrix();
  }
  return out;
}

/** A dirt trail's edges fade into the lawn: see-through by its corners, how far in each lies told by its place in the picture. */
function trailFades(mesh: Mesh, width: number, scale: number): void {
  const p = mesh.getVerticesData('position');
  const uv = mesh.getVerticesData('uv');
  if (!p || !uv) return;
  const colours = new Float32Array((p.length / 3) * 4).fill(1);
  for (let v = 0; v < p.length / 3; v++) {
    const across = uv[v * 2]! * scale;
    colours[v * 4 + 3] = trailCover(Math.min(across, width - across), width, p[v * 3]!, p[v * 3 + 2]!);
  }
  mesh.setVerticesData('color', colours, false, 4);
  mesh.hasVertexAlpha = true;
  // (Nor a shadow: it would lie dark on the grass that shows through at its edge.)
  mesh.metadata = { castsNoShadow: true };
  // Under the marks that are laid on the ground (splatDecals.ts: 0 and 1).
  mesh.alphaIndex = -1;
}

/** A road's middle line: three metres drawn, three not. */
const dashed = (s: number): boolean => Math.floor(s / 3) % 2 === 0;
/** What is left of a dash where the line stops at a join isn't drawn when it is shorter than this (m): a white dot on the road. */
const STUB = 0.5;

/** The rows of a middle line with nothing drawn after them: its own gaps and the stubs of dashes (not where its path goes on into another's, at its start or its end: there so does the dash). */
function noStubs({ s, gaps }: RibbonPlan, goesOn: (way: 1 | -1) => boolean): ReadonlySet<number> {
  const out = new Set(gaps);
  let from = -1;
  for (let r = 0; r < s.length; r++) {
    if (r + 1 < s.length && !gaps?.has(r) && dashed((s[r]! + s[r + 1]!) / 2)) {
      if (from < 0) from = r;
      continue;
    }
    const on = (from === 0 && goesOn(-1)) || (r === s.length - 1 && goesOn(1));
    if (from >= 0 && !on && Math.abs(s[r]! - s[from]!) < STUB) for (let i = from; i < r; i++) out.add(i);
    from = -1;
  }
  return out;
}

/** Paths are merged per material in squares this wide (m) in the game: far squares cull as a whole. */
export const PATH_MERGE_SQUARE = 128;
/**
 * A kind of path (its style and rank) of no more triangles than this on the whole map is one mesh, wherever it runs, when it
 * lies in LIGHT_SQUARES squares or more (lightSquares.ts). Higher than a prop's: a ribbon lies flat, casts nothing, and is
 * never written again. St. Jasper's 75 ribbons were 34 squares, 18 of them in a view, and are 14 (docs/perf/2026-12-28-stj-frames).
 */
export const PATH_LIGHT_TRIANGLES = 30_000;

/** The most triangles a kind of path drawn whole has on this setting; 0 (`?perfoff=wholepaths`): every kind is cut by squares. */
export function pathLightLimit(quality: string): number {
  if (!perfOn('wholepaths')) return 0;
  return quality === 'low' ? LIGHT_TRIANGLES_LOW : PATH_LIGHT_TRIANGLES;
}

/**
 * The game's paths merged: every path was its own mesh (and an asphalt road four, with its paint lines), a draw each
 * in the view (St. Jasper's 31 paths were about 50). Ribbons with the same material (style and rank, so their order on
 * the ground is kept) in the same PATH_MERGE_SQUARE square, by their middle, become one mesh, or all of a material
 * where they come to `limit` triangles at most (pathLightLimit): the same triangles and material. MapMaker keeps one mesh
 * a path (it picks and redraws them one by one).
 */
export function mergePathMeshes(meshes: readonly Mesh[], limit = 0): Mesh[] {
  const kinds = new Map<number, Mesh[]>();
  const out: Mesh[] = [];
  for (const m of meshes) {
    if (!m.material || !m.getTotalVertices()) {
      out.push(m);
      continue;
    }
    const list = kinds.get(m.material.uniqueId);
    if (list) list.push(m);
    else kinds.set(m.material.uniqueId, [m]);
  }
  const square = (m: Mesh): string => {
    const c = m.getBoundingInfo().boundingBox.centerWorld;
    return `${Math.floor(c.x / PATH_MERGE_SQUARE)}:${Math.floor(c.z / PATH_MERGE_SQUARE)}`;
  };
  const groups: Mesh[][] = [];
  for (const list of kinds.values()) {
    if (isLight(list.reduce((n, m) => n + lyingTriangles(m.getVerticesData('position')!, m.getIndices()!), 0), 0, squaresOf(list, square), limit)) {
      groups.push(list);
      continue;
    }
    const squares = new Map<string, Mesh[]>();
    for (const m of list) {
      const key = square(m);
      const near = squares.get(key);
      if (near) near.push(m);
      else squares.set(key, [m]);
    }
    groups.push(...squares.values());
  }
  for (const list of groups) {
    const first = list[0]!;
    if (list.length < 2) {
      out.push(first);
      continue;
    }
    const mat = first.material;
    // Where each ribbon runs, for the passes that need only what is before the sun or by the water (sideCopies.ts): all of
    // them together reach both nearly always.
    const boxes = Float32Array.from(list.flatMap((m) => {
      const b = m.getBoundingInfo().boundingBox;
      return [...b.minimumWorld.asArray(), ...b.maximumWorld.asArray()];
    }));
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
    // (Read before it goes: Babylon clears a mesh's metadata with it.)
    const { hasVertexAlpha, alphaIndex, metadata } = first;
    for (const m of list) m.dispose();
    one.name = `${first.name}_merged`;
    one.material = mat;
    one.hasVertexAlpha = hasVertexAlpha;
    one.alphaIndex = alphaIndex;
    if (metadata) one.metadata = metadata as object;
    one.isPickable = false;
    one.freezeWorldMatrix();
    tellCopies(one, () => boxes);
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
