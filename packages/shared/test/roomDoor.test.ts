// The room door (NEXT-FORMAT 4, DOOR-NARROW): a door as wide as a house's, 2 × 2.6 m, for the Room doorway. It cuts that
// doorway, takes its size where it is put into one, hangs in a structure's where its card says so, and everybody gets
// through it: three sizes of body, both ways, straight and at 45 degrees, and bots of every size.
import { beforeAll, describe, expect, it } from 'vitest';
import {
  BODY_SIZES,
  BUILD_OPENINGS,
  CORE_BOT_PROFILES,
  DOOR,
  OPENING_BITS,
  PhysicsWorld,
  ROOM_DOOR,
  ScenarioBodies,
  TICK_RATE,
  applyCommand,
  buildMapGeometry,
  buildOccupancy,
  doorCommand,
  doorLeaves,
  doorway,
  doorwayOf,
  duplicateCommand,
  explodeSetPieceCommand,
  fitDoor,
  flipCommand,
  initPhysics,
  loadMap,
  moveCommand,
  newMapDocument,
  openingCommand,
  resolveEdge,
  roomCommand,
  rotateCommand,
  routesKnowDoor,
  serializeMap,
  setPieceFromSelection,
  sizedToWall,
  styleFits,
  wallAt,
  type EditCommand,
  type MapDocument,
  type MapEntity,
} from '../src/index.ts';
import { Match, initNavigation } from '../src/match.ts';
import { makeMap } from './helpers.ts';

beforeAll(() => Promise.all([initPhysics(), initNavigation()]));

type Door = Extract<MapEntity, { kind: 'door' }>;
type Block = Extract<MapEntity, { kind: 'block' }>;
const EAST = Math.PI / 2;
const door = (extra: Partial<Door> = {}): Door => ({ id: 'door_1', kind: 'door', position: [4, 0, 0], yaw: EAST, startOpen: false, locked: false, auto: true, ...extra });
const wall = (doorways?: Block['doorways']): Block => ({ id: 'wall_1', kind: 'block', position: [0, 0, 5], size: [12, 3.5, 0.5], yaw: 0, material: null, tint: null, behaviour: 'solid', trigger: 'step', delaySeconds: 0.8, respawnSeconds: 8, health: 120, startHidden: false, ...(doorways ? { doorways } : {}) }) as Block;
/** Two rooms side by side, the wall between them at x 4, built as `edge`. */
const rooms = (edge: string, entities: MapEntity[] = []): MapDocument => {
  const map = makeMap([{ id: 'room_a', tile: 'core.room', x: 0, y: 0, z: 0, rotation: 0, edges: { '0,0,0:E': edge } } as never, { id: 'room_b', tile: 'core.room', x: 1, y: 0, z: 0, rotation: 0 }], [[-2, 0, 0]]);
  return { ...map, entities: [...map.entities, ...entities] };
};
const put = (doc: MapDocument, d: Door) => {
  const fit = fitDoor(doc, d);
  return { fit, doc: applyCommand(doc, { kind: 'batch', commands: [{ kind: 'addEntities', entities: [fit.door] }, ...fit.commands] }) };
};
const reopened = (doc: MapDocument): MapDocument => {
  const r = loadMap(serializeMap(doc));
  if (!r.ok) throw new Error(r.issues.map((i) => i.message).join('; '));
  return r.map;
};
const between = (doc: MapDocument) => resolveEdge(buildOccupancy(doc).cells, 0, 0, 0, 'E');
const doorsOf = (doc: MapDocument) => doc.entities.filter((e): e is Door => e.kind === 'door');

