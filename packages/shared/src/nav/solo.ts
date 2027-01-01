import {
  allocCompactHeightfield,
  allocContourSet,
  allocHeightfield,
  allocPolyMesh,
  allocPolyMeshDetail,
  buildCompactHeightfield,
  buildContours,
  buildDistanceField,
  buildPolyMesh,
  buildPolyMeshDetail,
  buildRegions,
  calcGridSize,
  createHeightfield,
  createNavMeshData,
  createRcConfig,
  erodeWalkableArea,
  filterLedgeSpans,
  filterLowHangingWalkableObstacles,
  filterWalkableLowHeightSpans,
  freeCompactHeightfield,
  freeContourSet,
  freeHeightfield,
  freePolyMesh,
  freePolyMeshDetail,
  markConvexPolyArea,
  markWalkableTriangles,
  NavMesh,
  NavMeshCreateParams,
  rasterizeTriangles,
  Raw,
  Recast,
  recastConfigDefaults,
  RecastBuildContext,
  TriangleAreasArray,
  TrianglesArray,
  VerticesArray,
  type RecastCompactHeightfield,
  type RecastConfig,
  type RecastContourSet,
  type RecastHeightfield,
  type RecastPolyMesh,
  type RecastPolyMeshDetail,
} from 'recast-navigation';
import { hypot } from '../math.ts';
import { ownStoreyHeights } from './storeyHeights.ts';

/**
 * Low headroom (BOT_AI_PLAN.md, "Phase C follow-up, part 2"): the navmesh is built for a standard 1.8 m body, and a
 * large one (1.18: 2.12 m) can't stand up under a roof lower than itself (a dugout's roof edge, a low doorway). The
 * walkable ground with less room than that over it, and a body's radius round it, gets this navmesh area: Recast
 * splits polygons at it, and tall bodies' route searches price it so they go round (NavWorld.findPath `tall`).
 */
export const LOW_AREA = 3;
/**
 * Ground under deep water (generateSolo `deep`: WATER-SHORTCUT): this area, so that polygons end at the shore, and routes
 * pay DEEP_COST a metre for it (nav/index.ts).
 */
export const DEEP_AREA = 4;

/**
 * A footprint cut out of the walkable area after its erosion (generateSolo `carve`): ground under it at heights from
 * `hmin` to `hmax` is no navmesh, without the erosion's keep-off round it (an open door's leaf: nav/index.ts).
 */
export interface NavCarve {
  /** The footprint's corners in order, x and z. */
  points: readonly (readonly [number, number])[];
  hmin: number;
  hmax: number;
}

/** A floor that goes (generateSolo `goes`): its top's footprint and heights, and its turn among the floors it touches (GOES_AREAS). */
export interface NavFloor extends NavCarve {
  turn: number;
}

/** A winding flight's tread (generateSolo `treads`): its footprint, and the heights its top is looked for between. */
export interface NavTread extends NavCarve {
  /** The middle the flight winds round, x and z, and how far from it the bots' lane begins (TREAD_DEPTH). */
  newel: readonly [number, number];
  from: number;
  /** Which quarter of a turn it is in, by turns 0 and 1 (TREAD_AREAS). */
  half: number;
}

/**
 * How far off walls and edges the navmesh keeps on a winding flight's treads (cells, as Recast's walkableRadius): 0.6 m, a
 * body's 0.4 m and a little, where it keeps 0.8 m elsewhere (treadSpans).
 */
export const TREAD_CLEARANCE = 3;
/**
 * How deep a winding flight's treads are where the bots' lane begins (m). Nearer the newel a body walked straight from
 * corner to corner ran into the inner treads (from 0.5 m down); further out the lane is too narrow again (from 0.7 m up).
 * Measured at 100 places of the grid: 0.55 to 0.65 is right for the kit's stairs (22.5° a tread) and MapMaker's (16.9°).
 */
export const TREAD_DEPTH = 0.6;
/**
 * The treads' own areas while the navmesh is built, by turns every quarter turn: Recast makes no region across two areas.
 * Without them one region ran all the way round a flight and over its own foot, and the outline of a region lying over
 * itself can't be cut into polygons. They are walkable ground like any other in the end.
 */
const TREAD_AREAS = [61, 62] as const;
/**
 * The same for floors that go (generateSolo `goes`: crumbling planks, trapdoors), by their turns, so that two side by side
 * are two: each is a region of its own, with polygons the match can mark while it is gone (NavWorld.setGone). Without
 * them a bridge of short planks came out as one strip, and routes went on over the gap.
 */
