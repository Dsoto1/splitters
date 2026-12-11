// MapMaker: Alt-click with Select picks one part of a building (editor/partPick.ts): the post at a corner, the wall on a
// bay edge, the stair on a bay, else the floor or ceiling; Delete takes out just that part through eraseCommand.
import { describe, expect, it } from 'vitest';
import {
  applyCommand,
  buildingPartAt,
  buildingsOn,
  edgeStyleAt,
  eraseCommand,
  mapBayCentre,
  newMapDocument,
  partTargetName,
  roomCommand,
  slabPartAt,
  stairCommand,
  stairOn,
  type EditCommand,
  type MapDocument,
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

/** A 3 × 2 bay building three levels high, a stair from the ground level at bay (0, 0) (the owner's case). */
function threeLevels(): MapDocument {
  const rect = { x0: 0, y0: 0, x1: 2, y1: 1 };
  let doc = run(blank(), roomCommand(blank(), rect, 0));
  doc = run(doc, roomCommand(doc, rect, 1));
  doc = run(doc, roomCommand(doc, rect, 2));
  doc = run(doc, stairCommand(doc, 0, 0, 0));
  expect(buildingsOn(doc)).toHaveLength(1);
  return doc;
}

describe('one part of a building (Alt-click with Select)', () => {
  const doc = threeLevels();
  const [cx, cz] = mapBayCentre(2, 1);

  it('the middle of a bay is its floor; a bay with the stair is the stair', () => {
    expect(buildingPartAt(doc, cx, cz, 0)).toEqual({ kind: 'floor', bay: [2, 1] });
    expect(buildingPartAt(doc, cx, cz, 1)).toEqual({ kind: 'floor', bay: [2, 1] });
    const [sx, sz] = mapBayCentre(0, 0);
    expect(stairOn(doc, 0, 0, 0)).toBe(true);
    expect(buildingPartAt(doc, sx, sz, 0)).toEqual({ kind: 'stair', bay: [0, 0] });
    // The Build tool's Erase asks for the bay there (its stair first, in eraseCommand).
    expect(buildingPartAt(doc, cx, cz, 0, undefined, { inner: 'bay' })).toEqual({ kind: 'bay', bay: [2, 1] });
  });

  it('near an outer edge is its wall; near an inner edge with no wall the floor (Erase: the edge, and says why not)', () => {
    expect(edgeStyleAt(doc, { bay: [2, 1], side: 'E' }, 0)).toBe('wall');
    expect(buildingPartAt(doc, cx + 1.8, cz, 0)).toEqual({ kind: 'edge', edge: { bay: [2, 1], side: 'E' } });
    expect(edgeStyleAt(doc, { bay: [2, 1], side: 'W' }, 0)).toBeNull();
    expect(buildingPartAt(doc, cx - 1.8, cz, 0)).toEqual({ kind: 'floor', bay: [2, 1] });
    expect(buildingPartAt(doc, cx - 1.8, cz, 0, undefined, { inner: 'bay', anyEdge: true })).toEqual({ kind: 'edge', edge: { bay: [2, 1], side: 'W' } });
  });

  it('a slab is the floor of its level, or (the roof) the ceiling of the level under it', () => {
    expect(slabPartAt(doc, cx, 4, cz)).toEqual({ target: { kind: 'floor', bay: [2, 1] }, level: 1 });
    expect(slabPartAt(doc, cx, 3.6, cz)).toEqual({ target: { kind: 'floor', bay: [2, 1] }, level: 1 });
    expect(slabPartAt(doc, cx, 12, cz)).toEqual({ target: { kind: 'ceiling', bay: [2, 1] }, level: 2 });
    expect(slabPartAt(doc, cx, 0, cz)).toEqual({ target: { kind: 'floor', bay: [2, 1] }, level: 0 });
  });

  it('names a part for the inspector', () => {
    expect(partTargetName({ kind: 'floor', bay: [1, 1] })).toBe('Floor');
    expect(partTargetName({ kind: 'edge', edge: { bay: [1, 1], side: 'N' } }, 'wall')).toBe('North wall');
    expect(partTargetName({ kind: 'edge', edge: { bay: [1, 1], side: 'W' } }, 'window_arched')).toBe('West opening (window arched)');
  });
});

describe('Delete with one part picked: eraseCommand on just that part (one undo step)', () => {
  it('a floor tile next to the stair goes, the rest of the building stays', () => {
    const doc = threeLevels();
    const [x, z] = mapBayCentre(1, 1);
    const target = buildingPartAt(doc, x, z, 1);
    expect(target).toEqual({ kind: 'floor', bay: [1, 1] });
    const r = eraseCommand(doc, target, 1);
    const after = run(doc, r);
    const b = buildingsOn(after)[0]!;
    // Still one building, every storey and bay kept; level 1 has no floor on that bay now.
    expect(buildingsOn(after)).toHaveLength(1);
    expect(b.def.building.storeys.map((s) => s.bays.length)).toEqual(buildingsOn(doc)[0]!.def.building.storeys.map((s) => s.bays.length));
    expect(b.def.building.storeys.find((s) => s.z === 1)!.noFloor?.length).toBe(1);
    // Picked again there, the slab is now the ceiling of the level under it (the floor is gone).
    expect(buildingPartAt(after, x, z, 1)).toEqual({ kind: 'ceiling', bay: [1, 1] });
  });

  it('refusals come back as reasons, not throws: the stair first, a ceiling that is the floor above', () => {
    const doc = threeLevels();
    expect(eraseCommand(doc, { kind: 'floor', bay: [0, 0] }, 0)).toEqual({ error: 'A stair stands here: Erase the stair first' });
    const r = eraseCommand(doc, { kind: 'ceiling', bay: [2, 1] }, 0);
    expect('error' in r && r.error).toMatch(/floor on the level above/);
  });

  it('a wall picked goes (an outer wall is left open)', () => {
    const doc = threeLevels();
    const [cx, cz] = mapBayCentre(2, 1);
    const target = buildingPartAt(doc, cx + 1.8, cz, 2);
    expect(target.kind).toBe('edge');
    const after = run(doc, eraseCommand(doc, target, 2));
    expect(edgeStyleAt(after, { bay: [2, 1], side: 'E' }, 2)).toBeNull();
    expect(edgeStyleAt(after, { bay: [2, 1], side: 'E' }, 1)).toBe('wall');
  });
});
