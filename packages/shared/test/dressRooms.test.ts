import { describe, expect, it } from 'vitest';
import {
  anyRoomAt,
  applyCommand,
  buildMapGeometry,
  builtRoomAt,
  clearDressingCommand,
  drawnRoom,
  dressBuiltRoomCommand,
  dressedIn,
  dressTag,
  expandSetPieces,
  builtInSetPieces,
  getProp,
  invertCommand,
  loadMap,
  MapActions,
  MapEntity,
  newMapDocument,
  ROOM_TYPES,
  serializeMap,
  spaceOf,
  worldBoxBounds,
  propBoxes,
  type BuiltRoom,
  type DressRect,
  type MapDocument,
} from '../src/index.ts';

/** Dress room in a building's room, a kit piece's, or a rectangle drawn on a floor (editor/dressRooms.ts; docs/MAPMAKER_BLOCKS.md section 5, landing 7). */
const base = newMapDocument('Rooms', new Date(0));
const bare: MapDocument = { ...base, entities: [], classicStructure: { ...base.classicStructure, tiles: [] } };
const viewOf = (doc: MapDocument) => expandSetPieces(doc, builtInSetPieces()).map;
/** Two rooms of 8 × 8 m with a door between them, a door out of the first; upstairs a stair arrives in the second. */
const house = (() => {
  const m = new MapActions(bare);
  m.step({ op: 'room', rect: [20, 20, 23, 21] });
  m.step({ op: 'wall', edges: [[21, 20, 'E'], [21, 21, 'E']] });
  m.step({ op: 'opening', edge: [21, 20, 'E'], style: 'door' });
  m.step({ op: 'opening', edge: [20, 20, 'S'], style: 'door' });
  m.step({ op: 'stair', bay: [22, 20], kind: 'straight', dir: 'E' });
  m.step({ op: 'room', rect: [20, 20, 23, 21], level: 1 });
  return m.doc;
})();
const roomAt = (doc: MapDocument, x: number, z: number, y = 0): BuiltRoom => builtRoomAt(viewOf(doc), { x, y, z })!;
const ok = <T,>(r: T | { error: string }): T => {
  if (r && typeof r === 'object' && 'error' in r) throw new Error(r.error);
  return r as T;
};
const rect = (x0: number, z0: number, x1: number, z1: number): DressRect => ({ x0, z0, x1, z1 });

