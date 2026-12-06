/**
 * Buildings made of parts (MapMaker phase 1, docs/MAPMAKER_BUILD_TOOL.md; map format v60): the 4 m bay grid and the
 * derive step. A building is a set piece whose definition carries `building` (schema BuildingData: per storey its floor
 * bays, the edges a player chose, its stairs; the roof kind). Everything else is derived here, per building, never per
 * map: the outline walls, the openings cut in them (edge styles, content/tiles/edges.json, as block doorways:
 * map/blockDoorways.ts), the doors hung in doorways, the floor slabs (stairwells left open), the flat roof with its
 * parapet, the stairs, and the piece's footprint and ports. `deriveBuilding` writes them as ordinary set-piece parts, so
 * expandSetPieces, geometry, collision, navigation and the server see blocks and doors as they always have, and a
 * reader that knows only `parts` plays a v60 map.
 *
 * Frames: a bay is half an 8 m cell. Bay (bx, by) of a building's own frame spans x 4·bx − 4 … 4·bx and z 4·by − 4 …
 * 4·by metres from its anchor cell's centre (so bays (0, 0) … (1, 1) are the anchor cell), on storey z (its floor at
 * 4·z m above the placement's level). North is +y (+z on the map), east +x, as for cells (SIDE_DIRS).
 *
 * Phase 1 draws plain corners (walls meet without overlapping: walls along z stop at walls along x), a flat roof with a
 * parapet (decision 4a; every other roof kind is drawn flat until phase 2), open stairwells and straight flights (L, U,
 * spiral and ramp drawn straight until phase 2's fitted stairs), and windows unglazed.
 */
import { SIDE_DIRS, type Side } from '../map/catalog.ts';
import { edgeSegments, edgeTrimBoxes } from '../map/edgeShapes.ts';
import type { BuildingData, BuildingEdge, BuildingEdgeStyle, BuildingStorey, SetPieceDefinition, SetPiecePart, SetPiecePort } from '../map/schema.ts';

/** A bay's size (m): half a cell. */
export const BAY = 4;
/** A storey's height (m): one level. */
export const STOREY = 4;
/** Wall thickness (m): the kit's (WALL_THICKNESS). */
export const BUILD_WALL = 0.5;
/** Floor and roof slab thickness (m): the kit's floorThickness. */
export const BUILD_SLAB = 0.5;
/** The flat roof's parapet: its height over the roof and its thickness. */
export const PARAPET = { height: 1, thickness: 0.3 } as const;
/** A straight flight: its treads (16 × 0.25 m: under the 0.3 m a player steps up), its width. */
export const STAIR = { steps: 16, width: 3 } as const;

export type Bay = readonly [number, number];
export const bayKey = (x: number, y: number): string => `${x},${y}`;
export const parseBay = (k: string): [number, number] => k.split(',').map(Number) as [number, number];
export const OPPOSITE: Record<Side, Side> = { N: 'S', E: 'W', S: 'N', W: 'E' };
const SIDES: readonly Side[] = ['N', 'E', 'S', 'W'];

// ---------------------------------------------------------------- the bay grid on the map

/** The map bay a point (metres) is in: bay B spans 4B − 4 … 4B (cell c is bays 2c and 2c + 1). */
export const mapBayAt = (x: number, z: number): [number, number] => [Math.floor(x / BAY) + 1, Math.floor(z / BAY) + 1];
/** A map bay's centre (metres). */
export const mapBayCentre = (bx: number, by: number): [number, number] => [bx * BAY - BAY / 2, by * BAY - BAY / 2];
/** The cell a map bay is in. */
export const bayCell = (bx: number, by: number): [number, number] => [Math.floor(bx / 2), Math.floor(by / 2)];

/** The nearest bay edge to a point (metres): the bay it is in and its side nearest the point. */
export function mapBayEdgeAt(x: number, z: number): { bay: [number, number]; side: Side; along: number } {
  const bay = mapBayAt(x, z);
  const [cx, cz] = mapBayCentre(bay[0], bay[1]);
  const dx = x - cx;
  const dz = z - cz;
  const side: Side = Math.abs(dx) > Math.abs(dz) ? (dx > 0 ? 'E' : 'W') : dz > 0 ? 'N' : 'S';
  // How far along the edge from its middle (−2 … 2), east or north positive.
  const along = side === 'N' || side === 'S' ? dx : dz;
  return { bay, side, along };
}

/** The nearest bay corner to a point (metres), as a map bay whose south-west corner it is. */
export const mapBayCornerAt = (x: number, z: number): [number, number] => [Math.round(x / BAY) + 1, Math.round(z / BAY) + 1];

// ---------------------------------------------------------------- edges

/**
 * A bay edge as a line on the grid, whichever bay names it: `h` runs east-west between bay rows y − 1 and y (the N side
 * of (x, y − 1), the S side of (x, y)); `v` runs north-south between bay columns x − 1 and x.
 */
