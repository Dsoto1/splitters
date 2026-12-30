// MapMaker phase 1, Parts (docs/MAPMAKER_BUILD_TOOL.md; map format v60): the bay grid, derive, the Build tool's
// commands, v60 migrate and the old-reader expansion, a building expanding to the same collision as the tile it was
// converted from, and the per-edit time on a big map.
import { describe, expect, it } from 'vitest';
import {
  BAY,
  BUILDING_EDGE_STYLES,
  MAP_FORMAT_VERSION,
  POST_LOOKS,
  applyCommand,
  boxBounds,
  buildMapDecor,
  buildMapGeometry,
  buildingDefinition,
  buildingsOn,
  builtInSetPieces,
  isBuildNote,
  canonicalEdgeKey,
  checkSetPieceDefinition,
  convertTileCommand,
  coplanarOverlaps,
  edgesLeftToNeighbours,
  deriveBuilding,
  eraseCommand,
  expandSetPieces,
  gridEdgeOf,
  invertCommand,
  loadMap,
  mapBayAt,
  mapBayCentre,
  mapBayEdgeAt,
  migrateMapDocument,
  newMapDocument,
  openingCommand,
  placePresetCommand,
  rekeyEdges,
  roomCommand,
  serializeMap,
  setPieceFootprint,
  setPostsCommand,
  stairCommand,
  toFrame,
  toMap,
  visibleFaces,
  wallCommand,
  type BuildingData,
  type BuildingEdgeStyle,
  type EditCommand,
  type MapDocument,
  type PostLook,
  type TilePlacement,
  type WorldBox,
} from '../src/index.ts';

const ok = <T,>(r: T | { error: string }): T => {
  if (r && typeof r === 'object' && 'error' in r) throw new Error(r.error);
  return r as T;
};
const blank = (): MapDocument => {
  const d = newMapDocument('Parts');
  return { ...d, classicStructure: { ...d.classicStructure, tiles: [] } };
};
const run = (doc: MapDocument, r: { command: EditCommand } | { error: string }): MapDocument => applyCommand(doc, ok(r).command);
/** The map as played: loaded from its file (every placement expanded into its parts). */
const played = (doc: MapDocument): MapDocument => {
  const r = loadMap(serializeMap(doc));
  if (!r.ok) throw new Error(r.issues.map((e) => e.message).join('; '));
  return r.map;
};
const solids = (boxes: readonly WorldBox[]) => boxes.filter((b) => b.kind !== 'trim' && b.kind !== 'barrier');

describe('the bay grid', () => {
  it('snaps points to 4 m bays: bay B spans 4B − 4 … 4B, cell c is bays 2c and 2c + 1', () => {
    expect(mapBayAt(0.1, 0.1)).toEqual([1, 1]);
    expect(mapBayAt(-0.1, -0.1)).toEqual([0, 0]);
    expect(mapBayAt(-3.9, 3.9)).toEqual([0, 1]);
    expect(mapBayAt(12.5, -8.5)).toEqual([4, -2]);
    expect(mapBayCentre(1, 1)).toEqual([2, 2]);
    expect(mapBayCentre(0, 0)).toEqual([-2, -2]);
  });
  it('snaps to the nearest bay edge, with how far along it from its middle', () => {
    expect(mapBayEdgeAt(2, 3.6)).toEqual({ bay: [1, 1], side: 'N', along: 0 });
    expect(mapBayEdgeAt(3.7, 1)).toEqual({ bay: [1, 1], side: 'E', along: -1 });
    expect(mapBayEdgeAt(-2.5, -3.9)).toMatchObject({ bay: [0, 0], side: 'S' });
  });
  it('names an edge by its inside bay, between two bays by the one whose N or E side it is', () => {
    const bays = new Set(['0,0', '1,0']);
    expect(canonicalEdgeKey(bays, gridEdgeOf(1, 0, 'W'))).toBe('0,0:E');
    expect(canonicalEdgeKey(bays, gridEdgeOf(0, 0, 'E'))).toBe('0,0:E');
    expect(canonicalEdgeKey(bays, gridEdgeOf(1, 1, 'S'))).toBe('1,0:N');
    expect(canonicalEdgeKey(bays, gridEdgeOf(5, 5, 'S'))).toBeNull();
    // A bay added: the old outline edge "1,0:W" between (0,0) and (1,0) is re-keyed.
    expect(rekeyEdges(bays, { '1,0:W': 'door' })).toEqual({ '0,0:E': 'door' });
  });
});