describe('a door of room size', () => {
  it('is 2 m by 2.6 m, saved as such; without the field a door is what it was', () => {
    const [a, b] = doorLeaves(door({ size: 'room' }), 0);
    expect([a!.half.x * 2 + b!.half.x * 2, a!.half.y * 2]).toEqual([ROOM_DOOR.width, ROOM_DOOR.height]);
    expect([doorway(door({ size: 'room' })).half.x * 2, doorway(door()).half.x * 2]).toEqual([2, DOOR.width]);
    expect(doorLeaves(door(), 0)[0]!.half).toEqual({ x: 0.75, y: 1.5, z: DOOR.thickness / 2 });
    // The Arched door has one size.
    expect(doorway(door({ style: 'arched', size: 'room' })).half.x * 2).toBe(DOOR.width);
    expect(doorsOf(reopened(rooms('door_room', [door({ size: 'room', style: 'painted' })])))[0]).toMatchObject({ size: 'room', style: 'painted' });
    expect(doorsOf(reopened(rooms('door', [door()])))[0]).not.toHaveProperty('size');
    expect(loadMap(rooms('door', [door({ size: 'wide' as never })])).ok).toBe(false);
  });

  it('cuts the Room doorway in a wall, and another size cuts its own again', () => {
    expect([doorwayOf('oak', 'room'), doorwayOf('oak'), doorwayOf('arched', 'room')]).toEqual(['door_room', 'door', 'door_arched']);
    const { doc } = put(rooms('wall'), door({ size: 'room' }));
    expect(between(doc)).toBe('door_room');
    const d = doorsOf(doc)[0]!;
    const wide = fitDoor(doc, { ...d, size: undefined });
    expect(between(applyCommand(doc, { kind: 'batch', commands: wide.commands }))).toBe('door');
  });

  it('put into a Room doorway a door takes that size; into any other wall it doesn’t', () => {
    expect(sizedToWall(rooms('door_room'), door())).toMatchObject({ size: 'room' });
    expect(put(rooms('door_room'), sizedToWall(rooms('door_room'), door())).fit.commands).toEqual([]);
    for (const edge of ['door', 'wall', 'window', 'door_arched']) expect(sizedToWall(rooms(edge), door()), edge).not.toHaveProperty('size');
    expect(sizedToWall(rooms('door_room'), door({ style: 'arched' }))).not.toHaveProperty('size');
    // In a wall of free blocks: that doorway's middle, too, where the tool's half-metre grid misses it.
    const doc = { ...rooms('wall'), entities: [...rooms('wall').entities, wall([{ style: 'door_room', at: 1.2 }])] };
    const into = sizedToWall(doc, door({ position: [1, 0, 5], yaw: 0 }));
    expect(into).toMatchObject({ size: 'room', position: [1.2, 0, 5] });
    expect(fitDoor(doc, into).commands).toEqual([]);
    expect(sizedToWall(doc, door({ position: [-3, 0, 5], yaw: 0 }))).not.toHaveProperty('size');
  });

  it('two stand 2 m apart in one wall of blocks, where two of full size would not', () => {
    const doc = { ...rooms('wall'), entities: [...rooms('wall').entities, wall()] };
    const side = (size?: 'room') => {
      const first = put(doc, door({ position: [-1, 0, 5], yaw: 0, size })).doc;
      return put(first, door({ id: 'door_2', position: [1.25, 0, 5], yaw: 0, size })).doc.entities.find((e): e is Block => e.id === 'wall_1')!.doorways!.map((d) => [d.style, d.at]);
    };
    expect(side('room')).toEqual([['door_room', -1], ['door_room', 1.25]]);
    expect(side()).toEqual([['door', 1.25]]);
  });
});

describe('a room door copied, turned, mirrored, taken into a set piece and out of it', () => {
  const doc = rooms('door_room', [door({ size: 'room', style: 'painted', locked: true })]);
  const sel = { tiles: ['room_a'], entities: ['door_1'] };
  const done = (r: EditCommand | { command: EditCommand } | { error: string }): MapDocument => {
    if ('error' in r) throw new Error(r.error);
    return applyCommand(doc, 'command' in r ? r.command : r);
  };
  const is = { size: 'room', style: 'painted', locked: true };

  it('stays a room door with what is set on it', () => {
    expect(doorsOf(done(duplicateCommand(doc, sel))).map((d) => [d.size, d.style, d.locked])).toEqual([['room', 'painted', true], ['room', 'painted', true]]);
    expect(doorsOf(done(rotateCommand(doc, sel)))[0]).toMatchObject(is);
    const flipped = done(flipCommand(doc, sel));
    expect(doorsOf(flipped)[0]).toMatchObject(is);
    expect(doorsOf(reopened(done(moveCommand(doc, { tiles: [], entities: ['door_1'] }, 0, 0, 0.25))))[0]).toMatchObject(is);
  });

  it('is one in a set piece saved from it, and again when that is exploded', () => {
    const r = setPieceFromSelection(doc, sel, [0, 0, 0], { displayName: 'Study' });
    if ('error' in r) throw new Error(r.error);
    expect(r.definition.parts.find((p) => p.kind === 'door')).toMatchObject(is);
    const placed: MapDocument = { ...doc, entities: doc.entities.filter((e) => e.kind !== 'door'), setPieceDefs: [r.definition], setPieces: [{ id: 'study_1', piece: r.definition.id, x: 0, y: 5, z: 0, rotation: 1, mirror: true }] as never };
    expect(doorsOf(reopened(placed))).toEqual([expect.objectContaining(is)]);
    const out = explodeSetPieceCommand(placed, 'study_1');
    if ('error' in out) throw new Error(out.error);
    expect(doorsOf(applyCommand(placed, out.command))).toEqual([expect.objectContaining(is)]);
  });
});

