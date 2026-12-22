// MapMaker: a room drawn on an upper level (docs/MAPMAKER_BUILD_TOOL.md, "Drawn on an upper level"). Over open ground it
// stands on the ground, posts down (docs/MAPMAKER_SUPPORTS_LADDERS.md). With something built under any of its bays it
// stands at its own level: until 2026-12-22 its posts went down through the house (ROOM-ABOVE).
import { describe, expect, it } from 'vitest';
import {
  applyCommand,
  buildingDefinition,
  buildingsOn,
  buildMapGeometry,
  builtInSetPieces,
  ceilingCommand,
  deckCommand,
  EditHistory,
  expandSetPieces,
  loadMap,
  mirrorSetPieceCommand,
  newMapDocument,
  newTerrain,
  openingCommand,
  placeSetPieceCommand,
  placeStructureCommand,
  roomCommand,
  serializeMap,
  stairCommand,
  validateMap,
  wallCommand,
  type BayRect,
  type EditCommand,
  type MapDocument,
  type SetPieceDefinition,
} from '../src/index.ts';

const lib = builtInSetPieces();
const ok = <T,>(r: T | { error: string }): T => {
  if (r && typeof r === 'object' && 'error' in r) throw new Error((r as { error: string }).error);
  return r as T;
};
type Tile = MapDocument['classicStructure']['tiles'][number];
const blank = (tiles: Partial<Tile>[] = []): MapDocument => {
  const d = newMapDocument('Above');
  return { ...d, classicStructure: { ...d.classicStructure, tiles: tiles.map((t, i) => ({ id: `t${i}`, x: 1, y: 1, z: 0, rotation: 0, ...t }) as Tile) }, terrain: newTerrain(160, 2) };
};
const run = (doc: MapDocument, r: { command: EditCommand } | EditCommand | { error: string }): MapDocument => {
  const c = ok(r as { command: EditCommand });
  return applyCommand(doc, 'command' in c ? c.command : (c as EditCommand));
};
const rect = (x0: number, y0: number, x1 = x0, y1 = y0): BayRect => ({ x0, y0, x1, y1 });

/** A house in an L: map bays 2..4 × 2 and 2 × 3..4 where it stands unturned at cell 1, 1. */
const HOUSE: SetPieceDefinition = { ...buildingDefinition('local.house', 'House', { roof: 'flat', storeys: [{ z: 0, bays: ['0,0', '1,0', '2,0', '0,1', '0,2'] }] }), category: 'My structures' };
/** A copy of it, placed from the palette (a linked copy: a room doesn't join it). */
const copy = (rotation = 0, mirror = false, datum = 0): MapDocument => {
  const base = { ...blank(), setPieceDefs: [HOUSE] };
  const doc = run(base, placeStructureCommand(base, HOUSE, { x: 3, y: 3, rotation: rotation as 0, seat: { mode: 'free' }, ground: 'none', datum }, lib));
  return mirror ? run(doc, mirrorSetPieceCommand(doc, doc.setPieces![0]!.id, undefined, lib)) : doc;
};
/** The map bays a house stands on, read from what is drawn of it (its roof's slabs), not from the code under test. */
function baysOf(doc: MapDocument, top: number): [number, number][] {
  const boxes = buildMapGeometry(expandSetPieces(doc, lib).map).filter((b) => b.kind !== 'barrier' && Math.abs(b.max[1] - top) < 0.01);
  const out: [number, number][] = [];
  for (let x = -12; x <= 20; x++) for (let y = -12; y <= 20; y++) if (boxes.some((b) => b.min[0] < x * 4 - 2 && b.max[0] > x * 4 - 2 && b.min[2] < y * 4 - 2 && b.max[2] > y * 4 - 2)) out.push([x, y]);
  return out;
}