describe('derive', () => {
  const room2x1: BuildingData = { roof: 'flat', storeys: [{ z: 0, bays: ['0,0', '1,0'], edges: { '0,0:S': 'door' } }] };
  it('a 2 × 1 room: one floor slab, six outline walls (a door in one), a door leaf, the roof and a parapet; ports from the door', () => {
    const d = deriveBuilding(room2x1);
    const blocks = d.parts.filter((p) => p.kind === 'block');
    const floors = blocks.filter((p) => p.kind === 'block' && typeof p.material === 'object' && p.material && 'role' in p.material && p.material.role === 'floor');
    expect(floors).toHaveLength(1);
    expect(floors[0]).toMatchObject({ position: [0, -0.5, -2], size: [8, 0.5, 4] });
    const walls = blocks.filter((p) => p.kind === 'block' && p.material && typeof p.material === 'object' && 'role' in p.material && p.material.role === 'stone' && p.size[1] === 3.5);
    expect(walls).toHaveLength(6);
    expect(walls.filter((w) => w.kind === 'block' && w.doorways?.length)).toHaveLength(1);
    expect(d.parts.filter((p) => p.kind === 'door')).toHaveLength(1);
    // (The roof's parapet is on the level above: the levels reach it.)
    expect(d.footprint).toEqual({ cells: [[0, 0]], levels: [0, 1] });
    expect(d.ports).toEqual([{ side: 'S', cell: [0, 0], level: 0, kind: 'door' }]);
  });
  it('a building is a valid set piece: every part inside its footprint and levels (parapet, stair, corner openings)', () => {
    let doc = run(blank(), roomCommand(blank(), { x0: 1, y0: 1, x1: 3, y1: 2 }, 0));
    doc = run(doc, openingCommand(doc, { bay: [2, 2], side: 'N' }, 0, 'wide', true));
    doc = run(doc, openingCommand(doc, { bay: [1, 1], side: 'S' }, 0, 'door', false));
    doc = run(doc, stairCommand(doc, 1, 2, 0, 'straight'));
    // (The stair's landing floor on Level 1: bays (1, 2), (2, 2) and (3, 2); one bay erased.)
    doc = run(doc, eraseCommand(doc, { kind: 'bay', bay: [3, 2] }, 1));
    const [b] = buildingsOn(doc);
    expect(checkSetPieceDefinition(b!.def)).toEqual([]);
  });
  it('walls meet at plain corners: no two drawn faces share a plane (the z-fighting audit), roof and parapet included', () => {
    const doc = run(blank(), roomCommand(blank(), { x0: 2, y0: 2, x1: 4, y1: 3 }, 0));
    const map = played(doc);
    const boxes = [...buildMapGeometry(map), ...buildMapDecor(map)];
    expect(coplanarOverlaps(boxes, { faces: visibleFaces(boxes) })).toEqual([]);
  });
  it('a corner-anchored opening spans two bay edges, centred on the corner (an 8 m side’s centred door)', () => {
    const d = deriveBuilding({ roof: 'none', storeys: [{ z: 0, bays: ['0,0', '1,0', '0,1', '1,1'], edges: { '0,0:S': { style: 'wide', anchor: 'corner' } } }] });
    const south = d.parts.find((p) => p.kind === 'block' && p.doorways?.length);
    // (v63: the corners' posts stand 0.6 m in at each end; the wall stops at them.)
    expect(south).toMatchObject({ position: [0, 0, -3.75], size: [6.8, 4, 0.5], doorways: [{ style: 'wide', at: 0, half: 4 }] });
    expect(d.ports).toEqual([{ side: 'S', cell: [0, 0], level: 0, kind: 'opening' }]);
  });
  it('the floor above a stair opens over it (the stairwell), and the flight climbs a storey in 0.25 m treads', () => {
    const d = deriveBuilding({
      roof: 'flat',
      storeys: [
        { z: 0, bays: ['0,0', '1,0', '2,0'], stairs: [{ kind: 'straight', bay: '0,0', dir: 'E', storeys: 1 }] },
        { z: 1, bays: ['0,0', '1,0', '2,0'] },
      ],
    });
    const slabs = d.parts.filter((p) => p.kind === 'block' && p.size[1] === 0.5 && p.position[1] === 3.5);
    // Storey 1's floor only over bay (2, 0) (storey 0 has no roof: storey 1 is over all of it); the roof over storey 1.
    expect(slabs.map((s) => s.kind === 'block' && [s.position[0], s.size[0]])).toEqual([[6, 4]]);
    expect(d.parts.filter((p) => p.kind === 'block' && p.size[1] === 0.5 && p.position[1] === 7.5)).toHaveLength(1);
    // (The last one a millimetre longer: it ends on the bay line itself, which may be the building's edge.)
    const treads = d.parts.filter((p) => p.kind === 'block' && (p.size[0] === 0.469 || p.size[0] === 0.47) && p.size[2] === 3);
    expect(treads).toHaveLength(16);
    const last = treads.filter((p) => p.kind === 'block' && p.size[0] === 0.47);
    expect(last.map((p) => (p.kind === 'block' ? p.position[0] + p.size[0] / 2 : 0))).toEqual([4]);
    expect(Math.max(...treads.map((t) => (t.kind === 'block' ? t.size[1] : 0)))).toBe(4);
  });
  it('is deterministic and the definition passes as a set piece of parts (footprint, ports, parts always written)', () => {
    const a = buildingDefinition('local.b', 'B', room2x1);
    const b = buildingDefinition('local.b', 'B', structuredClone(room2x1));
    expect(a).toEqual(b);
    expect(a.parts.length).toBeGreaterThan(0);
    expect(a.building).toEqual(room2x1);
  });
});