const GOES_AREAS = [57, 58, 59, 60] as const;
/** The same under low headroom (markLow), by the same turns: low ground in the end, as it would be if it didn't go. */
const GOES_LOW_AREAS = [53, 54, 55, 56] as const;

/** Low headroom's marking (soloNavMesh `low`): the clearance in metres under which ground is low, and how far round it (m). */
export interface LowHeadroom {
  height: number;
  reach: number;
}

/** Recast's WebAssembly memory now (bytes): it grows as a build needs and never shrinks (the module's whole heap). */
export const recastWasmBytes = (): number => {
  try {
    return (Raw.Module as unknown as { HEAPU8: Uint8Array }).HEAPU8.buffer.byteLength;
  } catch {
    return 0;
  }
};

/**
 * What the last generateSolo was given and what it cost (docs/perf/2026-11-29-mapmaker-stjasper.md fix 1b): the input's
 * bounds and triangles, Recast's grid, and its WebAssembly memory before the build and after each big step.
 */
export interface SoloBuildReport {
  triangles: number;
  bbMin: [number, number, number];
  bbMax: [number, number, number];
  grid: { width: number; height: number };
  /** Spans in the compact heightfield. */
  spans: number;
  /** Inner points of floor polygons that had another storey's height (ownStoreyHeights). */
  storeys: number;
  wasm: { before: number; heightfield: number; compact: number; done: number };
}
let lastReport: SoloBuildReport | null = null;

/**
 * The most Recast cells (columns of the grid, x by z) one build takes: 16 M, an 800 × 800 m map at 0.2 m (the biggest
 * shipped map, Iron Maw, is 5.8 M; St. Jasper's 3.0 M). Past it the build stops with an error instead of asking for
 * gigabytes: a map's walls or ground reaching far outside it (a bounds bug) can't take a tab down (fix 1 of
 * docs/perf/2026-11-29-mapmaker-stjasper.md). A heightfield costs Recast about 30 bytes a cell on St. Jasper's.
 */
export const MAX_NAV_CELLS = 16_000_000;
/** The last build's report (null before any). */
export const lastSoloReport = (): SoloBuildReport | null => lastReport;

export interface SoloIntermediates {
  type: 'solo';
  buildContext: RecastBuildContext;
  heightfield?: RecastHeightfield;
  compactHeightfield?: RecastCompactHeightfield;
  contourSet?: RecastContourSet;
  polyMesh?: RecastPolyMesh;
  polyMeshDetail?: RecastPolyMeshDetail;
}

type OffMesh = { startPosition: { x: number; y: number; z: number }; endPosition: { x: number; y: number; z: number }; radius: number; bidirectional: boolean; area?: number; flags?: number; userId?: number };

function boundingBox(positions: ArrayLike<number>, indices: ArrayLike<number>): { bbMin: [number, number, number]; bbMax: [number, number, number] } {
  const lo = [Infinity, Infinity, Infinity];
  const hi = [-Infinity, -Infinity, -Infinity];
  for (let i = 0; i < indices.length; i++) {
    const v = indices[i]! * 3;
    for (let k = 0; k < 3; k++) {
      lo[k] = Math.min(lo[k]!, positions[v + k]!);
      hi[k] = Math.max(hi[k]!, positions[v + k]!);
    }
  }
  return { bbMin: lo as [number, number, number], bbMax: hi as [number, number, number] };
}

/** Neighbouring cells in Recast's four directions. */
const DX = [-1, 0, 1, 0];
const DZ = [0, 1, 0, -1];

/**
 * The spans on `treads`: each one's area (TREAD_AREAS), and whether it has at least `clear` cells between it and a wall
 * or an edge, measured as the erosion does (Recast's chamfer distance: 2 a cell straight, 3 on the slant). Taken before
 * the erosion, which keeps the whole of walkableRadius: those with room are put back after it.
 *
 * A winding flight needs it (STAIR-SPIRAL-GRID): where a tread is under two cells deep, out to about 1.1 m from the
 * newel, a cell has a step up on one side and a step down on the other, which Recast's ledge filter drops as a steep
 * slope. 0.8 m off those and 0.8 m off the wall round a flight 3 m wide leave a lane of one to three cells, and where
 * it was one cell wide two of its cells could meet in a corner only, which joins nothing. So bots had no way up at 12 of
 * 100 places of the grid on the kit's spiral stair and at 8 on MapMaker's own (docs/BOTS.md, "Winding stairs").
 * The inner treads are no drop: a body's own room is enough there.
 */
