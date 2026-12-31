// MapMaker 1.5 part B2, free building (docs/STRUCTURE_DESIGNER.md section 16; QUEUE plan item 1.5, "Part B scope" (2);
// map format v62): every part anywhere. A Wall, Opening, Stair, Ceiling or Roof on open ground starts a small structure
// of its own and joins a building it touches (one wall between); a Room is floor + walls + ceiling, each then taken out
// or put back on its own (Erase by part); v62 migrate, the lists through a merge, a turn and the designer's shift.
import { describe, expect, it } from 'vitest';
import {
  MAP_FORMAT_VERSION,
  applyCommand,
  buildMapGeometry,
  buildingsOn,
  ceilingCommand,
  checkSetPieceDefinition,
  coplanarOverlaps,
  deriveBuilding,
  eraseCommand,
  isBuildNote,
  invertCommand,
  loadMap,
  migrateMapDocument,
  newMapDocument,
  openingCommand,
  roomCommand,
  serializeMap,
  setRoofCommand,
  shiftBuilding,
  stairCommand,
  toMap,
  visibleFaces,
  wallCommand,
  wallGhostBoxes,
  builtInSetPieces,
  expandSetPieces,
  type BuildingData,
  type EditCommand,
  type MapDocument,
  type SetPiecePart,
} from '../src/index.ts';

const ok = <T,>(r: T | { error: string }): T => {
  if (r && typeof r === 'object' && 'error' in r) throw new Error(r.error);
  return r as T;
};
const blank = (): MapDocument => {
  const d = newMapDocument('Free');
  return { ...d, classicStructure: { ...d.classicStructure, tiles: [] } };
};
const run = (doc: MapDocument, r: { command: EditCommand } | { error: string }): MapDocument => applyCommand(doc, ok(r).command);
const played = (doc: MapDocument): MapDocument => {
  const r = loadMap(serializeMap(doc));
  if (!r.ok) throw new Error(r.issues.map((e) => e.message).join('; '));
  return r.map;
};
const only = (doc: MapDocument) => {
  const all = buildingsOn(doc);
  expect(all).toHaveLength(1);
  return all[0]!;
};
type Block = Extract<SetPiecePart, { kind: 'block' }>;
/** A building's blocks by what they are: floor slabs, roof slabs, and walls (stone, standing on the storey's floor line). */
const role = (p: Block) => (p.material && typeof p.material === 'object' ? p.material.role : undefined);
const blocks = (b: BuildingData) => {
  const all = deriveBuilding(b).parts.filter((p): p is Block => p.kind === 'block');
  return {
    floors: all.filter((p) => role(p) === 'floor'),
    roofs: all.filter((p) => role(p) === 'roof'),
    walls: all.filter((p) => role(p) === 'stone' && p.size[1] >= 3.4),
    parapets: all.filter((p) => role(p) === 'stone' && Math.abs(p.size[1] - 1) < 1e-6),
    doors: deriveBuilding(b).parts.filter((p) => p.kind === 'door'),
  };
};
const valid = (doc: MapDocument) => {
  for (const d of doc.setPieceDefs ?? []) expect(checkSetPieceDefinition(d)).toEqual([]);
  const map = played(doc);
  const boxes = buildMapGeometry(map);
  expect(coplanarOverlaps(boxes, { faces: visibleFaces(boxes) })).toEqual([]);
  return map;
};