describe('the Build tool', () => {
  it('Room: a new building on the bays dragged, anchored at its south-west bay; one undo step', () => {
    const doc0 = blank();
    const r = ok(roomCommand(doc0, { x0: 3, y0: 1, x1: 4, y1: 2 }, 0));
    const doc = applyCommand(doc0, r.command);
    const [b] = buildingsOn(doc);
    expect(b!.placement).toMatchObject({ x: 1, y: 0, z: 0, bay: [1, 1] });
    expect(b!.def.building.storeys[0]!.bays).toEqual(['0,0', '1,0', '0,1', '1,1']);
    // Map bay → frame → map.
    expect(toFrame(b!.placement, 3, 1)).toEqual([0, 0]);
    expect(toMap(b!.placement, 1, 1)).toEqual([4, 2]);
    expect(applyCommand(doc, invertCommand(r.command))).toEqual(doc0);
  });
  it('a building claims the cells its bays stand in (half a cell moved, never the next cell as well)', () => {
    let doc = run(blank(), roomCommand(blank(), { x0: 1, y0: 1, x1: 3, y1: 2 }, 0));
    doc = run(doc, roomCommand(doc, { x0: 6, y0: 1, x1: 8, y1: 1 }, 0, 'floor'));
    const cells = buildingsOn(doc).map((b) => setPieceFootprint(b.placement, b.def).map((c) => c.join()).sort());
    expect(cells).toEqual([['0,0,0', '0,1,0', '1,0,0', '1,1,0'], ['3,0,0', '4,0,0']]);
    // A one-bay room in the cell south of the floor's neighbour is free ground.
    doc = run(doc, roomCommand(doc, { x0: 5, y0: -1, x1: 5, y1: -1 }, 0));
    expect(buildingsOn(doc)).toHaveLength(3);
    expect(setPieceFootprint(buildingsOn(doc)[2]!.placement, buildingsOn(doc)[2]!.def)).toEqual([[2, -1, 0]]);
  });
  it('a room dragged against a building joins it (the shared wall stays one wall); a floor joins as a terrace', () => {
    let doc = run(blank(), roomCommand(blank(), { x0: 0, y0: 0, x1: 1, y1: 0 }, 0));
    doc = run(doc, roomCommand(doc, { x0: 2, y0: 0, x1: 2, y1: 0 }, 0));
    expect(buildingsOn(doc)).toHaveLength(1);
    const st = buildingsOn(doc)[0]!.def.building.storeys[0]!;
    expect(st.bays).toHaveLength(3);
    expect(st.edges).toEqual({ '1,0:E': 'wall' });
    doc = run(doc, roomCommand(doc, { x0: 0, y0: 1, x1: 0, y1: 1 }, 0, 'floor'));
    // The room's wall stays between them; the terrace's other sides are open, and it has no roof.
    const b = buildingsOn(doc)[0]!;
    expect(b.def.building.storeys[0]!.edges).toEqual({ '0,0:N': 'wall', '0,1:E': 'open', '0,1:N': 'open', '0,1:W': 'open', '1,0:E': 'wall' });
    const roofs = b.def.parts.filter((p) => p.kind === 'block' && p.material && typeof p.material === 'object' && 'role' in p.material && p.material.role === 'roof');
    expect(roofs.map((p) => p.kind === 'block' && [p.position[2], p.size[2]])).toEqual([[-2, 4]]);
    // Drawn over its bays it grows it (the overlap: below); drawn inside it, it adds no walls (a note; owner,
    // 2026-12-11; levelGuides.test.ts).
    expect(isBuildNote(roomCommand(doc, { x0: 1, y0: 0, x1: 2, y1: 0 }, 0))).toBe(true);
  });
  it('a Floor alone is a terrace: a floor slab, no walls, no roof; a ladder in a one-bay room goes against a wall', () => {
    let doc = run(blank(), roomCommand(blank(), { x0: 0, y0: 0, x1: 2, y1: 0 }, 0, 'floor'));
    const parts = buildingsOn(doc)[0]!.def.parts;
    expect(parts).toHaveLength(1);
    expect(parts[0]).toMatchObject({ kind: 'block', size: [12, 0.5, 4] });
    doc = run(doc, roomCommand(doc, { x0: 5, y0: 5, x1: 5, y1: 5 }, 0));
    const r = ok(stairCommand(doc, 5, 5, 0, 'ladder'));
    expect(r.dir).toBe('N');
    doc = applyCommand(doc, r.command);
    const lad = buildingsOn(doc)[1]!;
    expect(lad.def.building.storeys.map((s) => [s.z, s.bays.length])).toEqual([[0, 1], [1, 1]]);
    expect(lad.def.parts.filter((p) => p.kind === 'ladder')).toHaveLength(1);
    expect(checkSetPieceDefinition(lad.def)).toEqual([]);
  });
  it('a room on the level above a building adds a storey to it', () => {
    let doc = run(blank(), roomCommand(blank(), { x0: 0, y0: 0, x1: 1, y1: 1 }, 0));
    doc = run(doc, roomCommand(doc, { x0: 0, y0: 0, x1: 0, y1: 1 }, 1));
    const [b] = buildingsOn(doc);
    expect(b!.def.building.storeys.map((s) => [s.z, s.bays.length])).toEqual([
      [0, 4],
      [1, 2],
    ]);
    expect(b!.def.footprint.levels).toEqual([0, 2]);
  });
  it('Wall, Opening and Erase: an inner wall, a door in it, the door erased back to wall, the wall erased', () => {
    let doc = run(blank(), roomCommand(blank(), { x0: 0, y0: 0, x1: 2, y1: 0 }, 0));
    doc = run(doc, wallCommand(doc, [{ bay: [0, 0], side: 'E' }], 0));
    const edges = () => buildingsOn(doc)[0]!.def.building.storeys[0]!.edges;
    expect(edges()).toEqual({ '0,0:E': 'wall' });
    doc = run(doc, openingCommand(doc, { bay: [1, 0], side: 'W' }, 0, 'door'));
    expect(edges()).toEqual({ '0,0:E': { style: 'door', door: { press: true } } });
    // A window on the outline, and one too wide for a bay refused (it fits at a corner).
    doc = run(doc, openingCommand(doc, { bay: [2, 0], side: 'N' }, 0, 'window'));
    expect(openingCommand(doc, { bay: [0, 0], side: 'S' }, 0, 'wide')).toEqual({ error: expect.stringMatching(/Too wide for one bay/) });
    doc = run(doc, openingCommand(doc, { bay: [0, 0], side: 'S' }, 0, 'wide', true));
    expect(edges()).toMatchObject({ '0,0:S': { style: 'wide', anchor: 'corner' }, '2,0:N': 'window' });
    const inner = { kind: 'edge', edge: { bay: [0, 0], side: 'E' } } as const;
    doc = run(doc, eraseCommand(doc, inner, 0));
    expect(edges()?.['0,0:E']).toBe('wall');
    doc = run(doc, eraseCommand(doc, inner, 0));
    expect(edges()?.['0,0:E']).toBeUndefined();
    // An outer wall erased is left open.
    doc = run(doc, eraseCommand(doc, { kind: 'edge', edge: { bay: [2, 0], side: 'E' } }, 0));
    expect(edges()?.['2,0:E']).toBe('open');
    // At a corner where the wall ends it is refused. (Off a building it stands on its own since free building, v62:
    // freeBuilding.test.ts.)
    expect(openingCommand(doc, { bay: [2, 0], side: 'S' }, 0, 'door', true)).toEqual({ error: expect.stringMatching(/this wall stops here/) });
  });
  it('an opening on an edge inside a room where no wall stands brings its wall: one undo step', () => {
    const doc0 = run(blank(), roomCommand(blank(), { x0: 0, y0: 0, x1: 2, y1: 1 }, 0));
    const edges = (d: MapDocument) => buildingsOn(d)[0]!.def.building.storeys[0]!.edges;
    expect(edges(doc0)).toBeUndefined();
    const r = ok(openingCommand(doc0, { bay: [1, 0], side: 'W' }, 0, 'door'));
    const doc = applyCommand(doc0, r.command);
    expect(edges(doc)).toEqual({ '0,0:E': { style: 'door', door: { press: true } } });
    // Drawn: a wall block on that edge with the opening in it (centred between the bays), and undo takes both away.
    const walls = buildingsOn(doc)[0]!.def.parts.filter((p) => p.kind === 'block' && p.position[0] === 0 && p.size[0] === 0.5);
    expect(walls).toHaveLength(1);
    expect(walls[0]).toMatchObject({ doorways: [{ style: 'door' }] });
    expect(applyCommand(doc, invertCommand(r.command))).toEqual(doc0);
    // On a bay corner inside the room: the opening spans two edges and the wall is built along both.
    const c = applyCommand(doc0, ok(openingCommand(doc0, { bay: [1, 0], side: 'W' }, 0, 'wide', true)).command);
    expect(edges(c)).toEqual({ '0,0:E': { style: 'wide', anchor: 'corner' }, '0,1:E': 'wall' });
    expect(buildingsOn(c)[0]!.def.parts.filter((p) => p.kind === 'block' && p.position[0] === 0 && p.size[0] === 0.5)).toHaveLength(1);
  });
  it('Stair: it climbs away from the wall behind it, a landing floor appears above, open over the flight; erased, the floor refills', () => {
    let doc = run(blank(), roomCommand(blank(), { x0: 0, y0: 0, x1: 2, y1: 1 }, 0));
    const s = ok(stairCommand(doc, 0, 0, 0));
    expect(s.landing).toBe('new');
    doc = applyCommand(doc, s.command);
    const b = buildingsOn(doc)[0]!;
    expect(b.def.building.storeys.map((x) => x.z)).toEqual([0, 1]);
    expect(b.def.building.storeys[0]!.stairs).toEqual([{ kind: 'straight', bay: '0,0', dir: 'E', storeys: 1 }]);
    const floorsAt1 = (d: MapDocument) => buildingsOn(d)[0]!.def.parts.filter((p) => p.kind === 'block' && p.position[1] === 3.5 && p.material && typeof p.material === 'object' && 'role' in p.material && p.material.role === 'floor');
    const area = (d: MapDocument) => floorsAt1(d).reduce((a, p) => a + (p.kind === 'block' ? p.size[0] * p.size[2] : 0), 0);
    // The landing: the stairwell (open) and the bay the flight arrives in.
    expect(area(doc)).toBe(16);
    doc = run(doc, eraseCommand(doc, { kind: 'stair', bay: [0, 0] }, 0));
    expect(area(doc)).toBe(3 * 16);
  });
  it('works the same on a building turned a quarter (its frame is turned, the map bays are not)', () => {
    let doc = run(blank(), roomCommand(blank(), { x0: 0, y0: 0, x1: 1, y1: 1 }, 0));
    const b = buildingsOn(doc)[0]!;
    const turned = { ...b.placement, rotation: 1 as const };
    doc = applyCommand(doc, { kind: 'updateSetPieces', before: [b.placement], after: [turned] });
    // A quarter turn about the anchor cell's centre keeps the cell: its four bays are the same map bays.
    expect([toMap(turned, 0, 0), toMap(turned, 1, 1)].sort()).toEqual([[0, 1], [1, 0]].sort());
    doc = run(doc, openingCommand(doc, { bay: [0, 0], side: 'S' }, 0, 'door'));
    const map = played(doc);
    const door = map.entities.find((e) => e.kind === 'door')!;
    // The door is on the map's south side of bay (0, 0), inside the wall at z −3.75: at x −2 but for the 0.26 m its frame
    // is moved off the corner's post (v63: it stands 0.1 m out from the wall across the corner; fitAlong).
    expect(door.position.map((v) => Math.round(v * 100) / 100)).toEqual([-1.74, 0, -3.75]);
  });
});