describe('a room door in a structure', () => {
  const blank = (): MapDocument => {
    const d = newMapDocument('Rooms');
    return { ...d, classicStructure: { ...d.classicStructure, tiles: [] }, terrain: null };
  };
  const ok = (r: { command: EditCommand } | { error: string }): EditCommand => {
    if ('error' in r) throw new Error(r.error);
    return r.command;
  };
  const EDGE = { bay: [3, 2] as const, side: 'S' as const };
  const house = (): MapDocument => {
    const doc = applyCommand(blank(), ok(roomCommand(blank(), { x0: 2, y0: 2, x1: 5, y1: 5 }, 0)));
    return applyCommand(doc, ok(openingCommand(doc, EDGE, 0, 'door_room')));
  };

  it('MapMaker offers it among the openings, and it fits one bay', () => {
    expect(BUILD_OPENINGS).toContain('door_room');
    expect(styleFits('door_room', 2)).toBe(true);
  });

  it('its Room doorway is an empty opening, as ever, until its card hangs a door in it; taken out again it is empty', () => {
    const doc = house();
    expect(doorsOf(reopened(doc))).toEqual([]);
    const hung = applyCommand(doc, ok(doorCommand(doc, EDGE, 0, { kind: 'painted' })));
    expect(wallAt(hung, EDGE, 0)).toMatchObject({ style: 'door_room', door: { kind: 'painted', ref: 1 } });
    const [d] = doorsOf(reopened(hung));
    expect(d).toMatchObject({ size: 'room', style: 'painted', id: wallAt(hung, EDGE, 0)!.doorId });
    // No kind said: oak. Locked, opened by E: as any door of a structure.
    const plain = applyCommand(doc, ok(doorCommand(doc, EDGE, 0, { locked: true })));
    expect(doorsOf(reopened(plain))[0]).toMatchObject({ size: 'room', style: 'oak', locked: true });
    const bare = applyCommand(hung, ok(doorCommand(hung, EDGE, 0, null)));
    expect(doorsOf(reopened(bare))).toEqual([]);
    expect(wallAt(bare, EDGE, 0)!.style).toBe('door_room');
    // Made a Room doorway again it keeps its door; made a Doorway too, in that one's size.
    expect(wallAt(applyCommand(hung, ok(openingCommand(hung, EDGE, 0, 'door_room'))), EDGE, 0)!.door).toMatchObject({ kind: 'painted' });
    const wide = doorsOf(reopened(applyCommand(hung, ok(openingCommand(hung, EDGE, 0, 'door')))))[0]!;
    expect([wide.style, wide.size]).toEqual(['painted', undefined]);
  });
});