export interface GridEdge {
  o: 'h' | 'v';
  x: number;
  y: number;
}
export const gridEdgeOf = (bx: number, by: number, side: Side): GridEdge =>
  side === 'N' ? { o: 'h', x: bx, y: by + 1 } : side === 'S' ? { o: 'h', x: bx, y: by } : side === 'E' ? { o: 'v', x: bx + 1, y: by } : { o: 'v', x: bx, y: by };
export const gridEdgeKey = (e: GridEdge): string => `${e.o}${e.x},${e.y}`;
/** A grid edge from its key (gridEdgeKey). */
export function parseGridEdgeKey(k: string): GridEdge {
  const [x, y] = k.slice(1).split(',').map(Number) as [number, number];
  return { o: k[0] as 'h' | 'v', x, y };
}
/** The two bays an edge is between: [the one whose N or E side it is, the one whose S or W side it is]. */
export const gridEdgeBays = (e: GridEdge): [[number, number, Side], [number, number, Side]] =>
  e.o === 'h' ? [[e.x, e.y - 1, 'N'], [e.x, e.y, 'S']] : [[e.x - 1, e.y, 'E'], [e.x, e.y, 'W']];

/** A stored edge key ("bx,by:S") as a grid edge. */
export function parseEdgeKey(k: string): GridEdge {
  const [b, s] = k.split(':') as [string, Side];
  const [x, y] = parseBay(b);
  return gridEdgeOf(x, y, s);
}

/**
 * The key a building stores an edge under, given its bays on that storey: the bay inside; between two of its bays, the
 * one whose N or E side it is. Null when neither bay is the building's.
 */
export function canonicalEdgeKey(bays: ReadonlySet<string>, e: GridEdge): string | null {
  const [a, b] = gridEdgeBays(e);
  const inA = bays.has(bayKey(a[0], a[1]));
  const inB = bays.has(bayKey(b[0], b[1]));
  if (inA) return `${bayKey(a[0], a[1])}:${a[2]}`;
  if (inB) return `${bayKey(b[0], b[1])}:${b[2]}`;
  return null;
}

/** An edge's style and anchor, whichever way it is stored. */
export const edgeStyleOf = (e: BuildingEdge): { style: BuildingEdgeStyle; corner: boolean } => (typeof e === 'string' ? { style: e, corner: false } : { style: e.style, corner: true });

/** The edges re-keyed for the storey's bays as they are now (after bays are added or taken out): edges no bay touches go. */
export function rekeyEdges(bays: ReadonlySet<string>, edges: Readonly<Record<string, BuildingEdge>> | undefined): Record<string, BuildingEdge> {
  const out: Record<string, BuildingEdge> = {};
  for (const [k, v] of Object.entries(edges ?? {})) {
    const key = canonicalEdgeKey(bays, parseEdgeKey(k));
    if (key) out[key] = v;
  }
  return sortRecord(out);
}

export function sortRecord<V>(r: Record<string, V>): Record<string, V> {
  return Object.fromEntries(Object.entries(r).sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0)));
}

/** Whether an edge is on the storey's outline (one side inside the building). */
export function isOutline(bays: ReadonlySet<string>, e: GridEdge): boolean {
  const [a, b] = gridEdgeBays(e);
  return bays.has(bayKey(a[0], a[1])) !== bays.has(bayKey(b[0], b[1]));
}

/**
 * What stands on an edge of a storey: its stored choice, else (derived) a wall on the outline and nothing between two
 * of the building's bays. `none`: no wall (open plan, or an outline edge left open).
 */
export function edgeAt(storey: Pick<BuildingStorey, 'edges'>, bays: ReadonlySet<string>, e: GridEdge): { style: BuildingEdgeStyle | 'none'; corner: boolean; stored: boolean } {
  const key = canonicalEdgeKey(bays, e);
  if (!key) return { style: 'none', corner: false, stored: false };
  const v = storey.edges?.[key];
  if (v !== undefined) {
    const s = edgeStyleOf(v);
    return { style: s.style === 'open' ? 'none' : s.style, corner: s.corner, stored: true };
  }
  return { style: isOutline(bays, e) ? 'wall' : 'none', corner: false, stored: false };
}

/** The next edge along the same line (east for `h`, north for `v`): where a corner-anchored opening's other half is. */
export const nextAlong = (e: GridEdge): GridEdge => (e.o === 'h' ? { o: 'h', x: e.x + 1, y: e.y } : { o: 'v', x: e.x, y: e.y + 1 });
export const prevAlong = (e: GridEdge): GridEdge => (e.o === 'h' ? { o: 'h', x: e.x - 1, y: e.y } : { o: 'v', x: e.x, y: e.y - 1 });

/** Which side of a grid edge is inside: +1 (the N/E bay's side, i.e. toward −y/−x... the first bay), −1 the second, 0 both. */
export function insideOf(bays: ReadonlySet<string>, e: GridEdge): 1 | -1 | 0 {
  const [a, b] = gridEdgeBays(e);
  const inA = bays.has(bayKey(a[0], a[1]));
  const inB = bays.has(bayKey(b[0], b[1]));
  return inA && inB ? 0 : inA ? 1 : -1;
}

