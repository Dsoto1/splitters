// MapMaker: Alt-click with Select on a building picks one part (editor/partPick.ts): the face the pointer's ray hits
// names it (a slab, a wall, a stair), and Delete takes out just that through eraseCommand, or says why it can't.
import { describe, expect, it } from 'vitest';
import { applyCommand, builtInSetPieces, buildingsOn, floorsInBox, mapBayCentre, mapBayEdgeAt, newMapDocument, roomCommand, stairCommand, type EditCommand, type MapDocument } from '@tiletrigger/shared';
import { boxDeleteCommand, cyclePick, deleteBoxParts, deletePickedPart, partAgainLine, partFromHit, partKey, partsFromHits, partTitle, stepPartCycle, PART_AGAIN_PX, type PartPick } from '../src/editor/partPick.ts';
import type { EditorApp } from '../src/editor/editorApp.ts';
import { withCopyScope } from './withCopyScope.ts';

const lib = builtInSetPieces();
const run = (doc: MapDocument, r: { command: EditCommand } | { error: string }): MapDocument => {
  if ('error' in r) throw new Error(r.error);
  return applyCommand(doc, r.command);
};
function threeLevels(): MapDocument {
  const d0 = newMapDocument('Parts');
  const blank = { ...d0, classicStructure: { ...d0.classicStructure, tiles: [] } };
  const rect = { x0: 0, y0: 0, x1: 2, y1: 1 };
  let doc = run(blank, roomCommand(blank, rect, 0, 'room', lib));
  doc = run(doc, roomCommand(doc, rect, 1, 'room', lib));
  doc = run(doc, roomCommand(doc, rect, 2, 'room', lib));
  return run(doc, stairCommand(doc, 0, 0, 0, 'straight', undefined, lib));
}

describe('the part a face names', () => {
  const doc = threeLevels();
  const id = buildingsOn(doc, lib)[0]!.placement.id;
  const [cx, cz] = mapBayCentre(2, 1);
  const face = (point: [number, number, number], normal: [number, number, number], rule: string | null) => ({ point, normal, rule });

  it('looking down at a slab on level 1: that level’s floor; up at the roof’s underside from level 2: its ceiling', () => {
    expect(partFromHit(doc, id, face([cx, 4, cz], [0, 1, 0], 'floor'), null, 1, lib)).toMatchObject({ target: { kind: 'floor', bay: [2, 1] }, level: 1 });
    expect(partFromHit(doc, id, face([cx, 11.5, cz], [0, -1, 0], 'ceiling'), null, 2, lib)).toMatchObject({ target: { kind: 'ceiling', bay: [2, 1] }, level: 2 });
  });

  it('a wall face: its bay edge on the level it stands on (and what stands there)', () => {
    const p = partFromHit(doc, id, face([cx + 1.75, 5, cz], [-1, 0, 0], 'wall'), null, 0, lib);
    expect(p).toMatchObject({ target: { kind: 'edge', edge: { bay: [2, 1], side: 'E' } }, level: 1, style: 'wall' });
  });

  it('a step of the stair: the stair, on the level it climbs from', () => {
    const [sx, sz] = mapBayCentre(0, 0);
    expect(partFromHit(doc, id, face([sx, 1.2, sz], [0, 1, 0], 'stair'), null, 0, lib)).toMatchObject({ target: { kind: 'stair', bay: [0, 0] }, level: 0 });
  });

  it('no face (the plan view): the part at the pointer on the level being edited', () => {
    expect(partFromHit(doc, id, null, { x: cx, z: cz }, 1, lib)).toMatchObject({ target: { kind: 'floor', bay: [2, 1] }, level: 1 });
    expect(partFromHit(doc, id, null, null, 1, lib)).toBeNull();
  });

  it('is named for the inspector', () => {
    const p: PartPick = { placement: id, target: { kind: 'floor', bay: [2, 1] }, level: 1, style: null };
    expect(partTitle(doc, p, 'House')).toMatch(/^Floor · Level 1 · bay \S+ of House$/);
  });
});

describe('Delete with a part picked', () => {
  /** Just enough of the app for the delete path. */
  function fakeApp(doc: MapDocument, pick: PartPick) {
    const log: string[] = [];
    const app = {
      doc,
      placeLib: lib,
      partPick: pick as PartPick | null,
      toast: (t: string, bad?: boolean) => log.push(`${bad ? 'bad' : 'ok'}: ${t}`),
      run: (label: string, cmd: EditCommand | { error: string }) => {
        if ('error' in cmd) return false;
        app.doc = applyCommand(app.doc, cmd);
        log.push(`run: ${label}`);
        return true;
      },
      setPartPick: (p: PartPick | null) => (app.partPick = p),
      setSelection: () => log.push('select none'),
    };
    return { app, log };
  }

  it('takes out just the floor next to the stair, one step, and lets the pick and the building go', () => {
    const doc = threeLevels();
    const id = buildingsOn(doc, lib)[0]!.placement.id;
    const { app, log } = fakeApp(doc, { placement: id, target: { kind: 'floor', bay: [1, 1] }, level: 1, style: null });
    deletePickedPart(withCopyScope(app, lib) as unknown as EditorApp);
    expect(log).toEqual(['run: Delete floor', 'ok: Deleted the floor · Ctrl+Z brings it back', 'select none']);
    expect(app.partPick).toBeNull();
    expect(buildingsOn(app.doc, lib)).toHaveLength(1);
    expect(buildingsOn(app.doc, lib)[0]!.def.building.storeys.find((s) => s.z === 1)!.noFloor).toHaveLength(1);
  });

  it('a refusal is said (no edit, no crash), the part stays picked', () => {
    const doc = threeLevels();
    const id = buildingsOn(doc, lib)[0]!.placement.id;
    const { app, log } = fakeApp(doc, { placement: id, target: { kind: 'floor', bay: [0, 0] }, level: 0, style: null });
    deletePickedPart(withCopyScope(app, lib) as unknown as EditorApp);
    expect(log).toEqual(["bad: Can't delete the floor: A stair stands here: Erase the stair first"]);
    expect(app.doc).toBe(doc);
    expect(app.partPick).not.toBeNull();
  });
});