describe('touching structures are one building (wip/mapmaker-join)', () => {
  /** Wall blocks standing on the line x (m) of the map as played, the bays' z from z0 to z1 (an edge drawn twice shows as two). */
  const wallsOnX = (doc: MapDocument, x: number, z0: number, z1: number) =>
    played(doc).entities.filter((e) => e.kind === 'block' && e.size[1] > 1 && e.size[0] < 1 && e.size[2] > 1 && Math.abs(e.position[0] - x) <= 0.5 && e.position[2] > z0 && e.position[2] < z1);
  const doorwaysOf = (doc: MapDocument) => played(doc).entities.flatMap((e) => (e.kind === 'block' ? (e.doorways ?? []) : []));
  it('a room touching two buildings merges them all into one, with one wall on each shared edge, as one undo step', () => {
    let doc = run(blank(), roomCommand(blank(), { x0: 0, y0: 0, x1: 1, y1: 0 }, 0));
    doc = run(doc, roomCommand(doc, { x0: 0, y0: 2, x1: 1, y1: 2 }, 0));
    expect(buildingsOn(doc)).toHaveLength(2);
    const r = ok(roomCommand(doc, { x0: 0, y0: 1, x1: 1, y1: 1 }, 0));
    const after = applyCommand(doc, r.command);
    const all = buildingsOn(after);
    expect(all).toHaveLength(1);
    expect(all[0]!.placement.id).toBe(buildingsOn(doc)[0]!.placement.id);
    const st = all[0]!.def.building.storeys[0]!;
    expect(st.bays).toHaveLength(6);
    expect(st.edges).toEqual({ '0,0:N': 'wall', '0,1:N': 'wall', '1,0:N': 'wall', '1,1:N': 'wall' });
    // The other building's definition goes with it; undo brings both back as they were.
    expect(after.setPieceDefs?.map((d) => d.id)).toEqual(['local.building_1']);
    expect(applyCommand(after, invertCommand(r.command))).toEqual(doc);
    // One wall on each shared line: z = 4 and z = 8 (bay rows 0 | 1 and 1 | 2), each over two bays (merged runs: one block).
    const lineZ = (z: number) => played(after).entities.filter((e) => e.kind === 'block' && e.size[1] > 1 && e.size[2] < 1 && Math.abs(e.position[2] - z) <= 0.5);
    expect(lineZ(0).length + lineZ(4).length).toBeGreaterThan(0);
    for (const z of [0, 4]) expect(lineZ(z).every((e) => e.kind === 'block' && Math.abs(e.position[2] - z) < 1e-6)).toBe(true);
  });
  it('a room drawn over a building’s bays joins it as one room: no wall across the overlap, an opening there keeps its wall', () => {
    let doc = run(blank(), roomCommand(blank(), { x0: 0, y0: 0, x1: 1, y1: 0 }, 0));
    // A door on the building's north side over bay 1; the room drawn over bay 1 and north of the whole building.
    doc = run(doc, openingCommand(doc, { bay: [1, 0], side: 'N' }, 0, 'door'));
    const r = ok(roomCommand(doc, { x0: 1, y0: 0, x1: 2, y1: 1 }, 0));
    doc = applyCommand(doc, r.command);
    const all = buildingsOn(doc);
    expect(all).toHaveLength(1);
    const st = all[0]!.def.building.storeys[0]!;
    expect([...st.bays].sort()).toEqual(['0,0', '1,0', '1,1', '2,0', '2,1'].sort());
    // The union is one open space: bay 1's east side (the old outline under the room) stands open; the door on its
    // north side stays, standing in its wall.
    expect(st.edges).toEqual({ '1,0:N': { style: 'door', door: { press: true } } });
    expect(doorwaysOf(doc)).toHaveLength(1);
  });
  it('a preset placed against a room, and against another preset, joins them: one building, one wall', () => {
    let doc = run(blank(), roomCommand(blank(), { x0: 0, y0: 0, x1: 1, y1: 1 }, 0));
    // Cell (1, 0) is bays 2 and 3 east of the room (cell 0: bays 0 and 1).
    doc = run(doc, placePresetCommand(doc, 'core.corner', 1, 0, 0, 0));
    expect(buildingsOn(doc)).toHaveLength(1);
    doc = run(doc, placePresetCommand(doc, 'core.corridor_clear', 1, 1, 0, 0));
    doc = run(doc, placePresetCommand(doc, 'core.corridor_clear', 2, 1, 0, 0));
    expect(buildingsOn(doc)).toHaveLength(1);
    expect(doc.setPieceDefs).toHaveLength(1);
    // The line between the room and the corner (x = 4 m, two bay edges): one wall on each, none doubled.
    expect(wallsOnX(doc, 4, -4, 4).length).toBe(2);
  });
  it('an existing map whose buildings touch: one wall drawn on each shared edge, an opening on either side drawn once', () => {
    // Two buildings side by side as an older MapMaker left them (no merge): built apart, then put on one map.
    const a = run(blank(), roomCommand(blank(), { x0: 0, y0: 0, x1: 1, y1: 1 }, 0));
    const lone = run(blank(), roomCommand(blank(), { x0: 2, y0: 0, x1: 3, y1: 1 }, 0));
    const b = { ...lone.setPieces![0]!, id: 'bld_b', piece: 'local.building_2' };
    const bDef = { ...lone.setPieceDefs![0]!, id: 'local.building_2' };
    let doc: MapDocument = { ...a, setPieces: [...a.setPieces!, b], setPieceDefs: [...a.setPieceDefs!, bDef] };
    // Each draws its own outline wall on x = 4 (bays 1 | 2), so the line had two; now the first placed draws it.
    const before = edgesLeftToNeighbours(doc.setPieces!, new Map(doc.setPieceDefs!.map((d) => [d.id, d])));
    expect([...before.keys()]).toEqual(['bld_b']);
    expect([...before.get('bld_b')!.get(0)!].sort()).toEqual(['v0,0', 'v0,1']);
    expect(wallsOnX(doc, 4, -4, 4).length).toBe(2);
    expect(coplanarOverlaps(buildMapGeometry(played(doc))).length).toBe(0);
    // A door on the second building's side of that line: it draws the door, the first building leaves its wall.
    doc = run(doc, openingCommand(doc, { bay: [2, 0], side: 'W' }, 0, 'door'));
    expect(doorwaysOf(doc)).toHaveLength(1);
    expect(wallsOnX(doc, 4, -4, 0).length).toBe(1);
    expect(played(doc).entities.filter((e) => e.kind === 'door')).toHaveLength(1);
    // Moved apart they draw their own walls again (derive-time: nothing was stored).
    const apart = { ...doc, setPieces: [doc.setPieces![0]!, { ...doc.setPieces![1]!, x: 3 }] };
    expect(edgesLeftToNeighbours(apart.setPieces!, new Map(apart.setPieceDefs!.map((d) => [d.id, d]))).size).toBe(0);
  });
  it('a room touching an older map’s two touching buildings merges them, the door on their line kept once', () => {
    const a = run(blank(), roomCommand(blank(), { x0: 0, y0: 0, x1: 1, y1: 1 }, 0));
    const lone = run(blank(), roomCommand(blank(), { x0: 2, y0: 0, x1: 3, y1: 1 }, 0));
    let doc: MapDocument = { ...a, setPieces: [...a.setPieces!, { ...lone.setPieces![0]!, id: 'bld_b', piece: 'local.building_2', rotation: 2 as const, x: 1, y: 0 }], setPieceDefs: [...a.setPieceDefs!, { ...lone.setPieceDefs![0]!, id: 'local.building_2' }] };
    // (Turned half round about its anchor cell, the second building still covers bays 2..3: its frame is turned.)
    doc = run(doc, openingCommand(doc, { bay: [2, 1], side: 'W' }, 0, 'door'));
    doc = run(doc, roomCommand(doc, { x0: 0, y0: 2, x1: 3, y1: 2 }, 0));
    const all = buildingsOn(doc);
    expect(all).toHaveLength(1);
    expect(all[0]!.def.building.storeys[0]!.bays).toHaveLength(12);
    expect(doorwaysOf(doc)).toHaveLength(1);
    expect(wallsOnX(doc, 4, -4, 4).length).toBeGreaterThan(0);
    expect(coplanarOverlaps(buildMapGeometry(played(doc))).length).toBe(0);
  });
});