describe('a part on open ground starts its own small structure', () => {
  it('a Wall: one bay on the pointer’s side, no floor, no ceiling, its other sides open; one wall block; undone in one step', () => {
    const doc0 = blank();
    const r = ok(wallCommand(doc0, [{ bay: [3, 3], side: 'N' }], 0));
    const doc = applyCommand(doc0, r.command);
    const b = only(doc);
    const st = b.def.building.storeys[0]!;
    expect(st.bays).toEqual(['0,0']);
    expect(st.noFloor).toEqual(['0,0']);
    expect(st.edges).toEqual({ '0,0:E': 'open', '0,0:S': 'open', '0,0:W': 'open' });
    const k = blocks(b.def.building);
    expect([k.floors.length, k.roofs.length, k.walls.length, k.parapets.length]).toEqual([0, 0, 1, 0]);
    // A full-height wall (4 m, nothing over it), on the bay's north edge (z 12 at map bay 3), inside the line.
    // (v63: its free ends' posts take 0.6 m at each end; the wall stops at them.)
    expect(k.walls[0]!.size).toEqual([2.8, 4, 0.5]);
    valid(doc);
    expect(applyCommand(doc, invertCommand(r.command))).toEqual(doc0);
  });

  it('a Wall run: its bays in a row, one wall along them; taking one edge out leaves the rest standing, no wall beside it', () => {
    let doc = run(blank(), wallCommand(blank(), [0, 1, 2].map((x) => ({ bay: [x, 1] as [number, number], side: 'S' as const })), 0));
    let b = only(doc);
    expect(b.def.building.storeys[0]!.bays).toHaveLength(3);
    expect(blocks(b.def.building).walls).toHaveLength(3);
    valid(doc);
    // The middle edge erased: its bay goes (nothing left on it), the two either side keep their open sides.
    doc = run(doc, eraseCommand(doc, { kind: 'edge', edge: { bay: [1, 1], side: 'S' } }, 0));
    b = only(doc);
    expect(b.def.building.storeys[0]!.bays).toHaveLength(2);
    expect(blocks(b.def.building).walls).toHaveLength(2);
    valid(doc);
    // The last two edges: the building is gone.
    doc = run(doc, eraseCommand(doc, { kind: 'edge', edge: { bay: [0, 1], side: 'S' } }, 0));
    doc = run(doc, eraseCommand(doc, { kind: 'edge', edge: { bay: [2, 1], side: 'S' } }, 0));
    expect(buildingsOn(doc)).toHaveLength(0);
  });

  it('a Wall touching a building joins it: one building, one wall between them, no floor laid under the new wall', () => {
    let doc = run(blank(), roomCommand(blank(), { x0: 0, y0: 0, x1: 1, y1: 0 }, 0));
    // A wall going on east from the room's east side, on the bay next to it (its north edge).
    doc = run(doc, wallCommand(doc, [{ bay: [2, 0], side: 'N' }, { bay: [3, 0], side: 'N' }], 0));
    const b = only(doc);
    const st = b.def.building.storeys[0]!;
    expect(st.bays).toHaveLength(4);
    expect(st.noFloor).toEqual(['2,0', '3,0']);
    const k = blocks(b.def.building);
    expect(k.floors).toHaveLength(1);
    // The room's six outline walls (its east wall kept once) and the two new ones.
    expect(k.walls).toHaveLength(8);
    valid(doc);
  });

  it('an Opening on open ground brings its wall: a door stands on its own (its leaf hung), a wide one at a corner spans two bays', () => {
    let doc = run(blank(), openingCommand(blank(), { bay: [5, 5], side: 'E' }, 0, 'door'));
    let b = only(doc);
    expect(b.def.building.storeys[0]!.edges).toMatchObject({ '0,0:E': { style: 'door', door: { press: true } } });
    expect(blocks(b.def.building).doors).toHaveLength(1);
    valid(doc);
    doc = run(blank(), openingCommand(blank(), { bay: [5, 5], side: 'S' }, 0, 'wide', true));
    b = only(doc);
    expect(b.def.building.storeys[0]!.bays).toEqual(['0,0', '1,0']);
    expect(b.def.building.storeys[0]!.edges).toMatchObject({ '0,0:S': { style: 'wide', anchor: 'corner' } });
    valid(doc);
    expect(openingCommand(blank(), { bay: [5, 5], side: 'S' }, 0, 'wide')).toEqual({ error: expect.stringMatching(/Too wide for one bay/) });
    expect(openingCommand(blank(), { bay: [5, 5], side: 'S' }, 0, 'open')).toHaveProperty('error');
  });

  it('a Stair on open ground stands on a small floor of its own and brings its landing; one undo step', () => {
    const doc0 = blank();
    const r = ok(stairCommand(doc0, 4, 4, 0, 'straight', 'E'));
    expect(r).toMatchObject({ dir: 'E', landing: 'new', free: true });
    const doc = applyCommand(doc0, r.command);
    const b = only(doc);
    const [ground, up] = b.def.building.storeys;
    expect(ground!.bays).toHaveLength(3);
    expect(ground!.stairs).toEqual([{ kind: 'straight', bay: '0,0', dir: 'E', storeys: 1 }]);
    expect(up!.z).toBe(1);
    expect(up!.bays).toEqual(['0,0', '1,0', '2,0']);
    valid(doc);
    expect(applyCommand(doc, invertCommand(r.command))).toEqual(doc0);
    // A ladder: its bay and the one past the wall it stands against.
    const l = run(blank(), stairCommand(blank(), 4, 4, 0, 'ladder', 'N'));
    const lb = only(l).def.building.storeys[0]!;
    expect(lb.bays).toEqual(['0,0', '0,1']);
    expect(lb.edges).toMatchObject({ '0,0:N': 'wall' });
    valid(l);
  });

  it('a Ceiling on open ground: a slab at the storey’s top (a roof, with its parapet), no floor, no walls', () => {
    const doc = run(blank(), ceilingCommand(blank(), { x0: 0, y0: 0, x1: 1, y1: 1 }, 0));
    const b = only(doc);
    const st = b.def.building.storeys[0]!;
    expect(st.noFloor).toHaveLength(4);
    expect(st.ceiling).toHaveLength(4);
    const k = blocks(b.def.building);
    expect([k.floors.length, k.walls.length, k.roofs.length]).toEqual([0, 0, 1]);
    expect(k.roofs[0]!.position[1]).toBeCloseTo(3.5);
    expect(k.parapets.length).toBeGreaterThan(0);
    valid(doc);
    expect(ceilingCommand(doc, { x0: 0, y0: 0, x1: 1, y1: 1 }, 0)).toEqual({ error: expect.stringMatching(/ceiling here already/) });
  });

  it('a Ceiling over a Floor’s terrace roofs it; on the level above, the storey’s floor there is its ceiling already', () => {
    let doc = run(blank(), roomCommand(blank(), { x0: 0, y0: 0, x1: 1, y1: 0 }, 0, 'floor'));
    expect(blocks(only(doc).def.building).roofs).toHaveLength(0);
    doc = run(doc, ceilingCommand(doc, { x0: 0, y0: 0, x1: 1, y1: 0 }, 0));
    expect(blocks(only(doc).def.building).roofs).toHaveLength(1);
    valid(doc);
  });
});