function treadSpans(chf: RecastCompactHeightfield, treads: readonly NavTread[], clear: number): Map<number, { area: number; room: boolean }> {
  const raw = chf.raw;
  const w = raw.get_width();
  const h = raw.get_height();
  const cs = raw.get_cs();
  const ch = raw.get_ch();
  const { x: x0, y: y0, z: z0 } = chf.bmin();
  const cellsPtr = Raw.Module.getPointer(raw.get_cells(0)) >>> 2;
  const spansPtr = Raw.Module.getPointer(raw.get_spans(0)) >>> 2;
  const heap = Raw.Module.HEAPU32;
  /** The span joined to span `i` of cell `c` in direction `d` (-1: none, a wall or a drop). */
  const joined = (i: number, c: number, d: number): number => {
    const k = (heap[spansPtr + i * 2 + 1]! >>> (d * 6)) & 0x3f;
    if (k === 0x3f) return -1;
    const j = (heap[cellsPtr + c + DX[d]! + DZ[d]! * w]! & 0xffffff) + k;
    return raw.get_areas(j) === Recast.RC_NULL_AREA ? -1 : j;
  };
  const limit = clear * 2;
  const hasRoom = (span: number, cell: number): boolean => {
    // Out over the joined ground, as far as an edge would still be too near.
    const cost = new Map([[span, 0]]);
    const open = [[span, cell]];
    for (let n = 0; n < open.length; n++) {
      const [i, c] = open[n]!;
      const far = cost.get(i!)!;
      const go = (j: number, cj: number, more: number) => {
        if (far + more >= limit || (cost.get(j) ?? Infinity) <= far + more) return;
        cost.set(j, far + more);
        open.push([j, cj]);
      };
      for (let d = 0; d < 4; d++) {
        const j = joined(i!, c!, d);
        if (j < 0) return false;
        const cj = c! + DX[d]! + DZ[d]! * w;
        go(j, cj, 2);
        const e = (d + 3) & 3;
        const slant = joined(j, cj, e);
        if (slant >= 0) go(slant, cj + DX[e]! + DZ[e]! * w, 3);
      }
    }
    return true;
  };
  const found = new Map<number, { area: number; room: boolean }>();
  for (const t of treads) {
    const area = TREAD_AREAS[t.half]!;
    const xs = t.points.map((p) => p[0]);
    const zs = t.points.map((p) => p[1]);
    const cell = (v: number, from: number, most: number) => Math.min(most - 1, Math.max(0, Math.floor((v - from) / cs)));
    const inside = (x: number, z: number): boolean => {
      let side = 0;
      for (let p = 0; p < t.points.length; p++) {
        const [ax, az] = t.points[p]!;
        const [bx, bz] = t.points[(p + 1) % t.points.length]!;
        const s = Math.sign((bx - ax) * (z - az) - (bz - az) * (x - ax));
        if (s && side && s !== side) return false;
        side ||= s;
      }
      return true;
    };
    for (let cz = cell(Math.min(...zs), z0, h); cz <= cell(Math.max(...zs), z0, h); cz++) {
      for (let cx = cell(Math.min(...xs), x0, w); cx <= cell(Math.max(...xs), x0, w); cx++) {
        const x = x0 + (cx + 0.5) * cs;
        const z = z0 + (cz + 0.5) * cs;
        if (!inside(x, z)) continue;
        const inLane = hypot(x - t.newel[0], z - t.newel[1]) >= t.from;
        const c = cx + cz * w;
        const first = heap[cellsPtr + c]! & 0xffffff;
        const count = heap[cellsPtr + c]! >>> 24;
        for (let i = first; i < first + count; i++) {
          const y = y0 + (heap[spansPtr + i * 2]! & 0xffff) * ch;
          if (y >= t.hmin && y <= t.hmax && !found.has(i) && raw.get_areas(i) !== Recast.RC_NULL_AREA) found.set(i, { area, room: inLane && hasRoom(i, c) });
        }
      }
    }
  }
  return found;
}

/**
 * Walkable spans with less than `low.height` of room over them, and the walkable spans within `low.reach` of one
 * along the ground (a body standing beside a roof's edge has its shoulders under it), to LOW_AREA. Reads the compact
 * heightfield's cells and spans straight from the WASM heap (millions of spans on a big map: one call each would take
 * seconds), and writes only the spans it marks. Returns how many.
 */