describe('through a room door', () => {
  const LOOK = { small: 'core.bandit', standard: undefined, large: 'core.knight' } as const;
  const played = (extra: Partial<Door> = {}) => {
    const map = rooms('door_room', [door({ size: 'room', style: 'oak', ...extra })]);
    map.entities.push({ id: 'spawn_far', kind: 'spawn', position: [10, 0, 2], yaw: 0, faction: null } as MapEntity);
    return reopened(map);
  };

  it('every size of body walks, both ways, straight and at 45 degrees', { timeout: 120_000 }, () => {
    for (const size of ['small', 'standard', 'large'] as const) {
      const match = new Match(played(), undefined, 3);
      const me = match.addHuman('me', LOOK[size])!;
      expect(me.size, size).toBeCloseTo(BODY_SIZES[size].scale);
      let seq = 0;
      const run = (ticks: number, yaw: number, forward = 1) => {
        for (let i = 0; i < ticks; i++) {
          match.queueInputs(me.slot, [{ seq: ++seq, forward, right: 0, yaw, pitch: 0, buttons: 0 }]);
          match.step();
        }
      };
      for (const way of [1, -1]) {
        for (const angle of [0, Math.PI / 4, -Math.PI / 4]) {
          // Aimed at the doorway's middle from 2.6 m off, along that angle; shut when it starts.
          const yaw = way * EAST + angle;
          const [dx, dz] = [Math.sin(yaw), Math.cos(yaw)];
          me.move = { pos: { x: 4 - dx * 2.6 - way * 3, y: 0, z: -dz * 2.6 }, velY: 0, grounded: true };
          for (let i = 0; i < TICK_RATE * 4 && (match.scenario.doorOpen('door_1') ?? 0) > 0; i++) match.step();
          me.move = { pos: { x: 4 - dx * 2.6, y: 0, z: -dz * 2.6 }, velY: 0, grounded: true };
          run(Math.round(TICK_RATE * 1.6), yaw);
          expect(way * (me.move.pos.x - 4), `${size}, way ${way}, ${Math.round((angle * 180) / Math.PI)} degrees`).toBeGreaterThan(1.2);
        }
      }
    }
  });

  it('shut it fills its doorway; open it is clear from post to post; and it never shuts on somebody in it', { timeout: 60_000 }, () => {
    const map = played({ auto: false });
    const physics = new PhysicsWorld(buildMapGeometry(map));
    const bodies = new ScenarioBodies(physics, map);
    const index = map.entities.findIndex((e) => e.kind === 'door');
    const open = (y: number, z: number) => physics.raycastWorld({ x: 2, y, z }, { x: 1, y: 0, z: 0 }, 4) === null;
    for (const y of [0.1, 1.3, 2.5]) for (const z of [-0.95, -0.5, 0, 0.5, 0.95]) expect(open(y, z), `shut, y ${y}, z ${z}`).toBe(false);
    bodies.setDoorOpen(index, 1);
    bodies.commit();
    for (const y of [0.1, 1.3, 2.5]) for (const z of [-0.95, -0.5, 0, 0.5, 0.95]) expect(open(y, z), `open, y ${y}, z ${z}`).toBe(true);
    for (const z of [-1.1, 1.1]) expect(open(1.3, z), `the wall beside it, z ${z}`).toBe(false);
    expect(open(2.75, 0), 'the wall over it').toBe(false);

    const match = new Match(played(), undefined, 5);
    const me = match.addHuman('me', 'core.knight')!;
    const stand = (x: number, z: number, seconds: number) => {
      me.move = { pos: { x, y: 0, z }, velY: 0, grounded: true };
      for (let i = 0; i < TICK_RATE * seconds; i++) match.step();
      return match.scenario.doorOpen('door_1');
    };
    expect(stand(2.5, 0, 1)).toBe(1);
    // Told to shut while someone stands in it, at either post too: it waits.
    for (const z of [0, 0.5, -0.5]) {
      me.move = { pos: { x: 4, y: 0, z }, velY: 0, grounded: true };
      match.step();
      expect(stand(4, z, 4), `in it at z ${z}`).toBe(1);
      expect(Math.abs(me.move.pos.x - 4)).toBeLessThan(0.05);
    }
    expect(stand(-3, 0, 4)).toBe(0);
  });

  it('bots of every size find their way through it to the gun behind it', { timeout: 120_000 }, () => {
    for (const size of ['small', 'standard', 'large'] as const) {
      const map = played();
      map.entities.push({ id: 'gun_1', kind: 'pickup', position: [9, 0, 0], item: 'core.weapon_shotgun', respawnSeconds: null } as MapEntity);
      const match = new Match(map, undefined, 11);
      const bot = match.addBot('b', { ...CORE_BOT_PROFILES[0]!, exploration: 100 }, undefined, false, { look: LOOK[size] ?? 'core.soldier' })!;
      expect(bot.size, size).toBeCloseTo(BODY_SIZES[size].scale);
      bot.move = { pos: { x: -2, y: 0, z: 2.5 }, velY: 0, grounded: true };
      let far = -Infinity;
      for (let t = 0; t < TICK_RATE * 25 && far < 6; t++) {
        match.step();
        if (bot.alive) far = Math.max(far, bot.move.pos.x);
      }
      expect(far, size).toBeGreaterThan(6);
    }
  });

  it('a map says which doors the bots’ routes can keep out of: the first of them', () => {
    const doors = Array.from({ length: OPENING_BITS + 2 }, (_, i) => door({ id: `door_${i}` }));
    expect(doors.map((d) => routesKnowDoor({ entities: doors }, d.id))).toEqual([...Array(OPENING_BITS).fill(true), false, false]);
    expect(routesKnowDoor({ entities: doors }, 'none')).toBe(true);
  });
});
