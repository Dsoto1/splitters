import { describe, expect, it } from 'vitest';
import {
  buildMapGeometry,
  builtRoomAt,
  dressRoom,
  dressSpace,
  MapActions,
  newMapDocument,
  readRoom,
  roomCells,
  type DressOpening,
  type DressRect,
  type DressSpace,
  type MapDocument,
  type Rotation,
} from '../src/index.ts';

/**
 * Dress room in any room (docs/MAPMAKER_BLOCKS.md section 5, landing 7): a room read from what is built round it (map/roomRead.ts),
 * as a tile room is read from its tile (map/dressing.ts dressSpace).
 */
const base = newMapDocument('Rooms', new Date(0));
const bare: MapDocument = { ...base, entities: [], classicStructure: { ...base.classicStructure, tiles: [] } };
const round = (v: number) => Math.round(v * 100) / 100 + 0;
const bounds = (rects: readonly DressRect[]) => [Math.min(...rects.map((r) => r.x0)), Math.min(...rects.map((r) => r.z0)), Math.max(...rects.map((r) => r.x1)), Math.max(...rects.map((r) => r.z1))].map(round);
const area = (rects: readonly DressRect[]) => rects.reduce((n, r) => n + (r.x1 - r.x0) * (r.z1 - r.z0), 0);
const side = (o: { nx: number; nz: number }) => (o.nz < 0 ? 'N' : o.nz > 0 ? 'S' : o.nx < 0 ? 'E' : 'W');
/** A room in few words: its floor, how much wall each side has, what opens in each (kind, where along it, how wide). */
const says = (s: DressSpace) => ({
  floor: bounds(s.rects),
  wall: Object.fromEntries(['N', 'E', 'S', 'W'].map((d) => [d, round(s.walls.filter((w) => side(w) === d).reduce((n, w) => n + Math.hypot(w.x1 - w.x0, w.z1 - w.z0), 0))])),
  opens: s.openings.map((o) => ({ side: side(o), kind: o.kind, at: round(o.nx ? o.z : o.x), width: round(o.width) })).sort((a, b) => (a.side + a.at < b.side + b.at ? -1 : 1)),
});
/** The same room, to a hand's breadth. */
const same = (a: DressSpace, b: DressSpace, what: string, near = 0.35) => {
  const [p, q] = [says(a), says(b)];
  p.floor.forEach((v, i) => expect(Math.abs(v - q.floor[i]!), `${what}: floor ${p.floor} and ${q.floor}`).toBeLessThanOrEqual(0.12));
  for (const d of ['N', 'E', 'S', 'W']) expect(Math.abs(p.wall[d]! - q.wall[d]!), `${what}: wall ${d} ${p.wall[d]} and ${q.wall[d]}`).toBeLessThanOrEqual(near * 2);
  expect(p.opens.map((o) => `${o.side} ${o.kind}`), what).toEqual(q.opens.map((o) => `${o.side} ${o.kind}`));
  p.opens.forEach((o, i) => {
    expect(Math.abs(o.at - q.opens[i]!.at), `${what}: ${JSON.stringify(o)} and ${JSON.stringify(q.opens[i])}`).toBeLessThanOrEqual(near);
    expect(Math.abs(o.width - q.opens[i]!.width), `${what}: ${JSON.stringify(o)} and ${JSON.stringify(q.opens[i])}`).toBeLessThanOrEqual(near * 2);
  });
};

const tileRoom = (edges: Record<string, string>, rotation: Rotation = 0): MapDocument => ({
  ...bare,
  classicStructure: { ...bare.classicStructure, tiles: [{ id: 'tile_room', tile: 'core.room', x: 0, y: 0, z: 0, rotation, edges: { '0,0,0:N': 'wall', '0,0,0:E': 'wall', '0,0,0:S': 'wall', '0,0,0:W': 'wall', ...edges } as never }] },
});
const cell: DressRect = { x0: -4, z0: -4, x1: 4, z1: 4 };

