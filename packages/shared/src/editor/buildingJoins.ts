/**
 * Buildings that touch on a storey, drawn with one wall between them (MapMaker, `wip/mapmaker-join`; the owner,
 * 2026-12-04: "there seems to be 2 walls i have to work with, the doors and windows are placed on both sides"). The
 * Build tool merges what it joins into one building (editor/buildTool.ts mergeCommand); a map saved before that, or a
 * building moved against another, can still have two buildings side by side. Each draws its outline walls just inside
 * its own outline, so their shared edge had two walls back to back (and two parapets on the roof).
 *
 * Here, when the map's set pieces expand, every outline edge two buildings share on a level is drawn once: by the side
 * with an opening (the one a player put there), else by the building placed first; an edge one side left open is the
 * other's wall. The other building's parts are derived again without that wall (and its parapet there): derive-time,
 * per placement, cached per definition and edges left, so no map data changes and nothing is drawn per map.
 */
import { SIDE_DIRS, type Side } from '../map/catalog.ts';
import { rotateSide, rotateXZ } from '../map/geometry.ts';
import type { BuildingData, MapDocument, SetPieceDefinition, SetPiecePlacement } from '../map/schema.ts';
import { BAY, bayKey, definitionWithout, edgeAt, gridEdgeKey, gridEdgeOf, nextAlong, parseBay, type GridEdge } from './building.ts';

const CELL = 2 * BAY;
const SIDES: readonly Side[] = ['N', 'E', 'S', 'W'];

/** A frame bay of a placement on the map (as editor/buildTool.ts toMap, without its imports: map/ loads this). */
function bayOnMap(p: SetPiecePlacement, fx: number, fy: number): [number, number] {
  const [ox, oy] = p.bay ?? [0, 0];
  const [rx, rz] = rotateXZ(fx * BAY - BAY / 2, fy * BAY - BAY / 2, p.rotation);
  return [Math.round((p.x * CELL + ox * BAY + rx + BAY / 2) / BAY), Math.round((p.y * CELL + oy * BAY + rz + BAY / 2) / BAY)];
}

/** What stands on an edge of a storey, as this weighs it: nothing, a plain wall, or an opening (both halves of a corner one). */
function edgeKind(st: BuildingData['storeys'][number], bays: ReadonlySet<string>, e: GridEdge): 'none' | 'wall' | 'opening' {
  const here = edgeAt(st, bays, e);
  if (here.style === 'none') return 'none';
  if (here.style !== 'wall') return 'opening';
  // The second half of a corner opening anchored on the edge before it.
  const prev: GridEdge = e.o === 'h' ? { o: 'h', x: e.x - 1, y: e.y } : { o: 'v', x: e.x, y: e.y - 1 };
  const there = edgeAt(st, bays, prev);
  return there.corner && there.style !== 'wall' && there.style !== 'none' && gridEdgeKey(nextAlong(prev)) === gridEdgeKey(e) ? 'opening' : 'wall';
}

interface Owner {
  index: number;
  p: SetPiecePlacement;
  st: BuildingData['storeys'][number];
  bays: ReadonlySet<string>;
  /** The map bay's frame bay. */
  frame: string;
}

/**
 * The outline edges each building leaves to a neighbour on the same level: placement id → storey z (its frame) →
 * grid edge keys (its frame). Mirrored placements are left as they are (their frame is mirrored).
 */