describe('a Room is floor + walls + ceiling, each changed on its own', () => {
  const room = () => run(blank(), roomCommand(blank(), { x0: 0, y0: 0, x1: 1, y1: 0 }, 0));

  it('Erase floor takes out a bay’s floor only: its walls and ceiling stay; a Floor or Room brings it back', () => {
    let doc = room();
    doc = run(doc, eraseCommand(doc, { kind: 'floor', bay: [1, 0] }, 0));
    let b = only(doc);
    let k = blocks(b.def.building);
    // One floor slab left (the west bay), the roof still over both, the six walls.
    expect(k.floors.map((f) => f.size)).toEqual([[4, 0.5, 4]]);
    expect(k.roofs.map((f) => f.size)).toEqual([[8, 0.5, 4]]);
    expect(k.walls).toHaveLength(6);
    valid(doc);
    expect(eraseCommand(doc, { kind: 'floor', bay: [1, 0] }, 0)).toEqual({ error: expect.stringMatching(/No floor here/) });
    doc = run(doc, roomCommand(doc, { x0: 1, y0: 0, x1: 1, y1: 0 }, 0, 'floor'));
    b = only(doc);
    k = blocks(b.def.building);
    expect(k.floors.map((f) => f.size)).toEqual([[8, 0.5, 4]]);
    expect(b.def.building.storeys[0]!.noFloor).toBeUndefined();
  });

  it('Erase ceiling takes out a bay’s ceiling only; Ceiling puts it back (a Room drawn there changes nothing)', () => {
    let doc = room();
    doc = run(doc, eraseCommand(doc, { kind: 'ceiling', bay: [0, 0] }, 0));
    let k = blocks(only(doc).def.building);
    expect(k.roofs.map((f) => f.size)).toEqual([[4, 0.5, 4]]);
    expect(k.floors.map((f) => f.size)).toEqual([[8, 0.5, 4]]);
    expect(k.walls).toHaveLength(6);
    valid(doc);
    expect(eraseCommand(doc, { kind: 'ceiling', bay: [0, 0] }, 0)).toEqual({ error: expect.stringMatching(/No ceiling here/) });
    const back = run(doc, ceilingCommand(doc, { x0: 0, y0: 0, x1: 0, y1: 0 }, 0));
    expect(blocks(only(back).def.building).roofs.map((f) => f.size)).toEqual([[8, 0.5, 4]]);
    expect(only(back).def.building.storeys[0]!.noCeiling).toBeUndefined();
    // (Owner, 2026-12-11) a Room inside a building adds nothing where its floor is there: a note, not a ceiling.
    expect(isBuildNote(roomCommand(doc, { x0: 0, y0: 0, x1: 0, y1: 0 }, 0))).toBe(true);
  });

  it('floor, walls and ceiling all taken out: the bay goes, nothing stands there', () => {
    let doc = run(blank(), roomCommand(blank(), { x0: 0, y0: 0, x1: 0, y1: 0 }, 0));
    doc = run(doc, eraseCommand(doc, { kind: 'floor', bay: [0, 0] }, 0));
    doc = run(doc, eraseCommand(doc, { kind: 'ceiling', bay: [0, 0] }, 0));
    for (const side of ['N', 'E', 'S'] as const) doc = run(doc, eraseCommand(doc, { kind: 'edge', edge: { bay: [0, 0], side } }, 0));
    expect(only(doc).def.building.storeys[0]!.bays).toEqual(['0,0']);
    doc = run(doc, eraseCommand(doc, { kind: 'edge', edge: { bay: [0, 0], side: 'W' } }, 0));
    expect(buildingsOn(doc)).toHaveLength(0);
  });

  it('a stair’s bay and a stairwell keep their floor rules: no floor to take out there', () => {
    let doc = run(blank(), roomCommand(blank(), { x0: 0, y0: 0, x1: 2, y1: 0 }, 0));
    doc = run(doc, stairCommand(doc, 0, 0, 0, 'straight', 'E'));
    expect(eraseCommand(doc, { kind: 'floor', bay: [0, 0] }, 0)).toEqual({ error: expect.stringMatching(/stair stands here/) });
    expect(eraseCommand(doc, { kind: 'floor', bay: [1, 0] }, 1)).toEqual({ error: expect.stringMatching(/stairwell/) });
    // The ground storey's ceiling under Level 1's landing floor is that floor.
    expect(eraseCommand(doc, { kind: 'ceiling', bay: [2, 0] }, 0)).toEqual({ error: expect.stringMatching(/floor on the level above/) });
  });

  it('Roof on a building whose roof is None: Flat over these bays, its other rooms left without one', () => {
    let doc = run(blank(), roomCommand(blank(), { x0: 0, y0: 0, x1: 0, y1: 0 }, 0));
    doc = run(doc, roomCommand(doc, { x0: 2, y0: 0, x1: 2, y1: 0 }, 0));
    doc = run(doc, roomCommand(doc, { x0: 1, y0: 0, x1: 1, y1: 0 }, 0, 'floor'));
    const id = only(doc).placement.id;
    doc = run(doc, setRoofCommand(doc, id, 'none'));
    expect(blocks(only(doc).def.building).roofs).toHaveLength(0);
    doc = run(doc, ceilingCommand(doc, { x0: 0, y0: 0, x1: 0, y1: 0 }, 0, 'roof'));
    const b = only(doc).def.building;
    expect(b.roof).toBe('flat');
    expect(blocks(b).roofs.map((r) => r.position[0])).toEqual([-2]);
    valid(doc);
  });
});

