// MapMaker: Alt-click with Select on a building picks one part (editor/partPick.ts): the face the pointer's ray hits
// names it (a slab, a wall, a stair), and Delete takes out just that through eraseCommand, or says why it can't.
import { describe, expect, it } from 'vitest';
import { applyCommand, builtInSetPieces, buildingsOn, mapBayCentre, newMapDocument, roomCommand, stairCommand, type EditCommand, type MapDocument } from '@tiletrigger/shared';
import { deletePickedPart, partFromHit, partTitle, type PartPick } from '../src/editor/partPick.ts';
import type { EditorApp } from '../src/editor/editorApp.ts';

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
    deletePickedPart(app as unknown as EditorApp);
    expect(log).toEqual(['run: Delete floor', 'ok: Deleted the floor · Ctrl+Z brings it back', 'select none']);
    expect(app.partPick).toBeNull();
    expect(buildingsOn(app.doc, lib)).toHaveLength(1);
    expect(buildingsOn(app.doc, lib)[0]!.def.building.storeys.find((s) => s.z === 1)!.noFloor).toHaveLength(1);
  });

  it('a refusal is said (no edit, no crash), the part stays picked', () => {
    const doc = threeLevels();
    const id = buildingsOn(doc, lib)[0]!.placement.id;
    const { app, log } = fakeApp(doc, { placement: id, target: { kind: 'floor', bay: [0, 0] }, level: 0, style: null });
    deletePickedPart(app as unknown as EditorApp);
    expect(log).toEqual(["bad: Can't delete the floor: A stair stands here: Erase the stair first"]);
    expect(app.doc).toBe(doc);
    expect(app.partPick).not.toBeNull();
  });
});