function markLow(chf: RecastCompactHeightfield, low: LowHeadroom): number {
  const raw = chf.raw;
  const w = raw.get_width();
  const h = raw.get_height();
  const n = raw.get_spanCount();
  if (!n) return 0;
  const limit = Math.ceil(low.height / raw.get_ch());
  const cellsPtr = Raw.Module.getPointer(raw.get_cells(0)) >>> 2;
  const spansPtr = Raw.Module.getPointer(raw.get_spans(0)) >>> 2;
  const heap = Raw.Module.HEAPU32;
  // A span's clearance (rcCompactSpan: y and reg, 16 bits each; con 24 and h 8 bits), and its cell.
  const marked = new Uint8Array(n);
  const cellOf = new Int32Array(n);
  const seeds: number[] = [];
  for (let c = 0; c < w * h; c++) {
    const cell = heap[cellsPtr + c]!;
    const first = cell & 0xffffff;
    const count = cell >>> 24;
    for (let i = first; i < first + count; i++) {
      cellOf[i] = c;
      const room = heap[spansPtr + i * 2 + 1]! >>> 24;
      if (room >= limit) continue;
      if (raw.get_areas(i) === Recast.RC_NULL_AREA) continue;
      marked[i] = 1;
      seeds.push(i);
    }
  }
  if (!seeds.length) return 0;
  // Out from them over the walkable spans' connections, `reach` cells (breadth first).
  const steps = Math.round(low.reach / raw.get_cs());
  let front = seeds;
  for (let s = 0; s < steps && front.length; s++) {
    const next: number[] = [];
    for (const i of front) {
      const con = heap[spansPtr + i * 2 + 1]! & 0xffffff;
      const c = cellOf[i]!;
      const x = c % w;
      const z = (c - x) / w;
      for (let d = 0; d < 4; d++) {
        const k = (con >>> (d * 6)) & 0x3f;
        if (k === 0x3f) continue;
        const nc = x + DX[d]! + (z + DZ[d]!) * w;
        const j = (heap[cellsPtr + nc]! & 0xffffff) + k;
        if (marked[j] || raw.get_areas(j) === Recast.RC_NULL_AREA) continue;
        marked[j] = 1;
        next.push(j);
      }
    }
    front = next;
  }
  let total = 0;
  for (let i = 0; i < n; i++) {
    if (!marked[i]) continue;
    raw.set_areas(i, LOW_AREA);
    total++;
  }
  return total;
}

/**
 * generateSoloNavMesh (recast-navigation/generators) as it is, step for step, with one step of our own: after the
 * walkable area's erosion, winding flights' `treads` back where a body has room (treadSpans), low headroom to LOW_AREA
 * (`low`; none of the four: the navmesh is the generator's own), floors that go apart from the rest (`goes`) and `carve`'s
 * footprints cut out. Polygons of
 * LOW_AREA get flags 1, as walkable ones do. `deep`: ground under deep water, to DEEP_AREA (before the rest: treads, low
 * ground and floors that go keep their own areas there).
 */