describe('dressing a building’s room', () => {
  const first = roomAt(house, 78, 78);

  it('one undo step of ordinary props, inside that room alone; undone, the map is as it was', () => {
    const r = ok(dressBuiltRoomCommand(house, first, 'bedroom', {}));
    const after = applyCommand(house, r.command);
    const added = after.entities.filter((e) => !house.entities.includes(e));
    expect(added.length).toBe(r.count);
    expect(r.count).toBeGreaterThan(3);
    for (const e of added) {
      expect(e.kind).toBe('prop');
      expect(e.position[0]).toBeGreaterThan(76);
      expect(e.position[0]).toBeLessThan(84);
    }
    expect(JSON.stringify(applyCommand(after, invertCommand(r.command)).entities)).toBe(JSON.stringify(house.entities));
    const saved = loadMap(serializeMap(after), undefined, { forEditing: true, openWithErrors: true });
    expect(saved.ok && saved.map.entities).toEqual(after.entities);
  });

  it('dressed again it takes the last away, and the same roll is the same room; Clear leaves it bare', () => {
    const one = applyCommand(house, ok(dressBuiltRoomCommand(house, first, 'bedroom', {})).command);
    const two = applyCommand(one, ok(dressBuiltRoomCommand(one, first, 'office', {})).command);
    const back = applyCommand(two, ok(dressBuiltRoomCommand(two, first, 'bedroom', {})).command);
    const plain = (d: MapDocument) => dressedIn(d, first).map((e) => JSON.stringify([e.kind === 'prop' && e.model, e.position, e.kind === 'prop' && e.yaw]));
    expect(plain(back)).toEqual(plain(one));
    expect(plain(two)).not.toEqual(plain(one));
    const rolled = applyCommand(back, ok(dressBuiltRoomCommand(back, first, 'bedroom', { roll: 1 })).command);
    expect(plain(rolled)).not.toEqual(plain(one));
    const bared = applyCommand(rolled, ok(clearDressingCommand(rolled, first)));
    expect(bared.entities).toEqual(house.entities);
    expect(clearDressingCommand(bared, first)).toEqual({ error: expect.stringMatching(/nothing/i) });
  });

  it('what you put there yourself stays, and is kept clear of', () => {
    const mine = { id: 'my_crate', kind: 'prop' as const, model: 'kit.crate.framed', position: [80, 0, 80] as [number, number, number], yaw: 0, scale: 1, solid: true, tint: null };
    const doc = applyCommand(house, { kind: 'addEntities', entities: [mine] });
    const after = applyCommand(doc, ok(dressBuiltRoomCommand(doc, first, 'storage', {})).command);
    expect(after.entities).toContainEqual(mine);
    const [w, , d] = getProp(mine.model)!.size;
    for (const e of dressedIn(after, first)) if (e.kind === 'prop' && e.solid) expect(Math.abs(e.position[0] - 80) > w / 2 || Math.abs(e.position[2] - 80) > d / 2, e.id).toBe(true);
    const bared = applyCommand(after, ok(clearDressingCommand(after, first)));
    expect(bared.entities).toEqual(doc.entities);
  });

  it('a wall inside an open room, on the lines, is no reason against it', () => {
    const m = new MapActions(bare);
    m.step({ op: 'room', rect: [20, 20, 23, 23] });
    m.step({ op: 'wall', edges: [[21, 20, 'E'], [21, 21, 'E']] });
    const room = anyRoomAt(m.doc, { x: 78, y: 0, z: 78 }) as BuiltRoom;
    expect(room.rects.reduce((sum, r) => sum + (r.x1 - r.x0) * (r.z1 - r.z0), 0)).toBe(256);
    expect(ok(dressBuiltRoomCommand(m.doc, room, 'office', {})).count).toBeGreaterThan(5);
  });

  it('round a stairwell its floor is one floor: a rail beside part of a side moves that part alone', () => {
    const upstairs = roomAt(house, 78, 78, 4);
    const { rects, openings } = spaceOf(house, upstairs);
    // Every piece of it touches the next, and nothing opens in the middle of the floor.
    const touch = (a: DressRect, b: DressRect) => a.x0 < b.x1 + 0.01 && a.x1 > b.x0 - 0.01 && a.z0 < b.z1 + 0.01 && a.z1 > b.z0 - 0.01 && Math.min(Math.min(a.x1, b.x1) - Math.max(a.x0, b.x0), Math.min(a.z1, b.z1) - Math.max(a.z0, b.z0)) > -0.01;
    const seen = new Set([rects[0]!]);
    for (const r of seen) for (const q of rects) if (touch(r, q)) seen.add(q);
    expect(seen.size).toBe(rects.length);
    // (From 80 on is the line between the two rows of bays; west of the well, at 84, nothing stands on it.)
    expect(openings.filter((o) => o.x < 83.5 && Math.abs(o.z - 80) < 0.5)).toEqual([]);
  });

  it('of every room type nothing solid stands in a wall, a stair or a doorway', () => {
    for (const [doc, room] of [[house, first], [house, roomAt(house, 90, 82)], [house, roomAt(house, 78, 78, 4)]] as const) {
      const view = viewOf(doc);
      const built = buildMapGeometry(view).filter((b) => b.kind !== 'trim' && b.kind !== 'barrier' && b.max[1] > room.y + 0.3 && b.min[1] < room.y + 2).map(worldBoxBounds);
      for (const type of ROOM_TYPES) {
        const r = dressBuiltRoomCommand(doc, room, type, {});
        if ('error' in r) continue;
        const after = applyCommand(doc, r.command);
        const props = propBoxes({ ...after, entities: dressedIn(after, room) }).filter((b) => b.min[1] < room.y + 1).map(worldBoxBounds);
        for (const p of props) for (const b of built) {
          const deep = Math.min(...[0, 1, 2].map((k) => Math.min(p.max[k]!, b.max[k]!) - Math.max(p.min[k]!, b.min[k]!)));
          expect(deep, `${type}: a thing at ${p.min.map((v) => v.toFixed(2))} in ${b.min.map((v) => v.toFixed(2))}`).toBeLessThan(0.06);
        }
      }
    }
  });
});