describe('Alt-click again: the parts under the pointer', () => {
  // One room of 3 × 2 bays on Level 0: its ceiling slab sits on its walls (a slab at the level's top is its ceiling).
  function oneRoom(): MapDocument {
    const d0 = newMapDocument('Parts');
    const blank = { ...d0, classicStructure: { ...d0.classicStructure, tiles: [] } };
    return run(blank, roomCommand(blank, { x0: 0, y0: 0, x1: 2, y1: 1 }, 0, 'room', lib));
  }
  const doc = oneRoom();
  const id = buildingsOn(doc, lib)[0]!.placement.id;
  const [cx, cz] = mapBayCentre(1, 0);
  // The bay's outer edge on the -z side (the one a camera to the south looks at), and a point on the ceiling just over it.
  const south = mapBayEdgeAt(cx, cz - 1.95);
  const up = [0, 1, 0] as [number, number, number];
  const face = (point: [number, number, number], normal: [number, number, number], rule: string | null) => ({ point, normal, rule });
  const ceilingEdge = face([cx, 4.2, cz - 1.95], up, 'ceiling');
  const wallTop = face([cx, 3.9, cz - 1.85], up, 'wall');
  const floor = face([cx, 0.1, cz - 1], up, 'floor');
  const kinds = (ps: PartPick[]) => ps.map((p) => `${p.target.kind}${p.level}`);

  it('a ceiling over a wall’s top: the ceiling, then the wall under it, then the floor', () => {
    const ps = partsFromHits(doc, id, [ceilingEdge, wallTop, floor], null, 0, lib);
    expect(kinds(ps)).toEqual(['ceiling0', 'edge0', 'floor0']);
    expect(ps[1]).toMatchObject({ target: { kind: 'edge', edge: { bay: south.bay, side: south.side } }, style: 'wall' });
  });

  it('the wall the Erase rule gives at the hit point is there though the ray misses its face', () => {
    const ps = partsFromHits(doc, id, [ceilingEdge, floor], null, 0, lib);
    expect(kinds(ps)).toEqual(['ceiling0', 'edge0', 'floor0']);
  });

  it('each part once (two faces of the same slab, the wall found twice)', () => {
    const ceilingSide = face([cx, 4.05, cz - 2.05], [0, 0, -1], 'ceiling');
    const ps = partsFromHits(doc, id, [ceilingEdge, ceilingSide, wallTop, face([cx, 3, cz - 1.75], [0, 0, 1], 'wall'), floor], null, 0, lib);
    expect(kinds(ps)).toEqual(['ceiling0', 'edge0', 'floor0']);
    expect(new Set(ps.map(partKey)).size).toBe(ps.length);
  });

  it('a roof’s parapet over the wall: the ceiling it stands on, then the wall', () => {
    const parapet = face([cx, 4.6, cz - 2.05], [0, 0, -1], 'parapet');
    expect(kinds(partsFromHits(doc, id, [parapet, ceilingEdge, floor], null, 0, lib))).toEqual(['ceiling0', 'edge0', 'floor0']);
  });

  it('the middle of a bay adds no wall; no face is the part at the pointer (the plan view)', () => {
    expect(kinds(partsFromHits(doc, id, [face([cx, 4.2, cz], up, 'ceiling'), face([cx, 0.1, cz], up, 'floor')], null, 0, lib))).toEqual(['ceiling0', 'floor0']);
    expect(kinds(partsFromHits(doc, id, [], { x: cx, z: cz }, 0, lib))).toEqual(['floor0']);
    expect(partsFromHits(doc, id, [], null, 0, lib)).toEqual([]);
  });

  it('steps on at the same spot with the part still picked, wraps round, and says what is next', () => {
    const parts = partsFromHits(doc, id, [ceilingEdge, wallTop, floor], null, 0, lib);
    const fresh = () => parts;
    let c = stepPartCycle(null, null, { x: 100, y: 100, placement: id }, fresh)!;
    expect(c.index).toBe(0);
    const side = { N: 'North', S: 'South', E: 'East', W: 'West' }[south.side];
    expect(cyclePick(c)).toMatchObject({ target: { kind: 'ceiling' }, again: `Alt-click again: ${side} wall` });
    c = stepPartCycle(c, cyclePick(c), { x: 102, y: 101, placement: id }, fresh)!;
    expect(cyclePick(c).target.kind).toBe('edge');
    expect(partAgainLine(c)).toBe('Alt-click again: Floor');
    c = stepPartCycle(c, cyclePick(c), { x: 100, y: 100, placement: id }, fresh)!;
    expect(partAgainLine(c)).toBe('Alt-click again: back to Ceiling');
    c = stepPartCycle(c, cyclePick(c), { x: 100, y: 100, placement: id }, fresh)!;
    expect(c.index).toBe(0);
  });

  it('starts again from the first part: the pointer moved away, the pick let go (another click, an edit), another building', () => {
    const parts = partsFromHits(doc, id, [ceilingEdge, wallTop, floor], null, 0, lib);
    const fresh = () => parts;
    const c = stepPartCycle(null, null, { x: 100, y: 100, placement: id }, fresh)!;
    expect(stepPartCycle(c, cyclePick(c), { x: 100 + PART_AGAIN_PX + 1, y: 100, placement: id }, fresh)!.index).toBe(0);
    expect(stepPartCycle(c, null, { x: 100, y: 100, placement: id }, fresh)!.index).toBe(0);
    expect(stepPartCycle(c, cyclePick(c), { x: 100, y: 100, placement: 'other' }, fresh)!.placement).toBe('other');
    expect(stepPartCycle(c, cyclePick(c), { x: 100, y: 100, placement: 'other' }, () => [])).toBeNull();
  });

  it('one part there: no "Alt-click again" line', () => {
    const c = stepPartCycle(null, null, { x: 0, y: 0, placement: id }, () => partsFromHits(doc, id, [], { x: cx, z: cz }, 0, lib))!;
    expect(cyclePick(c).again).toBeNull();
  });
});