describe('a tile room read from what is built is the room Dress room knows', () => {
  it.each(['wall', 'door', 'wide', 'arch', 'window', 'half', 'railing'])('%s in its north side, in every turn', (style) => {
    for (const rotation of [0, 1, 2, 3] as Rotation[]) {
      const doc = tileRoom({ '0,0,0:N': style }, rotation);
      same(readRoom(doc, [cell], 0), dressSpace(doc, roomCells(doc, 0, 0, 0)), `${style}, turn ${rotation}`);
    }
  });

  it('two windows side by side are two, and the pier between them is wall one can stand things against', () => {
    const s = says(readRoom(tileRoom({ '0,0,0:N': 'windows' }), [cell], 0));
    expect(s.opens.map((o) => `${o.side} ${o.kind}`)).toEqual(['N window', 'N window']);
    expect(s.opens.map((o) => Math.sign(o.at))).toEqual([-1, 1]);
    expect(s.wall.N).toBeGreaterThan(1.3);
  });

  it('an open side over a drop is an edge to keep clear; with floor or ground beyond it, a way in', () => {
    const up = tileRoom({ '0,0,0:E': 'open' });
    up.classicStructure.tiles[0]!.z = 1;
    // (A map without terrain has its ground under its lowest room.)
    up.classicStructure.tiles.push({ id: 'tile_low', tile: 'core.room', x: 3, y: 0, z: 0, rotation: 0 });
    expect(says(readRoom(up, [cell], 4)).opens).toEqual([expect.objectContaining({ side: 'E', kind: 'window' })]);
    expect(says(readRoom(tileRoom({ '0,0,0:E': 'open' }), [cell], 0)).opens).toEqual([expect.objectContaining({ side: 'E', kind: 'door' })]);
    const two = tileRoom({ '0,0,0:E': 'open' });
    two.classicStructure.tiles.push({ id: 'tile_next', tile: 'core.room', x: 1, y: 0, z: 0, rotation: 0, edges: { '0,0,0:W': 'open' } as never });
    expect(says(readRoom(two, [cell], 0)).opens).toEqual([expect.objectContaining({ side: 'E', kind: 'door' })]);
  });

  it('what stands on its floor is in the way, what hangs over it isn’t', () => {
    const doc = tileRoom({});
    const block = (id: string, y: number) => ({ id, kind: 'block' as const, position: [1, y, 1] as [number, number, number], size: [1, 1, 1] as [number, number, number], yaw: 0, material: null, tint: null, behaviour: 'solid' as const, trigger: 'step' as const, delaySeconds: 0.8, respawnSeconds: 8, health: 120 });
    expect(readRoom({ ...doc, entities: [block('cover', 0)] }, [cell], 0).blocked).toEqual([{ x0: 0.5, z0: 0.5, x1: 1.5, z1: 1.5 }]);
    expect(readRoom({ ...doc, entities: [block('beam', 2.6)] }, [cell], 0).blocked).toEqual([]);
  });
});