export function edgesLeftToNeighbours(placements: readonly SetPiecePlacement[], pieces: ReadonlyMap<string, Pick<SetPieceDefinition, 'building'>>, shared?: Map<string, Map<number, Set<string>>>): Map<string, Map<number, Set<string>>> {
  const out = new Map<string, Map<number, Set<string>>>();
  const owners = new Map<string, Owner>();
  const buildings: { index: number; p: SetPiecePlacement; b: BuildingData }[] = [];
  placements.forEach((p, index) => {
    const b = pieces.get(p.piece)?.building;
    if (!b || p.mirror) return;
    buildings.push({ index, p, b });
    for (const st of b.storeys) {
      const bays = new Set(st.bays);
      for (const k of st.bays) {
        const [mx, my] = bayOnMap(p, ...parseBay(k));
        const key = `${mx},${my},${p.z + st.z}`;
        // (Two buildings on one bay is the layout check's to refuse; the first keeps it here.)
        if (!owners.has(key)) owners.set(key, { index, p, st, bays, frame: k });
      }
    }
  });
  if (buildings.length < 2) return out;
  for (const { index, p, b } of buildings) {
    for (const st of b.storeys) {
      const bays = new Set(st.bays);
      for (const k of st.bays) {
        const [x, y] = parseBay(k);
        for (const s of SIDES) {
          const [dx, dy] = SIDE_DIRS[s];
          if (bays.has(bayKey(x + dx, y + dy))) continue;
          const [mx, my] = bayOnMap(p, x, y);
          const ms = rotateSide(s, p.rotation);
          const n = owners.get(`${mx + SIDE_DIRS[ms][0]},${my + SIDE_DIRS[ms][1]},${p.z + st.z}`);
          if (!n || n.p.id === p.id) continue;
          const e = gridEdgeOf(x, y, s);
          const mine = edgeKind(st, bays, e);
          if (mine === 'none') continue;
          // (MapMaker 3b) `shared`: every outline edge with another building beyond, whoever draws its wall (no outside trim there).
          if (shared) {
            const byZ = shared.get(p.id) ?? shared.set(p.id, new Map()).get(p.id)!;
            (byZ.get(st.z) ?? byZ.set(st.z, new Set()).get(st.z)!).add(gridEdgeKey(e));
          }
          // The same edge in the neighbour's frame: its bay there, the side facing back.
          const [nx, ny] = parseBay(n.frame);
          const back = rotateSide(rotateSide(ms, 2), (4 - n.p.rotation) % 4);
          const theirs = edgeKind(n.st, n.bays, gridEdgeOf(nx, ny, back));
          const leave = theirs === 'none' ? false : mine === theirs ? n.index < index : theirs === 'opening';
          if (!leave) continue;
          const byZ = out.get(p.id) ?? out.set(p.id, new Map()).get(p.id)!;
          (byZ.get(st.z) ?? byZ.set(st.z, new Set()).get(st.z)!).add(gridEdgeKey(e));
        }
      }
    }
  }
  return out;
}

/** Definitions derived again with some outline walls left out, by definition and the edges left. */
const leftCache = new WeakMap<SetPieceDefinition, Map<string, SetPieceDefinition>>();

/** A building's definition with the walls it leaves to its neighbours left out (the same object for the same edges). */
export function withEdgesLeft<D extends SetPieceDefinition>(def: D, left: ReadonlyMap<number, ReadonlySet<string>> | undefined): D {
  if (!left?.size || !def.building) return def;
  const key = [...left]
    .sort(([a], [b]) => a - b)
    .map(([z, s]) => `${z}:${[...s].sort().join(';')}`)
    .join('|');
  let byKey = leftCache.get(def);
  if (!byKey) leftCache.set(def, (byKey = new Map()));
  let hit = byKey.get(key);
  if (!hit) byKey.set(key, (hit = definitionWithout(def, def.building, left)));
  return hit as D;
}

/** What the copies on a map leave to one another, worked out once for its list of placements (the tools ask on every pointer move), with the pieces it was worked out from. */
const leftOnMap = new WeakMap<object, { pieces: ReadonlyMap<string, SetPieceDefinition | undefined>; left: ReturnType<typeof edgesLeftToNeighbours> }>();

/**
 * A set piece as this copy of it stands: the parts the map as played draws for it (map/setPieces.ts expandSetPieces),
 * numbered as there (`sp_<copy>_<n>`) and as the copy's own `overrides.paint` and `overrides.hide` count them. A tool
 * that is given a part of a copy by its number, or makes a copy's parts, asks here and never reads the piece's own
 * list: a copy that leaves a wall to its neighbour has other numbers (a click with Paint landed on another part, and
 * Explode put the shared wall there twice). The piece itself, the same object, where the copy leaves nothing: one
 * standing alone, a mirrored one, a kit piece. Undefined: a piece the map doesn't know.
 *
 * `map`: the copies that stand together (the document; or some of its copies, to have them as they'd stand without the
 * rest). `pieces`: the pieces it can name (map/setPieces.ts piecesFor).
 */
export function pieceAsItStands(map: Pick<MapDocument, 'setPieces'>, pieces: ReadonlyMap<string, SetPieceDefinition>, p: SetPiecePlacement): SetPieceDefinition | undefined {
  const def = pieces.get(p.piece);
  const placed = map.setPieces;
  if (!def?.building || !placed) return def;
  let hit = leftOnMap.get(placed);
  if (!hit || [...hit.pieces].some(([id, d]) => pieces.get(id) !== d)) {
    leftOnMap.set(placed, (hit = { pieces: new Map(placed.map((q) => [q.piece, pieces.get(q.piece)])), left: edgesLeftToNeighbours(placed, pieces) }));
  }
  return withEdgesLeft(def, hit.left.get(p.id));
}