describe('a wall on Level 1 over a one-storey building (owner, 2026-12-11: "why not just the wall?")', () => {
  const sp = (d: MapDocument) => buildMapGeometry(expandSetPieces(d, builtInSetPieces()).map).filter((b) => b.sourceId.startsWith('sp_'));
  const key = (b: { min: number[]; max: number[] }) => `${b.min.map((v) => v.toFixed(2))}|${b.max.map((v) => v.toFixed(2))}`;

  it('adds the wall alone: no floor, ceiling or roof; the building below as it was; the ghost is the wall and its posts', () => {
    const doc = run(blank(), roomCommand(blank(), { x0: 1, y0: 1, x1: 3, y1: 2 }, 0));
    const before = sp(doc);
    const was = new Set(before.map(key));
    for (const bay of [[1, 1], [2, 1], [3, 2]] as const) {
      for (const side of ['N', 'E', 'S', 'W'] as const) {
        const next = run(doc, wallCommand(doc, [{ bay, side }], 1));
        expect(buildingsOn(next)).toHaveLength(1);
        const st = only(next).def.building.storeys.find((s) => s.z === 1)!;
        expect(st.bays).toHaveLength(1);
        // No floor on Level 1 there, no ceiling or roof over it.
        expect(st.noFloor).toEqual(st.bays);
        expect(st.ceiling ?? []).toEqual([]);
        expect(only(next).def.building.storeys[0]).toEqual(only(doc).def.building.storeys[0]);
        const after = sp(next);
        const now = new Set(after.map(key));
        // Nothing of the building below goes or changes (its roof, parapet and walls stay).
        expect(before.filter((b) => !now.has(key(b)))).toEqual([]);
        const added = after.filter((b) => !was.has(key(b)));
        // The wall and its two end posts, standing on Level 1's floor height, and that is what the ghost shows.
        expect(added).toHaveLength(3);
        for (const b of added) expect(b.min[1]).toBeGreaterThanOrEqual(4 - 0.01);
        expect(wallGhostBoxes(added, [{ bay, side }], 1)).toEqual(added);
      }
    }
  });

  it("the ghost leaves out what a wall's join redraws elsewhere (a parapet split at a new corner)", () => {
    const wall = { min: [0.6, 4, 7.5], max: [3.4, 8, 8] };
    const post = { min: [0, 4, 7.4], max: [0.6, 8.14, 8] };
    const parapetElsewhere = { min: [4, 4, 0], max: [7.7, 5, 0.3] };
    const below = { min: [0.6, 0, 7.5], max: [3.4, 4, 8] };
    expect(wallGhostBoxes([wall, post, parapetElsewhere, below], [{ bay: [1, 2], side: 'N' }], 1)).toEqual([wall, post]);
  });
});