/** How wide an edge style's opening is laid out on a side `half` m each way: false when its fixed pieces don't fit. */
export function styleFits(style: BuildingEdgeStyle, half: number): boolean {
  if (style === 'open' || style === 'wall') return true;
  // Pieces laid out from a side's ends ("-half", "half") come out back to front when the opening is wider than the side.
  return edgeSegments(style, half, STOREY).every(([u0, u1]) => u1 - u0 > -1e-6);
}

/**
 * Why an opening can't go on an edge (null: it can): the edge must have a wall (an outline edge, or an inner wall);
 * corner-anchored, the next edge along must be a wall of the same kind; the style must fit the length it gets.
 */
export function openingRefusal(storey: BuildingStorey, e: GridEdge, style: BuildingEdgeStyle, corner: boolean, buildsWall = false): string | null {
  const bays = new Set(storey.bays);
  const here = edgeAt(storey, bays, e);
  if (!canonicalEdgeKey(bays, e)) return 'Openings go in a building’s walls: draw a Room or Floor first';
  // (The Build tool's Opening builds the wall with it where an edge inside the building has none: `buildsWall`.)
  if (here.style === 'none' && !isOutline(bays, e) && !buildsWall) return 'No wall here: draw a Wall first, then the opening in it';
  if (corner) {
    const n = nextAlong(e);
    const there = edgeAt(storey, bays, n);
    if (!canonicalEdgeKey(bays, n) || insideOf(bays, n) !== insideOf(bays, e) || (there.style === 'none' && !isOutline(bays, n) && !buildsWall)) return 'At a corner the wall must go on past it: this one ends here';
  }
  if (!styleFits(style, corner ? BAY : BAY / 2)) return corner ? 'Too wide for two bays of wall' : 'Too wide for one bay: put it at a bay corner (it then spans two bays)';
  return null;
}

// ---------------------------------------------------------------- derive

/** A stair's bays on its bottom storey: its bottom bay and (straight flights and ramps) the next one in its direction. */
export function stairBays(s: { kind: string; bay: string; dir: Side }): [number, number][] {
  const [x, y] = parseBay(s.bay);
  if (s.kind === 'ladder') return [[x, y]];
  const [dx, dy] = SIDE_DIRS[s.dir];
  return [
    [x, y],
    [x + dx, y + dy],
  ];
}

/** Where a building's storey is open over a stair below it (the stairwell): bay keys per storey z. */
export function stairwells(b: Pick<BuildingData, 'storeys'>): Map<number, Set<string>> {
  const out = new Map<number, Set<string>>();
  for (const st of b.storeys)
    for (const s of st.stairs ?? [])
      for (let k = 1; k <= (s.storeys ?? 1); k++) {
        const set = out.get(st.z + k) ?? new Set<string>();
        for (const [x, y] of stairBays(s)) set.add(bayKey(x, y));
        out.set(st.z + k, set);
      }
  return out;
}

/** Bays merged into rectangles, row by row (fewer slabs): [x0, y0, x1, y1] inclusive. */
export function bayRects(bays: Iterable<string>): [number, number, number, number][] {
  const left = new Set(bays);
  const sorted = [...left].map(parseBay).sort((a, b) => a[1] - b[1] || a[0] - b[0]);
  const out: [number, number, number, number][] = [];
  for (const [x, y] of sorted) {
    if (!left.has(bayKey(x, y))) continue;
    let x1 = x;
    while (left.has(bayKey(x1 + 1, y))) x1++;
    let y1 = y;
    const rowFull = (yy: number) => {
      for (let xx = x; xx <= x1; xx++) if (!left.has(bayKey(xx, yy))) return false;
      return true;
    };
    while (rowFull(y1 + 1)) y1++;
    for (let yy = y; yy <= y1; yy++) for (let xx = x; xx <= x1; xx++) left.delete(bayKey(xx, yy));
    out.push([x, y, x1, y1]);
  }
  return out;
}

const r3 = (v: number) => Math.round(v * 1000) / 1000 + 0;
type BlockPart = Extract<SetPiecePart, { kind: 'block' }>;
type DoorPart = Extract<SetPiecePart, { kind: 'door' }>;
const block = (x: number, y: number, z: number, w: number, h: number, d: number, role: 'stone' | 'floor' | 'roof', extra: Partial<BlockPart> = {}): BlockPart =>
  ({
    kind: 'block',
    position: [r3(x), r3(y), r3(z)],
    size: [r3(w), r3(h), r3(d)],
    yaw: 0,
    material: { role },
    tint: null,
    behaviour: 'solid',
    trigger: 'step',
    delaySeconds: 0.8,
    respawnSeconds: 8,
    health: 120,
    ...extra,
  }) as BlockPart;

/** A wall run in plan: along x (`h`) or z (`v`), from a to b along it, its thickness from c0 to c1 across it. */
/** How far an opening's trim stands out from its wall's faces, at most (m): a wall stopping that near is across it. */
const TRIM_PROUD = 0.2;