describe('a stair brings a small landing floor (owner 2026-12-05, "Small landing"; no walls or ceiling)', () => {
  /** A big hall, 4 × 3 bays (map bays 0..3, 0..2), with a stair in its south-west bay climbing east. */
  const hall = () => {
    const before = run(blank(), roomCommand(blank(), { x0: 0, y0: 0, x1: 3, y1: 2 }, 0));
    const r = ok(stairCommand(before, 0, 0, 0, 'straight', 'E'));
    return { doc: applyCommand(before, r.command), r, before };
  };
  type Part = ReturnType<typeof buildingsOn>[number]['def']['parts'][number];
  type Block = Extract<Part, { kind: 'block' }>;
  const role = (d: MapDocument, name: string): Block[] => buildingsOn(d)[0]!.def.parts.filter((p): p is Block => p.kind === 'block' && !!p.material && typeof p.material === 'object' && 'role' in p.material && p.material.role === name);
  /** Every outline edge of these bays left open (a Floor's: no walls). */
  const allOpen = (bays: string[]) => {
    const set = new Set(bays);
    const out: Record<string, string> = {};
    for (const k of bays) {
      const [x, y] = k.split(',').map(Number) as [number, number];
      for (const side of ['N', 'E', 'S', 'W'] as const) {
        const key = canonicalEdgeKey(set, gridEdgeOf(x, y, side));
        const [dx, dy] = ({ N: [0, 1], E: [1, 0], S: [0, -1], W: [-1, 0] } as const)[side];
        if (key && !set.has(`${x + dx},${y + dy}`)) out[key] = 'open';
      }
    }
    return out;
  };
  it('the storey above is a landing floor: the stairwell and the bay it arrives in, no walls, no roof; it validates and plays', () => {
    const { doc, r, before } = hall();
    expect(r.landing).toBe('new');
    const up = buildingsOn(doc)[0]!.def.building.storeys.find((s) => s.z === 1)!;
    expect(up).toEqual({ z: 1, bays: ['0,0', '1,0', '2,0'], edges: allOpen(['0,0', '1,0', '2,0']) });
    // Nothing stands on Level 1 but the hall's parapet (1 m) round its own roof: no walls on the landing.
    expect(role(doc, 'stone').filter((p) => p.position[1] >= 4 && p.size[1] > 1)).toEqual([]);
    // Its floor: the arrival bay (the stairwell open); no roof over it (Level 2); the hall's roof over the rest (9 bays).
    const area = (ps: Block[]) => ps.reduce((a, p) => a + p.size[0] * p.size[2], 0);
    expect(area(role(doc, 'floor').filter((p) => p.position[1] === 3.5))).toBe(16);
    expect(role(doc, 'roof').filter((p) => p.position[1] > 4)).toEqual([]);
    expect(area(role(doc, 'roof').filter((p) => p.position[1] < 4))).toBe(9 * 16);
    // A valid set piece, a map that loads and plays, no two faces on one plane.
    expect(checkSetPieceDefinition(buildingsOn(doc)[0]!.def)).toEqual([]);
    const map = played(doc);
    const boxes = [...buildMapGeometry(map), ...buildMapDecor(map)];
    expect(coplanarOverlaps(boxes, { faces: visibleFaces(boxes) })).toEqual([]);
    // One undo step.
    expect(applyCommand(doc, invertCommand(r.command))).toEqual(before);
  });
  it('the rest of the level drawn with Room joins the landing (one building; a room keeps its wall on the shared edge)', () => {
    const { doc } = hall();
    const north = run(doc, roomCommand(doc, { x0: 0, y0: 1, x1: 3, y1: 2 }, 1));
    expect(buildingsOn(north)).toHaveLength(1);
    const upN = buildingsOn(north)[0]!.def.building.storeys.find((s) => s.z === 1)!;
    expect(upN.bays).toHaveLength(11);
    expect(upN.edges).toMatchObject({ '0,0:N': 'wall', '1,0:N': 'wall', '2,0:N': 'wall', '0,0:S': 'open', '2,0:E': 'open' });
    // Drawn over the landing's arrival bay: it takes the landing in, one room, no wall across.
    const over = run(doc, roomCommand(doc, { x0: 2, y0: 0, x1: 3, y1: 2 }, 1));
    const upO = buildingsOn(over)[0]!.def.building.storeys.find((s) => s.z === 1)!;
    expect(buildingsOn(over)).toHaveLength(1);
    expect(upO.bays).toHaveLength(8);
    expect(Object.values(upO.edges ?? {}).includes('wall')).toBe(false);
  });
  it('a flight against the far wall arrives beside its top; a ladder over its wall, else beside it; a storey there already is joined', () => {
    // A 3 × 2 hall, the flight from (1, 0) climbing east to the outline: it arrives in (2, 1), beside its top.
    let doc = run(blank(), roomCommand(blank(), { x0: 0, y0: 0, x1: 2, y1: 1 }, 0));
    doc = run(doc, stairCommand(doc, 1, 0, 0, 'straight', 'E'));
    expect(buildingsOn(doc)[0]!.def.building.storeys[1]).toEqual({ z: 1, bays: ['1,0', '2,0', '2,1'], edges: allOpen(['1,0', '2,0', '2,1']) });
    // A ladder in a two-bay room against its north wall: no bay over the wall, so the bay beside it.
    let lad = run(blank(), roomCommand(blank(), { x0: 0, y0: 0, x1: 1, y1: 0 }, 0));
    lad = run(lad, stairCommand(lad, 0, 0, 0, 'ladder'));
    expect(buildingsOn(lad)[0]!.def.building.storeys[1]!.bays).toEqual(['0,0', '1,0']);
    expect(checkSetPieceDefinition(buildingsOn(lad)[0]!.def)).toEqual([]);
    // A second stair onto a storey already there: its stairwell and arrival bay join it.
    const { doc: h } = hall();
    const second = ok(stairCommand(h, 0, 2, 0, 'straight', 'E'));
    expect(second.landing).toBe('joins');
    const up = buildingsOn(applyCommand(h, second.command))[0]!.def.building.storeys.find((s) => s.z === 1)!;
    expect(up.bays).toEqual(['0,0', '1,0', '2,0', '0,2', '1,2', '2,2']);
  });
  it('maps made before keep their upper storeys: they are stored, derived as they were (a whole storey copied by an older stair)', () => {
    const old: BuildingData = {
      roof: 'flat',
      storeys: [
        { z: 0, bays: ['0,0', '1,0', '2,0', '0,1', '1,1', '2,1'], stairs: [{ kind: 'straight', bay: '0,0', dir: 'E', storeys: 1 }] },
        { z: 1, bays: ['0,0', '1,0', '2,0', '0,1', '1,1', '2,1'] },
      ],
    };
    const def = buildingDefinition('local.old_hall', 'Old hall', old);
    const doc: MapDocument = { ...blank(), setPieceDefs: [def], setPieces: [{ id: 'bld_old', piece: def.id, x: 0, y: 0, z: 0, rotation: 0, mirror: false }] };
    const { doc: back } = migrateMapDocument(JSON.parse(serializeMap(doc)));
    expect((back as MapDocument).setPieceDefs![0]!.building).toEqual(old);
    expect(played(doc).setPieces ?? []).toBeDefined();
    expect(deriveBuilding(old).parts).toEqual(def.parts);
    // Level 1's floor: all six bays but the stairwell.
    const floors = deriveBuilding(old).parts.filter((p) => p.kind === 'block' && p.position[1] === 3.5 && p.size[1] === 0.5);
    expect(floors.reduce((a, p) => a + (p.kind === 'block' ? p.size[0] * p.size[2] : 0), 0)).toBe(4 * 16);
  });
});