export function generateSolo(
  positions: Float32Array,
  indices: Uint32Array,
  config: Partial<RecastConfig> & { offMeshConnections?: OffMesh[] },
  keepIntermediates: boolean,
  low: LowHeadroom | null,
  carve: readonly NavCarve[] = [],
  treads: readonly NavTread[] = [],
  goes: readonly NavFloor[] = [],
  deep: readonly NavCarve[] = [],
): { success: true; navMesh: NavMesh; intermediates: SoloIntermediates; low: number } | { success: false; error: string; intermediates: SoloIntermediates } {
  const buildContext = new RecastBuildContext();
  const inter: SoloIntermediates = { type: 'solo', buildContext };
  const cleanup = () => {
    if (keepIntermediates) return;
    if (inter.heightfield) freeHeightfield(inter.heightfield);
    if (inter.compactHeightfield) freeCompactHeightfield(inter.compactHeightfield);
    if (inter.contourSet) freeContourSet(inter.contourSet);
    if (inter.polyMesh) freePolyMesh(inter.polyMesh);
    if (inter.polyMeshDetail) freePolyMeshDetail(inter.polyMeshDetail);
    inter.heightfield = inter.compactHeightfield = inter.contourSet = inter.polyMesh = inter.polyMeshDetail = undefined;
  };
  const fail = (error: string) => {
    cleanup();
    return { success: false as const, error, intermediates: inter };
  };
  const verticesArray = new VerticesArray();
  verticesArray.copy(positions as unknown as number[]);
  // (The generator's own count: the indices' length.)
  const numVertices = indices.length;
  const numTriangles = indices.length / 3;
  const trianglesArray = new TrianglesArray();
  trianglesArray.copy(indices as unknown as number[]);
  const { bbMin, bbMax } = boundingBox(positions, indices);
  const report: SoloBuildReport = { triangles: numTriangles, bbMin, bbMax, grid: { width: 0, height: 0 }, spans: 0, storeys: 0, wasm: { before: recastWasmBytes(), heightfield: 0, compact: 0, done: 0 } };
  lastReport = report;
  const rcConfig = createRcConfig({ ...recastConfigDefaults, ...config });
  rcConfig.minRegionArea = rcConfig.minRegionArea * rcConfig.minRegionArea;
  rcConfig.mergeRegionArea = rcConfig.mergeRegionArea * rcConfig.mergeRegionArea;
  rcConfig.detailSampleDist = rcConfig.detailSampleDist < 0.9 ? 0 : rcConfig.cs * rcConfig.detailSampleDist;
  rcConfig.detailSampleMaxError = rcConfig.ch * rcConfig.detailSampleMaxError;
  const gridSize = calcGridSize(bbMin, bbMax, rcConfig.cs);
  rcConfig.width = gridSize.width;
  rcConfig.height = gridSize.height;
  report.grid = { width: gridSize.width, height: gridSize.height };
  if (gridSize.width * gridSize.height > MAX_NAV_CELLS) {
    const m = (a: number) => Math.round(bbMax[a]! - bbMin[a]!);
    verticesArray.destroy();
    trianglesArray.destroy();
    return fail(`the navmesh would be ${m(0)} × ${m(2)} m (${gridSize.width} × ${gridSize.height} cells), past the ${MAX_NAV_CELLS / 1e6} M cells one navmesh takes`);
  }
  const heightfield = allocHeightfield();
  inter.heightfield = heightfield;
  if (!createHeightfield(buildContext, heightfield, rcConfig.width, rcConfig.height, bbMin, bbMax, rcConfig.cs, rcConfig.ch)) return fail('Could not create heightfield');
  const triangleAreasArray = new TriangleAreasArray();
  triangleAreasArray.resize(numTriangles);
  markWalkableTriangles(buildContext, rcConfig.walkableSlopeAngle, verticesArray, numVertices, trianglesArray, numTriangles, triangleAreasArray);
  if (!rasterizeTriangles(buildContext, verticesArray, numVertices, trianglesArray, triangleAreasArray, numTriangles, heightfield, rcConfig.walkableClimb)) return fail('Could not rasterize triangles');
  report.wasm.heightfield = recastWasmBytes();
  triangleAreasArray.destroy();
  verticesArray.destroy();
  trianglesArray.destroy();
  filterLowHangingWalkableObstacles(buildContext, rcConfig.walkableClimb, heightfield);
  filterLedgeSpans(buildContext, rcConfig.walkableHeight, rcConfig.walkableClimb, heightfield);
  filterWalkableLowHeightSpans(buildContext, rcConfig.walkableHeight, heightfield);
  const chf = allocCompactHeightfield();
  inter.compactHeightfield = chf;
  if (!buildCompactHeightfield(buildContext, rcConfig.walkableHeight, rcConfig.walkableClimb, heightfield, chf)) return fail('Failed to build compact data');
  report.wasm.compact = recastWasmBytes();
  report.spans = chf.raw.get_spanCount();
  // (The heightfield is done with once the compact one is made: freed now, kept or not, so the two never sit in
  // Recast's memory beside the contours and polygons: the build's peak on a big map, fix 1 of
  // docs/perf/2026-11-29-mapmaker-stjasper.md.)
  freeHeightfield(heightfield);
  inter.heightfield = undefined;
  const onTreads = treads.length ? treadSpans(chf, treads, TREAD_CLEARANCE) : null;
  if (!erodeWalkableArea(buildContext, rcConfig.walkableRadius, chf)) return fail('Failed to erode walkable area');
  const mark = (c: NavCarve, area: number) => {
    const verts = new VerticesArray();
    verts.copy(c.points.flatMap(([x, z]) => [x, 0, z]));
    markConvexPolyArea(buildContext, verts, c.points.length, c.hmin, c.hmax, area, chf);
    verts.destroy();
  };
  for (const c of deep) mark(c, DEEP_AREA);
  onTreads?.forEach(({ area, room }, i) => {
    if (room || chf.raw.get_areas(i) !== Recast.RC_NULL_AREA) chf.raw.set_areas(i, area);
  });
  const lowSpans = low ? markLow(chf, low) : 0;
  if (goes.length) {
    const wasLow: number[] = [];
    if (lowSpans) for (let i = 0; i < chf.raw.get_spanCount(); i++) if (chf.raw.get_areas(i) === LOW_AREA) wasLow.push(i);
    for (const c of goes) mark(c, GOES_AREAS[c.turn % GOES_AREAS.length]!);
    for (const i of wasLow) {
      const turn = GOES_AREAS.findIndex((a) => a === chf.raw.get_areas(i));
      if (turn >= 0) chf.raw.set_areas(i, GOES_LOW_AREAS[turn]!);
    }
  }
  for (const c of carve) mark(c, Recast.RC_NULL_AREA);
  if (!buildDistanceField(buildContext, chf)) return fail('Failed to build distance field');
  if (!buildRegions(buildContext, chf, rcConfig.borderSize, rcConfig.minRegionArea, rcConfig.mergeRegionArea)) return fail('Failed to build regions');
  const contourSet = allocContourSet();
  inter.contourSet = contourSet;
  if (!buildContours(buildContext, chf, rcConfig.maxSimplificationError, rcConfig.maxEdgeLen, contourSet, Recast.RC_CONTOUR_TESS_WALL_EDGES)) return fail('Failed to create contours');
  const polyMesh = allocPolyMesh();
  inter.polyMesh = polyMesh;
  if (!buildPolyMesh(buildContext, contourSet, rcConfig.maxVertsPerPoly, polyMesh)) return fail('Failed to triangulate contours');
  const polyMeshDetail = allocPolyMeshDetail();
  inter.polyMeshDetail = polyMeshDetail;
  if (!buildPolyMeshDetail(buildContext, polyMesh, chf, rcConfig.detailSampleDist, rcConfig.detailSampleMaxError, polyMeshDetail)) return fail('Failed to build detail mesh');
  report.storeys = ownStoreyHeights(chf, polyMesh, polyMeshDetail);
  // (Only the polygon and detail meshes are kept: a build with links makes Detour's data again from them, nav/index.ts withLinks.)
  freeCompactHeightfield(chf);
  inter.compactHeightfield = undefined;
  freeContourSet(contourSet);
  inter.contourSet = undefined;
  for (let i = 0; i < polyMesh.npolys(); i++) {
    if (polyMesh.areas(i) === Recast.RC_WALKABLE_AREA || [...TREAD_AREAS, ...GOES_AREAS].some((t) => t === polyMesh.areas(i))) polyMesh.setAreas(i, 0);
    else if (GOES_LOW_AREAS.some((t) => t === polyMesh.areas(i))) polyMesh.setAreas(i, LOW_AREA);
    const a = polyMesh.areas(i);
    if (a === 0 || a === LOW_AREA || a === DEEP_AREA) polyMesh.setFlags(i, 1);
  }
  const params = new NavMeshCreateParams();
  params.setPolyMeshCreateParams(polyMesh);
  params.setPolyMeshDetailCreateParams(polyMeshDetail);
  params.setWalkableHeight(rcConfig.walkableHeight * rcConfig.ch);
  params.setWalkableRadius(rcConfig.walkableRadius * rcConfig.cs);
  params.setWalkableClimb(rcConfig.walkableClimb * rcConfig.ch);
  params.setCellSize(rcConfig.cs);
  params.setCellHeight(rcConfig.ch);
  params.setBuildBvTree(true);
  if (config.offMeshConnections) params.setOffMeshConnections(config.offMeshConnections);
  const created = createNavMeshData(params);
  if (!created.success) return fail('Failed to create Detour navmesh data');
  cleanup();
  report.wasm.done = recastWasmBytes();
  const navMesh = new NavMesh();
  if (!navMesh.initSolo(created.navMeshData)) {
    created.navMeshData.destroy();
    return { success: false, error: 'Failed to initialize solo NavMesh', intermediates: inter };
  }
  return { success: true, navMesh, intermediates: inter, low: lowSpans };
}