describe('Delete with the floors a selection box picked (Ctrl/Cmd+drag)', () => {
  /** A 4 × 4 bay building two levels high (the owner's second floor, 2026-12-14), and one classic tile beside it. */
  function withTile(): { doc: MapDocument; id: string; tile: string; parts: PartPick[] } {
    const d0 = newMapDocument('Box');
    const tile = d0.classicStructure.tiles[0]!;
    let doc: MapDocument = { ...d0, classicStructure: { ...d0.classicStructure, tiles: [tile] } };
    const rect = { x0: 10, y0: 10, x1: 13, y1: 13 };
    doc = run(doc, roomCommand(doc, rect, 0, 'room', lib));
    doc = run(doc, roomCommand(doc, rect, 1, 'room', lib));
    const id = buildingsOn(doc, lib)[0]!.placement.id;
    // (The middle two by two bays: 11 and 12, centres 42 and 46 m.)
    const parts = floorsInBox(doc, id, 1, (x, z) => x > 40 && x < 48 && z > 40 && z < 48, lib)!.parts.map((p) => ({ ...p, style: null }));
    return { doc, id, tile: tile.id, parts };
  }

  it('the floors and the rest of the selection go in one step; the building they are of stays', () => {
    const { doc, id, tile, parts } = withTile();
    expect(parts).toHaveLength(4);
    const r = boxDeleteCommand(doc, parts, { tiles: [tile], entities: [], setPieces: [id] }, lib);
    if ('error' in r) throw new Error(r.error);
    expect(r).toMatchObject({ done: 4, refused: 0, why: null });
    const after = applyCommand(doc, r.command);
    expect(after.classicStructure.tiles.some((t) => t.id === tile)).toBe(false);
    expect(buildingsOn(after, lib)).toHaveLength(1);
    const upper = buildingsOn(after, lib)[0]!.def.building.storeys.find((s) => s.z === 1)!;
    expect(upper.bays).toHaveLength(16);
    expect(upper.noFloor).toHaveLength(4);
    // (The ceiling under the hole goes too: the level below opens up.)
    expect(buildingsOn(after, lib)[0]!.def.building.storeys.find((s) => s.z === 0)!.noCeiling).toHaveLength(4);
  });

  it('through the app: one undo step, labelled with the count, nothing left selected', () => {
    const { doc, id, parts } = withTile();
    const log: string[] = [];
    const app = {
      doc,
      placeLib: lib,
      boxParts: parts,
      selection: { tiles: [], entities: [], setPieces: [id] },
      toast: (t: string, bad?: boolean) => log.push(`${bad ? 'bad' : 'ok'}: ${t}`),
      run: (label: string, cmd: EditCommand) => {
        app.doc = applyCommand(app.doc, cmd);
        log.push(`run: ${label}`);
        return true;
      },
      setSelection: () => log.push('select none'),
    };
    deleteBoxParts(withCopyScope(app, lib) as unknown as EditorApp);
    expect(log.filter((l) => l.startsWith('run:'))).toEqual(['run: Delete 4 floors']);
    expect(log).toContain('select none');
    expect(buildingsOn(app.doc, lib)).toHaveLength(1);
  });
});