describe('format v60', () => {
  it('migrates v59 maps as they are', () => {
    const doc = { ...JSON.parse(serializeMap(blank())), formatVersion: 59 };
    const { doc: out, fromVersion } = migrateMapDocument(doc);
    expect(fromVersion).toBe(59);
    expect(out.formatVersion).toBe(MAP_FORMAT_VERSION);
    expect(MAP_FORMAT_VERSION).toBeGreaterThanOrEqual(60);
    expect({ ...out, formatVersion: 59 }).toEqual(doc);
  });
  it('a reader that knows only parts plays a building: the expansion of its parts, the `building` choices ignored', () => {
    let doc = run(blank(), roomCommand(blank(), { x0: 1, y0: 1, x1: 2, y1: 2 }, 0));
    doc = run(doc, openingCommand(doc, { bay: [1, 1], side: 'S' }, 0, 'door'));
    const asPlayed = buildMapGeometry(played(doc));
    const partsOnly: MapDocument = { ...doc, setPieceDefs: doc.setPieceDefs!.map(({ building: _b, ...d }) => d) };
    expect(buildMapGeometry(played(partsOnly))).toEqual(asPlayed);
    expect(asPlayed.length).toBeGreaterThan(8);
    // The half-cell offset moves it: bay (1, 1) is x 0 … 4.
    const floor = asPlayed.find((b) => b.max[1] === 0 && b.min[1] === -0.5)!;
    expect([floor.min[0], floor.max[0], floor.min[2], floor.max[2]]).toEqual([0, 8, 0, 8]);
  });
});