interface Run {
  o: 'h' | 'v';
  a: number;
  b: number;
  c0: number;
  c1: number;
  /** Its opening (none: a plain wall): style, and its middle along the run. */
  opening?: { style: BuildingEdgeStyle; at: number; half: number };
  /** Where its block is split (the opening's block between, plain blocks either side): its trim would run into a wall across. */
  split?: [number, number];
  /** Bottom and height (m, from the placement's level). */
  y: number;
  h: number;
}

/** An opening's trim pieces along its run (frames, the ring as turned): each one's middle and reach either side of it, from the opening's middle. */
function trimReaches(style: BuildingEdgeStyle, half: number, h: number, wall: number): { mid: number; reach: number }[] {
  if (style === 'open') return [];
  // (The pieces as the wall's block draws them: map/blockDoorways.ts, its own thickness.)
  return edgeTrimBoxes(style, half, h, true, 'all', { wall, bare: true, frames: 'both' }).map((p) => {
    const t = p.tilt ?? 0;
    return { mid: (p.u0 + p.u1) / 2, reach: ((p.u1 - p.u0) / 2) * Math.abs(Math.cos(t)) + ((p.y1 - p.y0) / 2) * Math.abs(Math.sin(t)) };
  });
}

/**
 * Where along the stretch a..b (between the faces of the walls across its run) an opening goes: where it is, or moved
 * just far enough for its trim to stay in the stretch; in the stretch's middle when the stretch is too short for it
 * (the run's block is then split where its trim meets those walls: below).
 */
function fitAlong(o: { style: BuildingEdgeStyle; at: number; half: number }, a: number, b: number, h: number, wall: number): number {
  if (o.style === 'open') return o.at;
  let reach = 0;
  for (const p of trimReaches(o.style, o.half, h, wall)) reach = Math.max(reach, Math.abs(p.mid) + p.reach);
  return 2 * reach <= b - a ? Math.min(Math.max(o.at, a + reach), b - reach) : (a + b) / 2;
}

/** Edge styles whose opening is a doorway a door hangs in (a door part is added in it). */
const DOOR_LEAF: Partial<Record<BuildingEdgeStyle, 'arched' | undefined>> = { door: undefined, door_arched: 'arched' };
/** Openings a body passes through: the building's ports (`door` for doorways, `opening` for the rest). */
const PORT_KIND: Partial<Record<BuildingEdgeStyle | 'none', 'door' | 'opening'>> = {
  door: 'door',
  door_arched: 'door',
  door_room: 'door',
  wide: 'opening',
  arch: 'opening',
  arch_segmental: 'opening',
  arch_round: 'opening',
  arch_twin: 'opening',
  arch_grand: 'opening',
  gate_arch: 'opening',
  broken: 'opening',
  none: 'opening',
};

/** What deriveBuilding makes: the piece's parts, footprint and ports. */
export interface DerivedBuilding {
  parts: SetPiecePart[];
  footprint: SetPieceDefinition['footprint'];
  ports: SetPiecePort[];
}

/**
 * Derive a building's parts, footprint and ports from its stored choices (pure, deterministic, per building). Parts:
 * floor slabs (bays merged into rectangles; stairwells left open), walls on every edge that has one (a block each; an
 * opening is the block's doorway in that style), doors in doorways, the roof slab over every bay with no storey above
 * and its parapet, the stairs' treads (or a ladder).
 */