describe('a rectangle drawn on a floor', () => {
  const view = viewOf(house);
  it('in one room it is that room, or the part of it one drew', () => {
    expect(ok(drawnRoom(view, rect(76.2, 76.3, 83.9, 83.8), 0))).toMatchObject({ y: 0 });
    // (The rest of the room is floor beside it, not a way in to keep clear.)
    const part = ok(drawnRoom(view, rect(76.2, 76.3, 80, 83.8), 0));
    expect(spaceOf(house, part).openings.map((o) => o.kind)).toEqual(['door']);
    // (Its south side is a doorway but for half a metre of wall and the corner post, which stands 10 cm proud of it.)
    expect(spaceOf(house, part).rects).toEqual([{ x0: 76.5, z0: 76.5, x1: 80, z1: 83.5 }]);
    expect(part.rects).toEqual(spaceOf(house, part).rects);
    const r = ok(dressBuiltRoomCommand(house, part, 'office', {}));
    expect(r.count).toBeGreaterThan(2);
    for (const e of applyCommand(house, r.command).entities) expect(e.position[0]).toBeLessThan(80.1);
  });

  it('drawn short of the walls it is the same room: what stands at the walls goes with the rest', () => {
    const [short, wide] = [rect(77, 77, 83.2, 83), rect(76.2, 76.2, 83.9, 83.8)].map((r) => ok(drawnRoom(view, r, 0))) as [BuiltRoom, BuiltRoom];
    expect(short).toEqual(wide);
    for (const type of ['office', 'library', 'storage'] as const) {
      const after = applyCommand(house, ok(dressBuiltRoomCommand(house, short, type, {})).command);
      expect(dressedIn(after, short).length, type).toBe(after.entities.length - house.entities.length);
      expect(applyCommand(after, ok(clearDressingCommand(after, short))).entities).toEqual(house.entities);
    }
  });

  it('a wall of windows is a wall too; a tall cupboard is something to furnish round', () => {
    const two = new MapActions(bare);
    two.step({ op: 'room', rect: [20, 20, 23, 21] });
    two.step({ op: 'wall', edges: [[21, 20, 'E'], [21, 21, 'E']] });
    for (const y of [20, 21]) two.step({ op: 'opening', edge: [21, y, 'E'], style: 'window' });
    expect(drawnRoom(viewOf(two.doc), rect(77, 77, 90, 83), 0)).toEqual({ error: expect.stringMatching(/a wall runs through it/) });
    // (Standing there, or one that crumbles and has no box among the map's walls.)
    for (const behaviour of ['solid', 'crumble'] as const) {
      const cupboard = MapEntity.parse({ id: 'cupboard', kind: 'block', position: [79, 0, 79], size: [1.8, 2.2, 0.6], yaw: 0, behaviour });
      const doc: MapDocument = { ...house, entities: [...house.entities, cupboard] };
      const room = ok(drawnRoom(viewOf(doc), rect(76.3, 76.3, 83.7, 83.7), 0));
      expect(spaceOf(doc, room).blocked?.length, behaviour).toBe(spaceOf(house, room).blocked!.length + 1);
    }
  });

  it('works in a kit piece’s own rooms, off the 4 m lines', () => {
    const m = new MapActions(bare);
    m.step({ op: 'piece', piece: 'setpiece.dorm_bay', x: 10, y: 10, z: 0, rot: 0 });
    const kit = viewOf(m.doc);
    // (The bay's rooms are furnished: read bare, the partition between two of them still tells a drawn rectangle where it ends.)
    expect(drawnRoom(kit, rect(76.3, 76.3, 83.7, 81.5), 0)).toEqual({ error: expect.stringMatching(/wall/) });
    expect(ok(drawnRoom(kit, rect(76.3, 76.3, 79.6, 81.3), 0)).y).toBeCloseTo(0, 2);
    // Picked by a click its walls are not where the lines are, and it says what to do.
    expect(anyRoomAt(m.doc, { x: 78, y: 0, z: 79 })).toEqual({ error: expect.stringMatching(/off the 4 m lines: draw a rectangle inside the room/) });
    expect(() => m.step({ op: 'dressroom', at: [78, 79], as: 'bedroom' })).toThrow(/draw a rectangle inside the room/);
  });

  it.each([
    ['a wall runs through it', rect(78, 77, 90, 83), 0, /a wall runs through it: draw it inside one room/],
    ['a stair stands in it', rect(85, 77, 91, 83), 0, /a stair stands in it: draw it beside the stair/],
    ['a stairwell is in it', rect(85, 77, 91, 83), 4, /no floor in part of it: a stairwell/],
    ['past the edge of the floor', rect(70, 77, 83, 83), 4, /no floor in part of it|a wall runs through it/],
    ['out in the open', rect(30, 30, 40, 40), 0, /there is no floor there/],
    ['a sliver', rect(77, 77, 78, 83), 0, /too small/],
    ['half the map', rect(0, 0, 60, 60), 0, /too large/],
  ] as const)('%s: refused, and it says so', (_, r, y, why) => {
    expect(drawnRoom(view, r, y)).toEqual({ error: expect.stringMatching(why) });
  });
});