describe('Convert to parts', () => {
  /** Whether a point is inside any box (turned boxes left out: buildings and plain rooms have none). */
  const inside = (boxes: readonly WorldBox[], p: readonly number[]) => boxes.some((b) => p[0]! > b.min[0] + 1e-4 && p[0]! < b.max[0] - 1e-4 && p[1]! > b.min[1] + 1e-4 && p[1]! < b.max[1] - 1e-4 && p[2]! > b.min[2] + 1e-4 && p[2]! < b.max[2] - 1e-4);
  const sameVolume = (a: readonly WorldBox[], b: readonly WorldBox[], lo: number[], hi: number[], step = 0.25) => {
    const diff: number[][] = [];
    for (let x = lo[0]! + step / 2; x < hi[0]!; x += step) for (let y = lo[1]! + step / 2; y < hi[1]!; y += step) for (let z = lo[2]! + step / 2; z < hi[2]!; z += step) if (inside(a, [x, y, z]) !== inside(b, [x, y, z])) diff.push([x, y, z]);
    return diff;
  };
  for (const [name, tile] of [
    ['a Room with a door, windows and a wall', { id: 'room1', tile: 'core.room', x: 1, y: 2, z: 0, rotation: 0, edges: { '0,0,0:S': 'door', '0,0,0:E': 'window', '0,0,0:W': 'windows', '0,0,0:N': 'wall' } }],
    ['a turned Room with an archway', { id: 'room2', tile: 'core.room', x: -2, y: 0, z: 1, rotation: 1, edges: { '0,0,0:S': 'arch', '0,0,0:N': 'wide' } }],
  ] as [string, TilePlacement][]) {
    it(`${name}: the building collides exactly as the tile did`, () => {
      const d0 = blank();
      const doc = { ...d0, classicStructure: { ...d0.classicStructure, tiles: [tile] } };
      const r = ok(convertTileCommand(doc, tile.id));
      const after = applyCommand(doc, r.command);
      expect(after.classicStructure.tiles).toHaveLength(0);
      const a = solids(buildMapGeometry(played(doc)));
      const b = solids(buildMapGeometry(played(after)));
      const [cx, cy, cz] = [tile.x * 8, tile.z * 4, tile.y * 8];
      expect(sameVolume(a, b, [cx - 4.5, cy - 1, cz - 4.5], [cx + 4.5, cy + 4.5, cz + 4.5])).toEqual([]);
    });
  }
});

describe('the 100 ms per edit gate (derive is per building)', () => {
  it('an edit to one building on a map of 60 buildings re-derives only it, well within 100 ms', () => {
    let doc = blank();
    for (let i = 0; i < 60; i++) {
      const x = (i % 10) * 8 - 40;
      const y = Math.floor(i / 10) * 8 - 24;
      doc = run(doc, roomCommand(doc, { x0: x, y0: y, x1: x + 4, y1: y + 4 }, 0));
    }
    expect(buildingsOn(doc)).toHaveLength(60);
    const t0 = performance.now();
    const next = run(doc, openingCommand(doc, { bay: [-40, -24], side: 'S' }, 0, 'door'));
    const ms = performance.now() - t0;
    expect(buildingsOn(next)).toHaveLength(60);
    expect(ms).toBeLessThan(100);
    expect(BAY).toBe(4);
  });
});