export function deriveBuilding(b: BuildingData, leave?: ReadonlyMap<number, ReadonlySet<string>>): DerivedBuilding {
  const parts: SetPiecePart[] = [];
  const wells = stairwells(b);
  const byZ = new Map(b.storeys.map((s) => [s.z, s] as const));
  const baysOf = (z: number) => new Set(byZ.get(z)?.bays ?? []);
  const ports = new Map<string, SetPiecePort>();
  const T = BUILD_WALL;

  for (const st of [...b.storeys].sort((p, q) => p.z - q.z)) {
    const bays = new Set(st.bays);
    if (!bays.size) continue;
    const left = leave?.get(st.z);
    const y0 = st.z * STOREY;
    const above = baysOf(st.z + 1);
    // (v62, free building) the storey above's bays with no floor: no slab of theirs over this storey there.
    const aboveBare = new Set(byZ.get(st.z + 1)?.noFloor ?? []);
    const aboveFloored = (k: string) => above.has(k) && !aboveBare.has(k);
    // Floors: every bay but the stairwells over a stair below and the bays whose floor is taken out (v62).
    const well = wells.get(st.z) ?? new Set<string>();
    const bare = new Set(st.noFloor ?? []);
    for (const [x0, yy0, x1, yy1] of bayRects([...bays].filter((k) => !well.has(k) && !bare.has(k)))) {
      const w = (x1 - x0 + 1) * BAY;
      const d = (yy1 - yy0 + 1) * BAY;
      parts.push(block((x0 - 1) * BAY + w / 2, y0 - BUILD_SLAB, (yy0 - 1) * BAY + d / 2, w, BUILD_SLAB, d, 'floor'));
    }
    // Walls stop under a slab (the storey above's floor, or the roof): never two faces on one plane.
    // Roofed: the bays of the rooms (bays joined with no wall between) that have a wall or opening round them; a
    // Floor's terrace, open all round, has none.
    // (v62) Ceilings per bay: a room's (its floored bays), the ones put there by hand, less the ones taken out.
    const covered = ceilingBays(st, bays, b.roof !== 'none');
    const slabOver = (k: string) => (aboveFloored(k) ? !(wells.get(st.z + 1)?.has(k) ?? false) : covered.has(k));
    // Every grid edge round or between this storey's bays, once.
    const edges = new Map<string, GridEdge>();
    for (const k of bays) {
      const [x, y] = parseBay(k);
      for (const s of SIDES) {
        const e = gridEdgeOf(x, y, s);
        edges.set(gridEdgeKey(e), e);
      }
    }
    const runs: Run[] = [];
    const taken = new Set<string>();
    const sortedEdges = [...edges.values()].sort((p, q) => (p.o === q.o ? p.y - q.y || p.x - q.x : p.o === 'h' ? -1 : 1));
    for (const e of sortedEdges) {
      const gk = gridEdgeKey(e);
      if (taken.has(gk)) continue;
      const here = edgeAt(st, bays, e);
      if (here.style === 'none') continue;
      // An outline wall another building draws on the same line (editor/buildingJoins.ts): drawn once, by that one.
      if (left?.has(gk)) continue;
      const side = insideOf(bays, e);
      let span = [e, e];
      let opening: Run['opening'];
      if (here.style !== 'wall') {
        // A corner-anchored opening takes the next edge along too (its other half), when that is a wall of the same kind.
        const half = here.corner ? BAY : BAY / 2;
        const n = nextAlong(e);
        const ok = here.corner ? !openingRefusal(st, e, here.style, true) : styleFits(here.style, half);
        if (ok && here.corner) {
          span = [e, n];
          taken.add(gridEdgeKey(n));
        }
        if (ok) opening = { style: here.style, at: 0, half };
      }
      taken.add(gk);
      const [first, last] = span as [GridEdge, GridEdge];
      // Along: metres of the run's ends; across: the line, the wall inside the outline (or centred between two bays).
      const line = (first.o === 'h' ? first.y : first.x) * BAY - BAY;
      const a = ((first.o === 'h' ? first.x : first.y) - 1) * BAY;
      const bEnd = (last.o === 'h' ? last.x : last.y) * BAY;
      // Inside is the first bay's side (toward −) when side = 1, the second's (toward +) when −1.
      const [c0, c1] = side === 1 ? [line - T, line] : side === -1 ? [line, line + T] : [line - T / 2, line + T / 2];
      if (opening) opening.at = (a + bEnd) / 2;
      // Its height: up to the slab over it (either bay's), else the full storey.
      const [ba, bb] = gridEdgeBays(first);
      const [ba2, bb2] = gridEdgeBays(last);
      const under = [ba, bb, ba2, bb2].filter(([x, y]) => bays.has(bayKey(x, y))).some(([x, y]) => slabOver(bayKey(x, y)));
      runs.push({ o: first.o, a, b: bEnd, c0, c1, y: y0, h: under ? STOREY - BUILD_SLAB : STOREY, ...(opening ? { opening } : {}) });
      // Ports: the outline's passable openings (and edges left open), at the cell and level they lead out of.
      if (side !== 0) {
        const kind = PORT_KIND[opening ? opening.style : here.style];
        if (kind) {
          for (const g of span) {
            const [inBay] = gridEdgeBays(g).filter(([x, y]) => bays.has(bayKey(x, y)));
            if (!inBay) continue;
            const cell: [number, number] = [Math.floor(inBay[0] / 2), Math.floor(inBay[1] / 2)];
            const key = `${cell.join()},${st.z}:${inBay[2]}`;
            const prev = ports.get(key);
            if (!prev || (prev.kind === 'opening' && kind === 'door')) ports.set(key, { side: inBay[2], cell, level: st.z, kind });
          }
        }
      }
    }
    // Plain corners: a wall along z stops where a wall along x is (its ends cut back to that wall's face).
    const hRuns = runs.filter((r) => r.o === 'h');
    // (Which ends were cut back: each now meets a wall across.)
    const cut = new Map<Run, { a: boolean; b: boolean }>();
    for (const r of runs) {
      if (r.o !== 'v') continue;
      const [a0, b0] = [r.a, r.b];
      for (const h of hRuns) {
        // In plan, the h run covers x a..b, z c0..c1; the v run covers x c0..c1, z a..b.
        if (!(h.a < r.c1 - 1e-6 && h.b > r.c0 + 1e-6)) continue;
        if (h.c0 <= r.a + 1e-6 && h.c1 > r.a + 1e-6) r.a = Math.max(r.a, h.c1);
        if (h.c1 >= r.b - 1e-6 && h.c0 < r.b - 1e-6) r.b = Math.min(r.b, h.c0);
      }
      if (r.a > a0 || r.b < b0) cut.set(r, { a: r.a > a0, b: r.b < b0 });
    }
    // An opening moves off any wall across its run, as little as it takes: centred on the bay edge, an arch as wide as
    // most of the bay ran into that wall (its jamb gone, its ring standing out over the crossing wall's face, the
    // crossing wall's door trim showing in the opening), and a door by an outline corner put its frame into the wall
    // round the corner. A wall across is one that meets the run's line (or stops at its face, where the opening's trim
    // stands out); the opening keeps to the stretch between those walls' faces: as far in as its own pieces reach
    // (frames, the ring as turned), else in the middle of that stretch.
    for (const r of runs) {
      if (!r.opening) continue;
      let lo = r.a;
      let hi = r.b;
      for (const p of runs) {
        if (p.o === r.o || !(p.a < r.c1 + TRIM_PROUD && p.b > r.c0 - TRIM_PROUD)) continue;
        if (!(p.c1 > lo + 1e-6 && p.c0 < hi - 1e-6)) continue;
        if (r.opening.at >= (p.c0 + p.c1) / 2) lo = Math.max(lo, p.c1);
        else hi = Math.min(hi, p.c0);
      }
      if (cut.has(r) || lo > r.a || hi < r.b) {
        r.opening.at = r3(fitAlong(r.opening, lo, hi, r.h, r.c1 - r.c0));
      }
      // Where it still doesn't fit (an arch wider than the stretch between two walls across it), its block stops short
      // of the trim that would run into a wall across: the run is split there into plain blocks either side, and a
      // block draws only the trim whose middle is on it (map/blockDoorways.ts), so the ring ends at that wall's face
      // instead of standing out over it.
      const ends = cut.get(r);
      const atLo = lo > r.a || !!ends?.a;
      const atHi = hi < r.b || !!ends?.b;
      let cutLo = r.a;
      let cutHi = r.b;
      for (const p of trimReaches(r.opening.style, r.opening.half, r.h, r.c1 - r.c0)) {
        const m = r.opening.at + p.mid;
        if (atLo && m - p.reach < lo - 1e-3 && m < r.opening.at) cutLo = Math.max(cutLo, Math.min(m + 0.01, r.opening.at));
        if (atHi && m + p.reach > hi + 1e-3 && m > r.opening.at) cutHi = Math.min(cutHi, Math.max(m - 0.01, r.opening.at));
      }
      // (On a 2 mm grid, so the blocks' middles and sizes come out whole millimetres and meet with no seam.)
      if (cutLo > r.a || cutHi < r.b) r.split = [Math.ceil(cutLo * 500 - 1e-6) / 500, Math.floor(cutHi * 500 + 1e-6) / 500];
    }
    for (const r of runs) {
      const len = r.b - r.a;
      if (len <= 1e-6) continue;
      const mid = (r.a + r.b) / 2;
      const across = (r.c0 + r.c1) / 2;
      const thick = r.c1 - r.c0;
      const [px, pz, w, d] = r.o === 'h' ? [mid, across, len, thick] : [across, mid, thick, len];
      const opening = r.opening;
      const [s0, s1] = r.split ?? [r.a, r.b];
      const piece = (u0: number, u1: number, extra: Partial<BlockPart> = {}) => {
        const m = (u0 + u1) / 2;
        const [x, z, bw, bd] = r.o === 'h' ? [m, across, u1 - u0, thick] : [across, m, thick, u1 - u0];
        parts.push(block(x, r.y, z, bw, r.h, bd, 'stone', extra));
        return m;
      };
      if (s0 > r.a + 1e-6) piece(r.a, s0);
      const m = r.split ? (s0 + s1) / 2 : mid;
      // A block's doorway is laid out along its long side from the block's middle (blockRun): + east for h, + north for v.
      const doorways = opening ? [{ style: opening.style, at: r3(opening.at - m), half: opening.half }] : undefined;
      if (r.split) piece(s0, s1, doorways ? { doorways } as Partial<BlockPart> : {});
      else parts.push(block(px, r.y, pz, w, r.h, d, 'stone', doorways ? { doorways } as Partial<BlockPart> : {}));
      if (s1 < r.b - 1e-6) piece(s1, r.b);
      if (opening && opening.style in DOOR_LEAF) {
        const [dx, dz] = r.o === 'h' ? [opening.at, across] : [across, opening.at];
        const style = DOOR_LEAF[opening.style];
        const door = { kind: 'door', position: [r3(dx), r3(r.y), r3(dz)], yaw: r.o === 'h' ? 0 : Math.PI / 2, startOpen: false, locked: false, auto: true, ...(style ? { style } : {}) } as DoorPart;
        parts.push(door);
      }
    }
    // The roof: a slab over every bay with no storey above, and (flat) its parapet round the storey's outline there.
    const roof = [...bays].filter((k) => !aboveFloored(k) && covered.has(k));
    if (roof.length) {
      const top = y0 + STOREY;
      for (const [x0, yy0, x1, yy1] of bayRects(roof)) {
        const w = (x1 - x0 + 1) * BAY;
        const d = (yy1 - yy0 + 1) * BAY;
        parts.push(block((x0 - 1) * BAY + w / 2, top - BUILD_SLAB, (yy0 - 1) * BAY + d / 2, w, BUILD_SLAB, d, 'roof'));
      }
      // (A ceiling put on a building whose roof is None is a plain slab: no parapet.)
      if (b.roof !== 'none') parts.push(...parapets(roof, above, top, left));
    }
    // Stairs from this storey.
    for (const s of st.stairs ?? []) parts.push(...stairParts(s, y0));
  }
  // (v61) Its props and lights (docs/STRUCTURE_DESIGNER.md section 7): already in the parts' frame, y from the datum;
  // appended after the derived parts, so every copy has them and a parts-only reader plays them.
  for (const t of b.things ?? []) parts.push(structuredClone(t) as SetPiecePart);
  const cells = new Map<string, [number, number]>();
  for (const st of b.storeys) for (const k of st.bays) {
    const [x, y] = parseBay(k);
    const c: [number, number] = [Math.floor(x / 2), Math.floor(y / 2)];
    cells.set(c.join(), c);
  }
  const zs = b.storeys.filter((s) => s.bays.length).map((s) => s.z);
  return {
    parts,
    // (The roof's parapet stands on the level above the top storey: the levels reach it. The cells claimed on the map
    // are the storeys' own, setPieceFootprint.)
    footprint: { cells: [...cells.values()].sort((p, q) => p[1] - q[1] || p[0] - q[0]), levels: [Math.min(...zs), Math.max(...zs) + (b.roof === 'none' ? 0 : 1)] },
    ports: [...ports.values()].sort((p, q) => p.level - q.level || p.cell[1] - q.cell[1] || p.cell[0] - q.cell[0] || p.side.localeCompare(q.side)),
  };
}