describe('format v62', () => {
  it('migrates v61 maps as they are; the lists survive a save and load and a parts-only reader plays the same', () => {
    let doc = run(blank(), roomCommand(blank(), { x0: 0, y0: 0, x1: 1, y1: 0 }, 0));
    doc = run(doc, eraseCommand(doc, { kind: 'floor', bay: [1, 0] }, 0));
    doc = run(doc, eraseCommand(doc, { kind: 'ceiling', bay: [0, 0] }, 0));
    doc = run(doc, wallCommand(doc, [{ bay: [4, 0], side: 'N' }], 0));
    const raw = { ...JSON.parse(serializeMap(blank())), formatVersion: 61 };
    const { doc: out, fromVersion } = migrateMapDocument(raw);
    expect(fromVersion).toBe(61);
    expect(MAP_FORMAT_VERSION).toBeGreaterThanOrEqual(62);
    expect({ ...out, formatVersion: 61 }).toEqual(raw);
    const r = loadMap(serializeMap(doc), undefined, { forEditing: true });
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    const sts = r.map.setPieceDefs!.flatMap((d) => d.building!.storeys);
    expect(sts.some((s) => s.noFloor?.length && s.ceiling?.length && s.noCeiling?.length)).toBe(true);
    const partsOnly: MapDocument = { ...doc, setPieceDefs: doc.setPieceDefs!.map(({ building: _b, ...d }) => d) };
    expect(buildMapGeometry(played(partsOnly))).toEqual(buildMapGeometry(played(doc)));
  });

  it('a building with the lists merged into a turned one keeps them in its frame; the designer’s shift moves them', () => {
    // A room turned a quarter (built, then its placement turned), a free wall touching it on the east.
    let doc = run(blank(), roomCommand(blank(), { x0: 0, y0: 0, x1: 1, y1: 1 }, 0));
    doc = run(doc, eraseCommand(doc, { kind: 'floor', bay: [0, 0] }, 0));
    const p = only(doc).placement;
    doc = applyCommand(doc, { kind: 'updateSetPieces', before: [p], after: [{ ...p, rotation: 1 }] });
    const floorArea = (d: MapDocument) => blocks(only(d).def.building).floors.reduce((a, f) => a + f.size[0] * f.size[2], 0);
    expect(floorArea(doc)).toBe(48);
    const turned = only(doc);
    expect(turned.def.building.storeys[0]!.noFloor).toEqual(['0,0']);
    // The bay east of the turned building's easternmost bay on the map: a wall stood there joins it.
    const onMap = turned.def.building.storeys[0]!.bays.map((k) => toMap(turned.placement, ...(k.split(',').map(Number) as [number, number])));
    const east = onMap.reduce((a, q) => (q[0] > a[0] ? q : a));
    doc = run(doc, wallCommand(doc, [{ bay: [east[0] + 1, east[1]], side: 'E' }], 0));
    const merged = only(doc).def.building.storeys[0]!;
    expect(merged.noFloor).toHaveLength(2);
    expect(merged.noFloor).toContain('0,0');
    expect(floorArea(doc)).toBe(48);
    valid(doc);
    const shifted = shiftBuilding(only(doc).def.building, 2, -1);
    expect(shifted.storeys[0]!.noFloor).toContain('2,-1');
  });
});