describe('a building’s room', () => {
  /** Two rooms of 8 × 8 m side by side with a door between them, a door out in the south of the first, a window in the east of the second. */
  const house = (level = 0) => {
    const m = new MapActions(bare);
    if (level) m.step({ op: 'room', rect: [20, 20, 23, 21] });
    m.level = level;
    m.step({ op: 'room', rect: [20, 20, 23, 21], level });
    m.step({ op: 'wall', edges: [[21, 20, 'E'], [21, 21, 'E']], level });
    m.step({ op: 'opening', edge: [21, 20, 'E'], style: 'door', level });
    m.step({ op: 'opening', edge: [20, 20, 'S'], style: 'door', level });
    m.step({ op: 'opening', edge: [23, 21, 'E'], style: 'window', level });
    return m;
  };
  const first = { x: 78, z: 78 };
  const second = { x: 86, z: 78 };

  it('is the bays with no wall between them, whichever of them one points at', () => {
    const view = house().viewDoc();
    for (const [dx, dz] of [[0, 0], [4, 0], [0, 4], [4, 4]] as const) expect(bounds(builtRoomAt(view, { x: first.x + dx - 1, y: 0, z: first.z + dz - 1 })!.rects)).toEqual([76, 76, 84, 84]);
    const far = builtRoomAt(view, { x: second.x, y: 0, z: second.z })!;
    expect(bounds(far.rects)).toEqual([84, 76, 92, 84]);
    expect(area(far.rects)).toBeCloseTo(64, 1);
    expect(builtRoomAt(view, { x: 40, y: 0, z: 40 })).toBeNull();
  });

  it.each([0, 1])('on level %i it reads as the tile room of its shape does', (level) => {
    const view = house(level).viewDoc();
    const at = builtRoomAt(view, { x: first.x, y: level * 4, z: first.z })!;
    expect(at.y).toBeCloseTo(level * 4, 2);
    const s = readRoom(view, at.rects, at.y);
    expect(says(s)).toMatchObject({ floor: [76.5, 76.5, 83.75, 83.5] });
    expect(says(s).opens).toEqual([expect.objectContaining({ side: 'E', kind: 'door' }), expect.objectContaining({ side: 'S', kind: level ? 'window' : 'door' })]);
    const other = builtRoomAt(view, { x: second.x, y: level * 4, z: second.z })!;
    expect(says(readRoom(view, other.rects, other.y)).opens.map((o) => `${o.side} ${o.kind}`)).toEqual(['E window', 'W door']);
  });

  it('a rectangle drawn on its floor, a little short of the walls or over them, is that room', () => {
    const view = house().viewDoc();
    const room = readRoom(view, builtRoomAt(view, { ...first, y: 0 })!.rects, 0);
    for (const [grow, what] of [[0, 'on the lines'], [-0.45, 'at the walls’ faces'], [-1, 'short of them'], [0.4, 'over them']] as const) {
      const drawn: DressRect = { x0: 76 - grow, z0: 76 - grow, x1: 84 + grow, z1: 84 + grow };
      same(readRoom(view, [drawn], 0), room, what, 0.12);
    }
  });

  it('turned and mirrored it reads turned and mirrored', () => {
    const m = house();
    const p = m.doc.setPieces![0]!;
    const opensOf = (doc: MapDocument) => {
      const view = new MapActions(doc).viewDoc();
      const xs = buildMapGeometry(view).filter((b) => b.kind !== 'barrier');
      const [x0, z0] = [Math.min(...xs.map((b) => b.min[0])), Math.min(...xs.map((b) => b.min[2]))];
      const [x1, z1] = [Math.max(...xs.map((b) => b.max[0])), Math.max(...xs.map((b) => b.max[2]))];
      const rooms = new Map<string, string[]>();
      for (let x = x0 + 2; x < x1; x += 4) for (let z = z0 + 2; z < z1; z += 4) {
        const at = builtRoomAt(view, { x, y: 0, z });
        if (at) rooms.set(bounds(at.rects).join(), says(readRoom(view, at.rects, at.y)).opens.map((o) => `${o.side} ${o.kind}`));
      }
      return [...rooms.values()].map((r) => r.join(', ')).sort();
    };
    expect(opensOf(m.doc)).toEqual(['E door, S door', 'E window, W door']);
    expect(opensOf({ ...m.doc, setPieces: [{ ...p, rotation: 1 }] })).toEqual(['S door, W door', 'N door, S window'].sort());
    expect(opensOf({ ...m.doc, setPieces: [{ ...p, rotation: 2 }] })).toEqual(['N door, W door', 'E door, W window'].sort());
    expect(opensOf({ ...m.doc, setPieces: [{ ...p, mirror: true }] })).toEqual(['S door, W door', 'E door, W window'].sort());
  });

  it('a linked copy with a window of its own reads with that window, and is furnished alone', () => {
    const m = house();
    const first0 = m.doc.setPieces![0]!;
    // (Two grid squares, 16 m, to the north.)
    const copy = { ...first0, id: 'copy_two', y: first0.y + 2 };
    const two = new MapActions({ ...m.doc, setPieces: [first0, copy] });
    two.step({ op: 'opening', edge: [20, 24, 'W'], style: 'window', only: true } as never);
    expect(two.doc.setPieces!.length).toBe(2);
    const view = two.viewDoc();
    const opens = (z: number) => {
      const at = builtRoomAt(view, { x: 78, y: 0, z })!;
      return says(readRoom(view, at.rects, at.y)).opens.map((o) => `${o.side} ${o.kind}`);
    };
    expect(opens(78)).toEqual(['E door', 'S door']);
    expect(opens(94)).toEqual(['E door', 'S door', 'W window']);
    const before = JSON.stringify([two.doc.setPieces, two.doc.setPieceDefs]);
    two.step({ op: 'dressroom', at: [78, 94], as: 'office' });
    expect(two.doc.entities.length).toBeGreaterThan(3);
    for (const e of two.doc.entities) expect(e.position[2], e.id).toBeGreaterThan(92);
    expect(JSON.stringify([two.doc.setPieces, two.doc.setPieceDefs])).toBe(before);
  });

  it('is furnished by Dress room’s own arrangements, clear of its doors and walls', () => {
    const view = house().viewDoc();
    const at = builtRoomAt(view, { ...first, y: 0 })!;
    const s = readRoom(view, at.rects, at.y);
    const props = dressRoom(s, 'bedroom', { seed: 3 });
    expect(props.length).toBeGreaterThan(3);
    for (const p of props) {
      expect(p.position[0], p.model).toBeGreaterThan(76.5);
      expect(p.position[0], p.model).toBeLessThan(83.75);
      expect(p.position[2], p.model).toBeGreaterThan(76.5);
      expect(p.position[2], p.model).toBeLessThan(83.5);
      for (const o of s.openings as DressOpening[]) expect(Math.hypot(p.position[0] - o.x, p.position[2] - o.z), `${p.model} before the ${o.kind}`).toBeGreaterThan(0.6);
    }
  });
});