describe('step lists', () => {
  it('`dressroom` furnishes the room at a place, or a rectangle, and clears it', () => {
    const m = new MapActions(structuredClone(house));
    expect(m.step({ op: 'dressroom', at: [78, 78], as: 'bedroom' })).toMatch(/^bedroom: \d+ props$/);
    const n = m.doc.entities.length;
    expect(m.step({ op: 'dressroom', at: [78, 78], as: 'office', density: 'sparse', roll: 2 })).toMatch(/^office: \d+ props$/);
    expect(m.step({ op: 'dressroom', at: [78, 78], clear: true })).toBe('cleared');
    expect(m.doc.entities.length).toBeLessThan(n);
    expect(m.step({ op: 'dressroom', rect: [76.3, 76.3, 80, 83.7], as: 'storage' })).toMatch(/^storage: \d+ props$/);
    expect(() => m.step({ op: 'dressroom', rect: [78, 77, 90, 83], as: 'storage' })).toThrow(/Can't dress it: a wall runs through it/);
    expect(() => m.step({ op: 'dressroom', at: [10, 10], as: 'storage' })).toThrow(/there is no room there/);
    expect(() => m.step({ op: 'dressroom', at: [78, 78], as: 'palace' })).toThrow(/no room type "palace"/);
    expect(() => m.step({ op: 'dressroom', as: 'bedroom' })).toThrow(/needs `at`/);
  });

  it('a tile room is dressed as its card dresses it', () => {
    // (A new map's tile has a random id, and the furniture is drawn from it: a few in a thousand get three pieces.)
    const { tiles } = base.classicStructure;
    const m = new MapActions({ ...base, entities: [], classicStructure: { ...base.classicStructure, tiles: tiles.map((t, i) => ({ ...t, id: `tile_dress_${i}` })) } });
    m.step({ op: 'dressroom', at: [0, 0], as: 'bedroom' });
    expect(m.doc.entities.every((e) => e.id.startsWith(`${dressTag(m.doc.classicStructure.tiles[0]!.id, 0)}_`))).toBe(true);
    expect(m.doc.entities.length).toBeGreaterThan(3);
  });
});