/**
 * The bays with a ceiling over them on a storey (v62, free building; docs/STRUCTURE_DESIGNER.md section 16): a room's
 * bays as the roof rule covers them (`rooms`: the building's roof isn't None), except bays with no floor (a wall or a
 * ceiling standing on open ground); then the bays given a ceiling by hand, less the ones whose ceiling is taken out.
 * Under the storey above's floor the ceiling is that floor; elsewhere it is the roof slab.
 */
export function ceilingBays(st: Pick<BuildingStorey, 'edges' | 'noFloor' | 'ceiling' | 'noCeiling'>, bays: ReadonlySet<string>, rooms = true): Set<string> {
  const out = rooms ? enclosedBays(st, bays) : new Set<string>();
  for (const k of st.noFloor ?? []) out.delete(k);
  for (const k of st.ceiling ?? []) if (bays.has(k)) out.add(k);
  for (const k of st.noCeiling ?? []) out.delete(k);
  return out;
}

/**
 * The bays a roof covers on a storey: its rooms (bays joined across edges with no wall) that have at least one wall or
 * opening on their outline. A Floor (every outline edge left open) is a terrace, under the sky.
 */
function enclosedBays(st: Pick<BuildingStorey, 'edges'>, bays: ReadonlySet<string>): Set<string> {
  const out = new Set<string>();
  const seen = new Set<string>();
  for (const start of [...bays].sort()) {
    if (seen.has(start)) continue;
    const room: string[] = [];
    let walled = false;
    const todo = [start];
    seen.add(start);
    while (todo.length) {
      const k = todo.pop()!;
      room.push(k);
      const [x, y] = parseBay(k);
      for (const s of SIDES) {
        const e = gridEdgeOf(x, y, s);
        // (An edge left open reads as no wall.)
        const style = edgeAt(st, bays, e).style;
        if (isOutline(bays, e)) {
          if (style !== 'none') walled = true;
          continue;
        }
        if (style !== 'none') continue;
        const n = bayKey(x + SIDE_DIRS[s][0], y + SIDE_DIRS[s][1]);
        if (!seen.has(n)) {
          seen.add(n);
          todo.push(n);
        }
      }
    }
    if (walled) for (const k of room) out.add(k);
  }
  return out;
}

