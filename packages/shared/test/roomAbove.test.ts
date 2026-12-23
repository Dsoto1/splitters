// MapMaker: a room drawn on an upper level (docs/MAPMAKER_BUILD_TOOL.md, "Drawn on an upper level"). Over open ground it
// stands on the ground, posts down (docs/MAPMAKER_SUPPORTS_LADDERS.md). With something built under any of its bays it
// stands at its own level: until 2026-12-22 its posts went down through the house (ROOM-ABOVE).
import { describe, expect, it } from 'vitest';
import {
  applyCommand,
  buildingAt,
  buildingDefinition,
  buildingsOn,
  buildMapGeometry,
  builtInSetPieces,
  ceilingCommand,
  deckCommand,
  deriveBuilding,
  EditHistory,
  expandSetPieces,
  loadMap,
  mapBuildingChecks,
  mirrorSetPieceCommand,
  newMapDocument,
  newTerrain,
  openingCommand,
  placeSetPieceCommand,
  placeStructureCommand,
  plinthCommand,
  roomCommand,
  serializeMap,
  stairCommand,
  supportsHereCommand,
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

/** What a part drawn on a level came to: the level of its floor, how far down it reaches (m), and what the card is told. */
function drawn(doc: MapDocument, r: { command: EditCommand; placement: string; ownLevel?: true } | { error: string }) {
  const done = ok(r);
  const after = applyCommand(doc, done.command);
  const b = buildingsOn(after, lib).find((q) => q.placement.id === done.placement)!;
  const alone: MapDocument = { ...after, classicStructure: { ...after.classicStructure, tiles: [] }, entities: [], terrain: null, setPieces: [b.placement] };
  const low = Math.min(...buildMapGeometry(expandSetPieces(alone, lib).map).filter((q) => q.kind !== 'barrier').map((q) => q.min[1]));
  return { z: b.placement.z + Math.min(...b.def.building.storeys.map((s) => s.z)), low, own: !!done.ownLevel, after, b };
}
const room = (doc: MapDocument, at: BayRect, level: number) => drawn(doc, roomCommand(doc, at, level, 'room', lib));
/** At its own level: nothing of it under its own floor's slab. */
const ownLevel = (level: number) => ({ z: level, own: true, low: level * 4 - 0.5 });
/** Carried from the ground. */
const onPosts = (level: number) => ({ z: level, own: false, low: 0 });

describe('a room drawn on an upper level', () => {
  it('over open ground, or beside a house: on posts from the ground, as before', () => {
    for (const level of [1, 2, 3]) {
      expect([level, room(blank(), rect(2, 2, 3, 3), level)]).toMatchObject([level, onPosts(level)]);
      // (The next bay, in the same 8 m cell as the house's end, and the notch of its L.)
      for (const at of [rect(10, 6), rect(7, 7, 8, 8)]) expect([level, at, room(copy(), at, level)]).toMatchObject([level, at, onPosts(level)]);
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
        for (let x = x0 - 1; x <= x0 + 3; x++) for (let y = y0 - 1; y <= y0 + 3; y++) expect([rotation, mirror, x, y, room(doc, rect(x, y), 2)]).toMatchObject([rotation, mirror, x, y, over.has(`${x},${y}`) ? ownLevel(2) : onPosts(2)]);
        // One level down it stands right on the copy's roof; three down it is as far over it as it was drawn.
        for (const level of [1, 3]) expect([rotation, mirror, room(doc, rect(...under[0]!), level)]).toMatchObject([rotation, mirror, ownLevel(level)]);
      }
  });

  it('with the house under only one corner bay of it', () => {
    // (The L's foot ends on map bay 8, 6: the room's south-west bay.)
    expect(baysOf(copy(), 4)).toContainEqual([8, 6]);
    for (const level of [1, 2]) {
      expect(room(copy(), rect(8, 6, 11, 9), level)).toMatchObject(ownLevel(level));
      expect(room(copy(), rect(9, 7, 11, 9), level)).toMatchObject(onPosts(level));
    }
  });

  it('over a copy raised on a slope or in a hollow: whatever of it stands over Ground', () => {
    expect(room(copy(0, false, 2.5), rect(6, 6), 2)).toMatchObject(ownLevel(2));
    expect(room(copy(0, false, -1), rect(6, 6), 1)).toMatchObject(ownLevel(1));
    // Buried whole: the ground over it carries the posts.
    expect(room(copy(0, false, -4), rect(6, 6), 1)).toMatchObject(onPosts(1));
  });

  it('over a set piece that isn’t a building, and over a tile', () => {
    const piece = [...lib.pieces.values()].find((d) => !d.building && d.footprint.cells.length === 1 && d.footprint.levels[0] === 0 && d.footprint.levels[1] === 0)!;
    const doc = run(blank(), placeSetPieceCommand(blank(), piece.id, 1, 1, 0, 0));
    const house = blank([{ tile: 'core.room' }]);
    const tower = blank([{ tile: 'core.tower' }]);
    for (const [what, on, levels] of [[piece.id, doc, [1, 2, 3]], ['a room tile', house, [1, 2, 3]], ['a two-storey tile', tower, [2, 3]]] as const)
      for (const level of levels) {
        expect([what, level, room(on, rect(2, 2), level)]).toMatchObject([what, level, ownLevel(level)]);
        expect([what, level, room(on, rect(4, 2), level)]).toMatchObject([what, level, onPosts(level)]);
      }
  });

  it('over ground that is only paved (a street or yard tile, a Floor drawn on Ground): on posts, as before', () => {
    const terrace = run(blank(), roomCommand(blank(), rect(0, 0, 5, 5), 0, 'floor', lib));
    for (const [what, on] of [['street', blank([{ tile: 'medieval.road' }])], ['yard', blank([{ tile: 'core.yard' }])], ['kerbed street', blank([{ tile: 'suburban.street' }])], ['floor', terrace]] as const) expect([what, room(on, rect(2, 2, 3, 3), 2)]).toMatchObject([what, onPosts(2)]);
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
    expect(room(stands.wall, rect(4, 4, 5, 5), 3)).toMatchObject(onPosts(3));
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

  it('what is drawn under it or beside it later is its ground floor, not a basement: windows, a plinth, no posts through the tile', () => {
    const ground = (doc: MapDocument, window: [number, number]): MapDocument => {
      const r = run(doc, openingCommand(doc, { bay: window, side: 'S' }, 0, 'window', false, lib));
      const b = buildingAt(r, ...window, 0, lib)!.b;
      expect([b.placement.z, b.def.building.storeys.map((s) => s.z)]).toEqual([0, [0, 1]]);
      return run(r, plinthCommand(r, b.placement.id, 0.5, lib));
    };
    // Reaching out over the end of a linked copy, then walled in underneath.
    const over = room(copy(), rect(8, 6, 11, 9), 1).after;
    ground(run(over, roomCommand(over, rect(10, 6, 11, 9), 0, 'room', lib)), [10, 6]);
    // Over a tile, then joined on its level to a house with an upper floor: whichever stood first.
    for (const order of [[0, 1, 2], [1, 2, 0]]) {
      let doc = blank([{ tile: 'core.room' }]);
      for (const i of order) doc = run(doc, roomCommand(doc, i === 0 ? rect(2, 2, 3, 3) : rect(6, 2, 7, 3), i === 1 ? 0 : 1, 'room', lib));
      const { b, after } = room(doc, rect(4, 2, 5, 3), 1);
      expect([order, buildingsOn(after, lib).length]).toEqual([order, 1]);
      ground(after, [6, 2]);
      const alone = buildMapGeometry(expandSetPieces({ ...after, classicStructure: { ...after.classicStructure, tiles: [] }, setPieces: [b.placement] }, lib).map).filter((q) => q.kind !== 'barrier');
      expect(Math.min(...alone.filter((q) => q.max[0] < 12).map((q) => q.min[1])), String(order)).toBeGreaterThanOrEqual(3.5);
    }
  });

  it('joined to a tower beside, its bays over another house have no posts either; over open ground they have', () => {
    let doc = copy();
    for (const level of [0, 1, 2]) doc = run(doc, roomCommand(doc, rect(10, 6, 11, 7), level, 'room', lib));
    const lowest = (at: BayRect): number => {
      const { b, after } = room(doc, at, 2);
      expect(b.def.building.storeys.map((s) => s.bays.length)).toEqual([4, 4, 8]);
      const boxes = buildMapGeometry(expandSetPieces({ ...after, setPieces: [b.placement] }, lib).map).filter((q) => q.kind !== 'barrier');
      return Math.min(...boxes.filter((q) => q.min[0] > at.x0 * 4 - 4.5 && q.max[0] < at.x1 * 4 + 0.5 && (q.max[0] < 35.7 || q.min[0] > 44.3)).map((q) => q.min[1]));
    };
    expect(lowest(rect(8, 6, 9, 7))).toBeGreaterThanOrEqual(7.5);
    expect(lowest(rect(12, 6, 13, 7))).toBe(0);
    // A low wing of its own under it carries it.
    const wing = run(doc, roomCommand(doc, rect(12, 6, 13, 7), 0, 'room', lib));
    expect(deriveBuilding(room(wing, rect(12, 6, 13, 7), 2).b.def.building).rules).toContain('support');
    // The posts of bays it had already stay, where a room drawn over them goes on over the house.
    const posts = (d: MapDocument) => buildingAt(d, 10, 6, 0, lib)!.b.def.parts.flatMap((q) => (q.kind === 'block' && q.position[1] === 0 && q.size[0] === 0.45 && q.size[1] > 7 ? [q.position] : []));
    const out = run(doc, roomCommand(doc, rect(8, 8, 11, 8), 2, 'room', lib));
    const further = run(out, roomCommand(out, rect(6, 8, 9, 8), 2, 'room', lib));
    expect(posts(out).length).toBeGreaterThan(2);
    expect(posts(further)).toEqual(posts(out));
  });

  it('its supports can be turned on, and the Problems list names it where it stands in the air', () => {
    const doc = copy();
    const air = (d: MapDocument) => mapBuildingChecks(d, lib).filter((c) => c.check === 'air').map((c) => c.message);
    const [on, high] = [1, 2].map((level) => room(doc, rect(6, 6), level).after) as [MapDocument, MapDocument];
    // (Right on the other house's roof it isn't in the air.)
    expect(air(on)).toEqual([]);
    expect(air(high)).toEqual(['Level 2: 1 bay stands in the air (its supports are off)']);
    const up = supportsHereCommand(high, [[6, 6]], 2, true, lib);
    expect(drawn(high, up)).toMatchObject(onPosts(2));
    expect(air(run(high, up))).toEqual([]);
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