/** What a part drawn on a level came to: the level its building stands on, and how far down it reaches (m). */
function drawn(doc: MapDocument, r: { command: EditCommand; placement: string; ownLevel?: true } | { error: string }) {
  const done = ok(r);
  const after = applyCommand(doc, done.command);
  const b = buildingsOn(after, lib).find((q) => q.placement.id === done.placement)!;
  const alone: MapDocument = { ...after, classicStructure: { ...after.classicStructure, tiles: [] }, entities: [], terrain: null, setPieces: [b.placement] };
  const low = Math.min(...buildMapGeometry(expandSetPieces(alone, lib).map).filter((q) => q.kind !== 'barrier').map((q) => q.min[1]));
  return { z: b.placement.z, low, own: !!done.ownLevel, after, name: b.def.displayName };
}
const room = (doc: MapDocument, at: BayRect, level: number) => drawn(doc, roomCommand(doc, at, level, 'room', lib));
/** At its own level: nothing of it under its own floor's slab. */
const ownLevel = (level: number) => ({ z: level, own: true, low: level * 4 - 0.5 });
/** Carried from the ground. */
const ON_POSTS = { z: 0, own: false, low: 0 };

describe('a room drawn on an upper level', () => {
  it('over open ground, or beside a house: on posts from the ground, as before', () => {
    for (const level of [1, 2, 3]) {
      expect([level, room(blank(), rect(2, 2, 3, 3), level)]).toMatchObject([level, ON_POSTS]);
      // (The next bay, in the same 8 m cell as the house's end, and the notch of its L.)
      for (const at of [rect(10, 6), rect(7, 7, 8, 8)]) expect([level, at, room(copy(), at, level)]).toMatchObject([level, at, ON_POSTS]);
    }
  });

  it('two and three levels over a house drawn on the map: at its own level', () => {
    const doc = run(blank(), roomCommand(blank(), rect(0, 0, 5, 5), 0, 'room', lib));
    for (const level of [2, 3]) for (const at of [rect(2, 2, 3, 3), rect(5, 5, 7, 7), rect(-1, -1, 0, 0)]) expect([level, at, room(doc, at, level)]).toMatchObject([level, at, ownLevel(level)]);
    // Straight over its roof it is a storey of the house, as before.
    const on = room(doc, rect(2, 2, 3, 3), 1);
    expect(on).toMatchObject({ z: 0, own: false });
    expect(buildingsOn(on.after, lib)).toHaveLength(1);
  });

  it('over a linked copy, whichever way it is turned or mirrored: over each of its bays, and only there', () => {
    for (const rotation of [0, 1, 2, 3])
      for (const mirror of [false, true]) {
        const doc = copy(rotation, mirror);
        const under = baysOf(doc, 4);
        expect([rotation, mirror, under.length]).toEqual([rotation, mirror, 5]);
        const over = new Set(under.map(String));
        const [x0, y0] = [Math.min(...under.map((b) => b[0])), Math.min(...under.map((b) => b[1]))];
        for (let x = x0 - 1; x <= x0 + 3; x++) for (let y = y0 - 1; y <= y0 + 3; y++) expect([rotation, mirror, x, y, room(doc, rect(x, y), 2)]).toMatchObject([rotation, mirror, x, y, over.has(`${x},${y}`) ? ownLevel(2) : ON_POSTS]);
        // One level down it stands right on the copy's roof; three down it is as far over it as it was drawn.
        for (const level of [1, 3]) expect([rotation, mirror, room(doc, rect(...under[0]!), level)]).toMatchObject([rotation, mirror, ownLevel(level)]);
      }
  });

  it('with the house under only one corner bay of it', () => {
    // (The L's foot ends on map bay 8, 6: the room's south-west bay.)
    expect(baysOf(copy(), 4)).toContainEqual([8, 6]);
    for (const level of [1, 2]) {
      expect(room(copy(), rect(8, 6, 11, 9), level)).toMatchObject(ownLevel(level));
      expect(room(copy(), rect(9, 7, 11, 9), level)).toMatchObject(ON_POSTS);
    }
  });

  it('over a copy raised on a slope or in a hollow: whatever of it stands over Ground', () => {
    expect(room(copy(0, false, 2.5), rect(6, 6), 2)).toMatchObject(ownLevel(2));
    expect(room(copy(0, false, -1), rect(6, 6), 1)).toMatchObject(ownLevel(1));
    // Buried whole: the ground over it carries the posts.
    expect(room(copy(0, false, -4), rect(6, 6), 1)).toMatchObject(ON_POSTS);
  });

  it('over a set piece that isn’t a building, and over a tile', () => {
    const piece = [...lib.pieces.values()].find((d) => !d.building && d.footprint.cells.length === 1 && d.footprint.levels[0] === 0 && d.footprint.levels[1] === 0)!;
    const doc = run(blank(), placeSetPieceCommand(blank(), piece.id, 1, 1, 0, 0));
    const house = blank([{ tile: 'core.room' }]);
    const tower = blank([{ tile: 'core.tower' }]);
    for (const [what, on, levels] of [[piece.id, doc, [1, 2, 3]], ['a room tile', house, [1, 2, 3]], ['a two-storey tile', tower, [2, 3]]] as const)
      for (const level of levels) {
        expect([what, level, room(on, rect(2, 2), level)]).toMatchObject([what, level, ownLevel(level)]);
        expect([what, level, room(on, rect(4, 2), level)]).toMatchObject([what, level, ON_POSTS]);
      }
  });

  it('over ground that is only paved (a street or yard tile, a Floor drawn on Ground): on posts, as before', () => {
    const terrace = run(blank(), roomCommand(blank(), rect(0, 0, 5, 5), 0, 'floor', lib));
    for (const [what, on] of [['street', blank([{ tile: 'medieval.road' }])], ['yard', blank([{ tile: 'core.yard' }])], ['kerbed street', blank([{ tile: 'suburban.street' }])], ['floor', terrace]] as const) expect([what, room(on, rect(2, 2, 3, 3), 2)]).toMatchObject([what, ON_POSTS]);
    // The same yard or floor with something standing there, or the paving on an upper level, is in the way.
    const stands = {
      ruins: blank([{ tile: 'core.yard_ruins' }]),
      platform: blank([{ tile: 'core.platform', z: 1 }]),
      balcony: run(blank(), roomCommand(blank(), rect(0, 0, 5, 5), 1, 'floor', lib)),
      wall: run(terrace, wallCommand(terrace, [{ bay: [2, 2], side: 'N' }], 0, 'wall', lib)),
      deck: run(terrace, deckCommand(terrace, rect(2, 2), 0, 1, lib)),
      stair: run(terrace, stairCommand(terrace, 2, 2, 0, 'straight', undefined, lib)),
      canopy: run(terrace, ceilingCommand(terrace, rect(2, 2), 0, 'ceiling', lib)),
    };
    for (const [what, on] of Object.entries(stands)) expect([what, room(on, rect(2, 2), 3)]).toMatchObject([what, ownLevel(3)]);
    expect(room(stands.wall, rect(4, 4, 5, 5), 3)).toMatchObject(ON_POSTS);
  });

  it('and so do the other parts drawn over a house: a floor, a wall, a door, a ceiling, a stair, a deck', () => {
    const doc = copy();
    const bay: [number, number] = [6, 6];
    const parts = {
      floor: roomCommand(doc, rect(...bay), 2, 'floor', lib),
      wall: wallCommand(doc, [{ bay, side: 'N' }], 2, 'wall', lib),
      door: openingCommand(doc, { bay, side: 'N' }, 2, 'door', false, lib),
      ceiling: ceilingCommand(doc, rect(...bay), 2, 'ceiling', lib),
      stair: stairCommand(doc, ...bay, 2, 'straight', undefined, lib),
      deck: deckCommand(doc, rect(...bay), 2, 1, lib),
    };
    for (const [what, r] of Object.entries(parts)) {
      const d = drawn(doc, r as { command: EditCommand; placement: string });
      expect([what, d.z]).toEqual([what, 2]);
      expect(d.low, what).toBeGreaterThanOrEqual(7.4);
    }
  });

  it('is one undo step, saves and opens, and its door over the house’s roof is no sill to mend', () => {
    const doc = copy();
    const h = new EditHistory(doc);
    const r = ok(roomCommand(doc, rect(6, 6, 7, 6), 1, 'room', lib));
    h.execute('Room', r.command);
    h.execute('Door', ok(openingCommand(h.doc, { bay: [7, 6], side: 'E' }, 1, 'door', false, lib)).command);
    expect(buildingsOn(h.doc, lib)).toHaveLength(2);
    const open = loadMap(serializeMap(h.doc), undefined, { forEditing: true });
    expect(open.ok ? open.map.setPieces : open.issues).toEqual(h.doc.setPieces);
    // (Its doors are an upper floor's: "Fit ground to it" would bury the house.)
    expect(validateMap(h.doc, undefined, lib).filter((i) => i.code === 'structure.door_sill')).toEqual([]);
    h.undo();
    h.undo();
    expect(h.doc).toEqual(doc);
  });
});