/** The flat roof's parapet: round the roofed bays' outline, but not where the storey above goes on; runs merged, plain corners. */
function parapets(roof: readonly string[], above: ReadonlySet<string>, top: number, left?: ReadonlySet<string>): BlockPart[] {
  const t = PARAPET.thickness;
  const roofSet = new Set(roof);
  const bays = roofSet;
  // Edge pieces per line: h lines keyed by y and inside side, v lines by x.
  const segs: { o: 'h' | 'v'; line: number; side: 1 | -1; from: number }[] = [];
  for (const k of roofSet) {
    const [x, y] = parseBay(k);
    for (const s of SIDES) {
      const e = gridEdgeOf(x, y, s);
      if (!isOutline(bays, e) || above.has(bayKey(x + SIDE_DIRS[s][0], y + SIDE_DIRS[s][1])) || left?.has(gridEdgeKey(e))) continue;
      const side = insideOf(bays, e) as 1 | -1;
      segs.push({ o: e.o, line: e.o === 'h' ? e.y : e.x, side, from: e.o === 'h' ? e.x : e.y });
    }
  }
  const runs: { o: 'h' | 'v'; a: number; b: number; c0: number; c1: number }[] = [];
  const groups = new Map<string, number[]>();
  for (const s of segs) {
    const k = `${s.o}|${s.line}|${s.side}`;
    (groups.get(k) ?? groups.set(k, []).get(k)!).push(s.from);
  }
  for (const [k, froms] of [...groups].sort(([a], [b]) => (a < b ? -1 : 1))) {
    const [o, lineS, sideS] = k.split('|') as ['h' | 'v', string, string];
    const line = Number(lineS) * BAY - BAY;
    const side = Number(sideS);
    const [c0, c1] = side === 1 ? [line - t, line] : [line, line + t];
    froms.sort((a, b) => a - b);
    let start = froms[0]!;
    let prev = start;
    const flush = () => runs.push({ o, a: (start - 1) * BAY, b: prev * BAY, c0, c1 });
    for (const f of froms.slice(1)) {
      if (f === prev + 1) prev = f;
      else {
        flush();
        start = prev = f;
      }
    }
    flush();
  }
  const hRuns = runs.filter((r) => r.o === 'h');
  for (const r of runs) {
    if (r.o !== 'v') continue;
    for (const h of hRuns) {
      if (!(h.a < r.c1 - 1e-6 && h.b > r.c0 + 1e-6)) continue;
      if (h.c0 <= r.a + 1e-6 && h.c1 > r.a + 1e-6) r.a = Math.max(r.a, h.c1);
      if (h.c1 >= r.b - 1e-6 && h.c0 < r.b - 1e-6) r.b = Math.min(r.b, h.c0);
    }
  }
  return runs
    .filter((r) => r.b - r.a > 1e-6)
    .map((r) => {
      const mid = (r.a + r.b) / 2;
      const across = (r.c0 + r.c1) / 2;
      return r.o === 'h' ? block(mid, top, across, r.b - r.a, PARAPET.height, r.c1 - r.c0, 'stone') : block(across, top, mid, r.c1 - r.c0, PARAPET.height, r.b - r.a, 'stone');
    });
}