describe('an opening on a wall cut back at a corner', () => {
  // MapMaker phase 1 step 2: a round arch in an inside wall that starts at the outline wall's face ran into that wall
  // (its jamb gone, half its ring inside it, the outline door's trim showing in the arch).
  it('keeps an arch\'s trim off the walls across its run when the stretch between them is too short for it', () => {
    // An inside wall cut back at the outline wall, with a round arch (its ring 4 m across, the wall 3.5 m); an arched
    // door in the outline wall between that inside wall and the outline corner (3.25 m between their faces).
    let doc = run(blank(), roomCommand(blank(), { x0: 1, y0: 1, x1: 3, y1: 2 }, 0));
    doc = run(doc, wallCommand(doc, [{ bay: [2, 1], side: 'E' }], 0));
    doc = run(doc, openingCommand(doc, { bay: [2, 1], side: 'E' }, 0, 'arch_round'));
    doc = run(doc, openingCommand(doc, { bay: [3, 1], side: 'S' }, 0, 'door_arched'));
    const map = played(doc);
    const walls = map.entities.filter((e): e is Extract<typeof e, { kind: 'block' }> => e.kind === 'block' && e.size[1] >= 3 && Math.min(e.size[0], e.size[2]) <= 0.6);
    const arched = walls.filter((e) => e.doorways?.length);
    expect(arched.map((e) => e.doorways![0]!.style).sort()).toEqual(['arch_round', 'door_arched']);
    const along = (e: { size: readonly [number, number, number] }) => (e.size[0] >= e.size[2] ? 'x' : 'z');
    const boxes = buildMapDecor(map);
    for (const e of arched) {
      const trim = boxes.filter((b) => b.sourceId === e.id);
      // (Cut off where it would run into the wall, or into the corner's post: the same on every side of the building.)
      expect(trim.length, e.doorways![0]!.style).toBeGreaterThan(3);
      for (const w of walls) {
        if (along(w) === along(e)) continue;
        const [lo, hi] = [w.position.map((v, i) => v - w.size[i]! / 2), w.position.map((v, i) => v + w.size[i]! / 2)];
        for (const b of trim) {
          const { min, max } = boxBounds(b);
          const into = Math.min(...[0, 1, 2].map((i) => Math.min(max[i]!, hi[i]!) - Math.max(min[i]!, lo[i]!)));
          expect(into, `${e.doorways![0]!.style} trim into the wall across at ${w.position.join()}`).toBeLessThan(1e-3);
        }
      }
    }
  });

  it('moves off the crossing wall just far enough for its ring and frames', () => {
    let doc = run(blank(), roomCommand(blank(), { x0: 1, y0: 1, x1: 3, y1: 2 }, 0));
    doc = run(doc, wallCommand(doc, [{ bay: [2, 1], side: 'E' }], 0));
    doc = run(doc, wallCommand(doc, [{ bay: [2, 2], side: 'E' }], 0));
    doc = run(doc, openingCommand(doc, { bay: [2, 1], side: 'E' }, 0, 'arch_round'));
    const map = played(doc);
    const wall = map.entities.find((e) => e.kind === 'block' && e.doorways?.some((d) => d.style === 'arch_round'));
    if (wall?.kind !== 'block') throw new Error('no arched wall');
    // The wall runs z 0.5..4 (the outline wall takes 0..0.5); the arch's ring reaches 2 m each way, more than the
    // wall's 3.5 m, so the arch sits in the middle and its block stops short of the ring's stones that would run into
    // the outline wall: a plain block fills the wall from that wall's face to it.
    const ends = [wall.position[2] - wall.size[2] / 2, wall.position[2] + wall.size[2] / 2];
    expect(ends[0]).toBeGreaterThan(0.5);
    expect(ends[1]).toBeCloseTo(4, 2);
    // (v63: the T's post stands 0.1 m out from the outline wall's face: the arch is in the middle of 0.6..4.)
    expect(wall.position[2] + wall.doorways![0]!.at).toBeCloseTo(2.3, 2);
    const stub = map.entities.find((e) => e.kind === 'block' && e !== wall && Math.abs(e.position[0] - wall.position[0]) < 1e-6 && e.position[2] < wall.position[2] && e.position[2] > 0.5);
    if (stub?.kind !== 'block') throw new Error('no plain block before the arch');
    expect(stub.position[2] - stub.size[2] / 2).toBeCloseTo(0.6, 3);
    expect(stub.position[2] + stub.size[2] / 2).toBeCloseTo(ends[0]!, 3);
    // Its trim keeps off the outline wall (no stone of the ring stands out over that wall's face); at the other end it
    // meets the wall on along its line, inside it.
    const boxes = buildMapDecor(map).filter((b) => b.sourceId === wall.id);
    expect(boxes.length).toBeGreaterThan(10);
    for (const b of boxes) {
      const { min, max } = boxBounds(b);
      expect(min[2]).toBeGreaterThan(0.5 - 1e-6);
      expect(max[2]).toBeLessThan(4.25);
    }
  });

  // A door in the one-bay wall of a room walled off in a corner: its frame only just ran into the walls across, the
  // plain blocks beside it came out 6 mm along, and a map block is 5 cm at least: such a map could be neither drawn nor,
  // once saved, opened again (2026-12-22).
  type Corner = 'SW' | 'SE' | 'NW' | 'NE';
  /** A room of `n` × `m` bays with one of `w` × `h` walled off in a corner, and an opening in the last bay of one of its two walls. */
  const cornerRoom = (n: number, m: number, w: number, h: number, corner: Corner, wall: 'north to south' | 'east to west', style: BuildingEdgeStyle, posts?: PostLook): MapDocument => {
    const [toN, toE] = [corner[0] === 'S', corner[1] === 'W'];
    const bays = (count: number, of: number, up: boolean) => Array.from({ length: count }, (_, k) => (up ? k : of - 1 - k));
    const [xs, ys] = [bays(w, n, toE), bays(h, m, toN)];
    const [x, y] = [xs.at(-1)!, ys.at(-1)!];
    const across = (bay: [number, number]) => ({ bay, side: toN ? ('N' as const) : ('S' as const) });
    const up = (bay: [number, number]) => ({ bay, side: toE ? ('E' as const) : ('W' as const) });
    let doc = run(blank(), roomCommand(blank(), { x0: 0, y0: 0, x1: n - 1, y1: m - 1 }, 0));
    doc = run(doc, wallCommand(doc, [...xs.map((bx) => across([bx, y])), ...ys.map((by) => up([x, by]))], 0));
    if (posts) doc = run(doc, setPostsCommand(doc, doc.setPieces![0]!.id, posts));
    return run(doc, openingCommand(doc, wall === 'east to west' ? across([x, y]) : up([x, y]), 0, style));
  };
  const rooms: [n: number, m: number, w: number, h: number][] = [[2, 2, 1, 1], [3, 3, 1, 1], [3, 3, 2, 1], [3, 3, 1, 2], [4, 3, 1, 1], [4, 3, 2, 1], [4, 3, 1, 2]];

  it('a door in the one-bay wall of a room walled off in a corner is drawn, whatever the room, the corner and the wall', () => {
    const undrawn: string[] = [];
    let cases = 0;
    for (const [n, m, w, h] of rooms) {
      for (const corner of ['SW', 'SE', 'NW', 'NE'] as const) {
        for (const wall of ['north to south', 'east to west'] as const) {
          if ((wall === 'east to west' ? w : h) !== 1) continue;
          cases++;
          try {
            expandSetPieces(cornerRoom(n, m, w, h, corner, wall, 'door'), builtInSetPieces());
          } catch {
            undrawn.push(`${n} × ${m} bays, ${w} × ${h} walled off at ${corner}, the wall ${wall}`);
          }
        }
      }
    }
    expect(cases).toBe(40);
    expect(undrawn).toEqual([]);
  });

  it('and its map, once saved, opens again: in MapMaker and in play', () => {
    const doc = cornerRoom(2, 2, 1, 1, 'SW', 'north to south', 'door');
    const editing = loadMap(serializeMap(doc), undefined, { forEditing: true, openWithErrors: true });
    expect(editing.ok ? [] : editing.issues.map((e) => e.message)).toEqual([]);
    const doors = played(doc).entities.filter((e) => e.kind === 'block' && e.doorways?.some((d) => d.style === 'door'));
    expect(doors).toHaveLength(1);
  });

  it('every block of a wall is 5 cm along at least, beside every kind of opening and every look of posts', () => {
    const four = ['0,0', '1,0', '0,1', '1,1'];
    const places: [name: string, bays: string[], walls: Record<string, BuildingEdgeStyle>, at: string][] = [
      ['a room walled off in a corner, its wall north to south', four, { '0,0:N': 'wall' }, '0,0:E'],
      ['a room walled off in a corner, its wall east to west', four, { '0,0:E': 'wall' }, '0,0:N'],
      ['four rooms', four, { '0,0:N': 'wall', '1,0:N': 'wall', '0,1:E': 'wall' }, '0,0:E'],
      ['a room of one bay', ['0,0'], {}, '0,0:E'],
      ['two rooms side by side', ['0,0', '1,0'], {}, '0,0:E'],
    ];
    const thin: string[] = [];
    for (const [name, bays, walls, at] of places) {
      for (const style of BUILDING_EDGE_STYLES) {
        for (const posts of ['none', ...POST_LOOKS] as const) {
          const { parts } = deriveBuilding({ roof: 'flat', posts, storeys: [{ z: 0, bays, edges: { ...walls, [at]: style } }] });
          const least = Math.min(...parts.flatMap((p) => (p.kind === 'block' ? [p.size[0], p.size[2]] : [])));
          if (least < 0.05) thin.push(`${name}, ${style}, posts ${posts}: ${least} m`);
        }
      }
    }
    expect(thin).toEqual([]);
  });

  it('the plain block beside it is there for the frame that would run into the wall across: that stays off', () => {
    // (Timber posts: the middle of the frame's uprights is on the wall, 15 mm from its end. Without the plain blocks they
    // would be drawn, partly in the post.)
    const map = played(cornerRoom(2, 2, 1, 1, 'SW', 'north to south', 'door', 'timber'));
    const wall = map.entities.find((e) => e.kind === 'block' && e.doorways?.some((d) => d.style === 'door'));
    const frame = buildMapDecor(map).filter((b) => b.sourceId === wall!.id).map(boxBounds);
    expect(frame.length).toBeGreaterThan(0);
    expect(frame.filter((b) => b.max[1]! - b.min[1]! > 2)).toEqual([]);
  });
});