/** A stair's parts on a storey whose floor is at y0: a straight flight's treads (16 of 0.25 m over two bays), or a ladder. */
function stairParts(s: BuildingStorey['stairs'] extends (infer S)[] | undefined ? S : never, y0: number): SetPiecePart[] {
  const [bx, by] = parseBay(s.bay);
  const [cx, cz] = [bx * BAY - BAY / 2, by * BAY - BAY / 2];
  const [dx, dz] = SIDE_DIRS[s.dir];
  const flights = s.storeys ?? 1;
  const out: SetPiecePart[] = [];
  if (s.kind === 'ladder') {
    // Against the bay's far side, facing back into the bay (you climb toward `dir`).
    const reach = BAY / 2 - 0.35;
    out.push({ kind: 'ladder', position: [r3(cx + dx * reach), r3(y0), r3(cz + dz * reach)], yaw: Math.atan2(-dx, -dz) + 0, height: STOREY * flights, width: 0.9 } as SetPiecePart);
    return out;
  }
  // From the inside face of a wall at the bottom bay's back edge toward `dir` (clear of that wall), to the far edge of
  // the next bay; each tread a solid block from the floor up to its top.
  const run = 2 * BAY - BUILD_WALL;
  const tread = run / STAIR.steps;
  const rise = STOREY / STAIR.steps;
  const backX = cx - dx * (BAY / 2 - BUILD_WALL);
  const backZ = cz - dz * (BAY / 2 - BUILD_WALL);
  for (let f = 0; f < 1; f++) {
    for (let i = 0; i < STAIR.steps; i++) {
      const along = (i + 0.5) * tread;
      const h = (i + 1) * rise;
      const [w, d] = dx !== 0 ? [tread, STAIR.width] : [STAIR.width, tread];
      out.push(block(backX + dx * along, y0, backZ + dz * along, w, h, d, 'stone'));
    }
  }
  return out;
}

// ---------------------------------------------------------------- a building as a set piece

/** A building's definition: its choices and what is derived from them. */
export function buildingDefinition(id: string, displayName: string, building: BuildingData): SetPieceDefinition {
  const d = deriveBuilding(building);
  return {
    id,
    displayName,
    family: 'building',
    category: 'My buildings',
    packs: [],
    footprint: d.footprint,
    mirror: 'free',
    ports: d.ports,
    parts: d.parts,
    building,
  };
}

/** Whether a set piece is a building made of parts. */
export const isBuilding = (def: Pick<SetPieceDefinition, 'building'> | undefined): def is SetPieceDefinition & { building: BuildingData } => !!def?.building;

/** How many bays a building has over all its storeys, and its storeys. */
export function buildingSize(b: BuildingData): { bays: number; storeys: number; width: number; depth: number } {
  const all = b.storeys.flatMap((s) => s.bays.map(parseBay));
  const xs = all.map((p) => p[0]);
  const ys = all.map((p) => p[1]);
  return { bays: all.length, storeys: b.storeys.filter((s) => s.bays.length).length, width: all.length ? Math.max(...xs) - Math.min(...xs) + 1 : 0, depth: all.length ? Math.max(...ys) - Math.min(...ys) + 1 : 0 };
}
