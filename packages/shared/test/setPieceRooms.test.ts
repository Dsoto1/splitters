// Rooms as a choice (St. Jasper's, 2026-12): the Classroom Bay's and the Admin Bay's two rooms and the Admin Entry Bay's
// north one, each what its option says (South classroom, North classroom; South office, North office). The first choice is
// the room as the bay was first built, to the last part, so no map changes; every other choice puts other furniture in
// its place: our own pieces only, no block, a lane 2 m wide in from the door, nothing solid within 1.5 m of the door, and
// on a match's own floor for bots (its furniture standing, what can be shot apart included) a bot walks from the hall to
// every open spot of the room or sees it from where it walks, in every turn and mirror: nobody is safe behind a desk. A
// classroom's choice has no more things than the first; an office's is a room equipped for its work, eight to ten things
// (owner, 2026-12-24: "Every accessible room must look equipped for its purpose, with clear paths"). And the Admin Bay's
// corridor pictures: painted ones in one piece, as solid as the frames they stand for.
import { beforeAll, describe, expect, it } from 'vitest';
import {
  BODY_SIZES,
  PLAYER,
  PhysicsWorld,
  blockBoxes,
  boxBounds,
  buildMapGeometry,
  builtInSetPieces,
  initPhysics,
  loadMap,
  mapTerrainMesh,
  mirrorWidth,
  newTerrain,
  propBoxes,
  propMaterial,
  rotateXZ,
  serializeMap,
  type MapDocument,
  type Rotation,
  type Vec3,
} from '../src/index.ts';
import { initNavigation, mapNavigation } from '../src/match.ts';
import { makeMap } from './helpers.ts';

beforeAll(() => Promise.all([initPhysics(), initNavigation()]));

const library = builtInSetPieces();
type Prop = Extract<MapDocument['entities'][number], { kind: 'prop' }>;
type Side = 'south' | 'north';

function bay(piece: string, options: Record<string, string>, rotation: Rotation = 0, mirror = false): MapDocument {
  const map = makeMap([{ id: 'home', tile: 'core.room', x: -20, y: -20, z: 0, rotation: 0 }], [[-160, 0, -160]]);
  const r = loadMap(serializeMap({ ...map, setPieces: [{ id: 'piece', piece, x: 0, y: 0, z: 0, rotation, mirror, pack: 'collegiate', overrides: { options } }], terrain: newTerrain(200, 2, [0, 0], 'grass') }));
  if (!r.ok) throw new Error(r.issues.filter((i) => i.severity === 'error').map((i) => i.message).join('; '));
  return r.map;
}

/** Each bay: its first choice, today's furniture as first built (model, place, turn), and the rooms' inside (x, z). */
const BAYS = {
  'setpiece.classroom_bay': {
    sides: ['south', 'north'],
    things: [1, 6],
    first: 'lessons',
    rooms: ['science', 'maps', 'field', 'study', 'music', 'cleared'],
    // (Since 25 December the teacher's desk stands across the corner by the hall, not straight against the board's wall, and the rows 1.03 m apart, not 0.80.)
    built: [
      ['kit.table.school_desks', -1.765, -1.55, 1.571], ['kit.table.school_desks', -0.235, -1.55, 1.571], ['kit.table.school_desks_three_left', 1.295, -1.73, 1.571],
      ['kit.table.desk', -3.03, 1.59, -0.785], ['kit.board.chalk', -3.89, -1.55, 1.571], ['kit.board.screen', -3.87, -1.55, 1.571],
      ['kit.table.school_desks', -1.765, 9.55, 1.571], ['kit.table.school_desks', -0.235, 9.55, 1.571], ['kit.table.school_desks_three_right', 1.295, 9.73, 1.571],
      ['kit.table.desk', -3.03, 6.41, -2.356], ['kit.board.chalk', -3.89, 9.55, 1.571], ['kit.board.screen', -3.87, 9.55, 1.571],
    ],
  },
  'setpiece.admin_bay': {
    sides: ['south', 'north'],
    things: [7, 10],
    first: 'office',
    rooms: ['registrar', 'commandant', 'records', 'meeting', 'waiting', 'duty'],
    built: [
      ['kit.table.desk', -1.6, -0.9, 0], ['kit.seat.office', -1.6, -1.75, 0], ['kit.bookcase.tall', -3.65, -1.6, 1.571],
      ['kit.table.desk', -1.6, 8.9, 3.142], ['kit.seat.office', -1.6, 9.75, 3.142], ['kit.bookcase.tall', -3.65, 9.6, 1.571],
    ],
  },
  'setpiece.admin_entry_bay': {
    sides: ['north'],
    things: [7, 10],
    first: 'office',
    rooms: ['registrar', 'commandant', 'records', 'meeting', 'waiting', 'duty'],
    built: [['kit.table.desk', -1.6, 8.9, 3.142], ['kit.seat.office', -1.6, 9.75, 3.142], ['kit.bookcase.tall', -3.65, 9.6, 1.571]],
  },
} as const;
/** A room's floor: x −3.94 to 3.94; from the hall's wall (z 2.5 south, 5.5 north) to the windows; its door x 1.3 to 3.3. */
const ROOM = { x: [-3.94, 3.94], south: [-3.42, 2.5], north: [5.5, 11.42] } as const;
const DOOR = { x0: 1.3, x1: 3.3 };
const inRoom = (p: Prop, side: Side) => p.position[2] > ROOM[side][0] && p.position[2] < ROOM[side][1] && !p.model.startsWith('kit.door.');
const props = (map: MapDocument) => map.entities.filter((e): e is Prop => e.kind === 'prop');
const blocks = (map: MapDocument) => map.entities.filter((e) => e.kind === 'block').length;
/** What stands in a player's way in a room, seen from above: what never breaks, and (`all`) the desks and seats that do. */
const solids = (map: MapDocument, side: Side, all = false) =>
  [...propBoxes(map), ...(all ? propBoxes(map, true) : [])]
    .filter((b) => props(map).some((p) => inRoom(p, side) && b.sourceId === p.id))
    .map((b) => boxBounds(b))
    .filter((b) => b.min[1] < 1.8);
const up = (p: Vec3, y: number): Vec3 => ({ x: p.x, y: p.y + y, z: p.z });

for (const [piece, { sides, things, first, rooms, built }] of Object.entries(BAYS)) {
  describe(`${piece}: what each room is, as a choice`, () => {
    const def = library.pieces.get(piece)!;
    const both = (room: string) => Object.fromEntries(sides.map((side: Side) => [side, room]));

    it('has a choice for each of its rooms, the room as first built first', () => {
      for (const name of sides) expect(def.options!.find((o) => o.name === name)!.choices.map((c) => c.value), name).toEqual([first, ...rooms]);
    });

    it('unset is the room as first built, to the last part', () => {
      const map = bay(piece, {});
      const made = sides.flatMap((side: Side) => props(map).filter((p) => inRoom(p, side))).map((p) => [p.model, +p.position[0].toFixed(3), +p.position[2].toFixed(3), +(p.yaw ?? 0).toFixed(3)]);
      const wall = piece === 'setpiece.admin_bay' ? made.filter(([m]) => !/^kit\.(cabinet\.trophy|sign\.)/.test(m as string)) : made;
      expect(wall).toEqual(built.map((b) => [...b]));
      const { entities } = bay(piece, both(first));
      expect(entities).toEqual(map.entities);
    });

    for (const room of rooms) {
      it(`${room}: our own pieces, ${things.join(' to ')} of them, clear of the door`, () => {
        const today = bay(piece, {});
        const map = bay(piece, both(room));
        expect(props(map).every((p) => p.model.startsWith('kit.')), 'our own pieces only').toBe(true);
        expect(blocks(map)).toBe(blocks(today));
        for (const side of sides as readonly Side[]) {
          const own = props(map).filter((p) => inRoom(p, side));
          expect(own.length, side).toBeGreaterThanOrEqual(things[0]);
          expect(own.length, side).toBeLessThanOrEqual(things[1]);
          expect(solids(map, side, true).length, `${side}: something to stand behind`).toBeGreaterThan(0);
          const wall = side === 'south' ? ROOM.south[1] : ROOM.north[0];
          const s = side === 'south' ? -1 : 1;
          for (const b of solids(map, side, true)) {
            // The lane: straight in from the door to the windows, 2 m wide.
            expect(b.max[0] <= DOOR.x0 + 1e-6 || b.min[0] >= DOOR.x1 - 1e-6, `${side}: ${JSON.stringify(b)} stands in the door's lane`).toBe(true);
            const near = Math.min(...[b.min[2], b.max[2]].map((z) => (z - wall) * s));
            expect(Math.hypot(Math.max(0, DOOR.x0 - b.max[0], b.min[0] - DOOR.x1), Math.max(0, near)), `${side}: ${JSON.stringify(b)} from the door`).toBeGreaterThanOrEqual(1.5 - 1e-6);
          }
        }
      });
    }

    it('a bot walks from the hall to every open spot of every room, or sees it from where it walks, in every turn', { timeout: 240_000 }, () => {
      const W = mirrorWidth(def);
      for (const room of [first, ...rooms]) {
        // The open spots, on the unturned bay: half a metre apart, 0.65 m clear of everything that stands there and of the walls.
        const plain = bay(piece, both(room));
        const spots: Vec3[] = [];
        for (const side of sides as readonly Side[]) {
          const boxes = solids(plain, side, true);
          for (let x = ROOM.x[0] + 0.7; x <= ROOM.x[1] - 0.69; x += 0.5) {
            for (let z = ROOM[side][0] + 0.7; z <= ROOM[side][1] - 0.69; z += 0.5) {
              if (boxes.every((b) => Math.hypot(Math.max(0, b.min[0] - x, x - b.max[0]), Math.max(0, b.min[2] - z, z - b.max[2])) > 0.65)) spots.push({ x, y: 0, z });
            }
          }
        }
        expect(spots.length, room).toBeGreaterThan(20 * sides.length);
        for (const rotation of [0, 1, 2, 3] as Rotation[]) {
          for (const mirror of def.mirror === 'free' ? [false, true] : [false]) {
            const map = bay(piece, both(room), rotation, mirror);
            // The floor a match builds for its bots, and the world as it stands when the round starts, to look through.
            const { nav, physics } = mapNavigation(map);
            const world = new PhysicsWorld([...buildMapGeometry(map), ...propBoxes(map, true), ...blockBoxes(map, true)], mapTerrainMesh(map));
            const at = (p: Vec3): Vec3 => {
              const [x, z] = rotateXZ(mirror ? W * 8 - p.x : p.x, p.z, rotation);
              return { x, y: p.y, z };
            };
            const hall = at({ x: 0, y: 0, z: 4 });
            const open = spots.map(at);
            const walked = open.filter((to) => {
              const end = nav.findPath(hall, to)?.at(-1);
              return end && Math.hypot(end.x - to.x, end.y - to.y, end.z - to.z) <= 1.2;
            });
            const hidden = open.filter((p) => !walked.includes(p) && !walked.some((q) => world.lineOfSight(up(q, PLAYER.eyeHeight), up(p, PLAYER.eyeHeight / 2))));
            const where = `${room} turned ${rotation}${mirror ? ' mirrored' : ''}`;
            expect(hidden, `${where}: neither walked to (within 1.2 m) nor seen`).toEqual([]);
            expect(walked.length / open.length, `${where}: the part a bot walks to`).toBeGreaterThan(0.75);
            nav.destroy();
            physics.free();
            world.free();
          }
        }
      }
    });
  });
}

/** Every spot of a room, 5 cm apart ("x,z" in twentieths of a metre, the north room's turned over onto the south one), that a body reaches from its door, `clear` metres clear of everything. */
function walked(world: PhysicsWorld, side: Side, scale: number, clear: number, door: [number, number] = [46, 24]): Set<string> {
  // (headroom leaves 3 cm of a body out)
  const fits = (i: number, j: number) => world.headroom({ x: i / 20, y: 0, z: side === 'south' ? j / 20 : 8 - j / 20 }, PLAYER.height * scale, PLAYER.radius * scale + 0.03 + clear);
  const seen = new Set<string>(), next = [door];
  for (let at; (at = next.pop()); ) {
    const [i, j] = at, key = `${i},${j}`;
    if (seen.has(key) || i < -78 || i > 78 || j < -68 || j > 48 || !fits(i, j)) continue;
    seen.add(key);
    next.push([i + 1, j], [i - 1, j], [i, j + 1], [i, j - 1]);
  }
  return seen;
}

describe('setpiece.classroom_bay: the teacher\'s desk', () => {
  // (Until 25 December it stood 0.29 m from the board's wall: no room for a chair, and in Lessons nobody got past it to the board.)
  // The front of the room, in steps of 5 cm: before the board, and before the desk where that stands before the board.
  const front = { lessons: '-62,-40', maps: '-33,-30', cleared: '-33,-30' } as const;
  it.each(['lessons', 'maps', 'cleared'] as const)('%s: a chair fits behind it, and a body of every size walks from the door to the front of the room', (room) => {
    const map = bay('setpiece.classroom_bay', { south: room, north: room });
    const world = new PhysicsWorld([...buildMapGeometry(map), ...propBoxes(map, true), ...blockBoxes(map, true)], mapTerrainMesh(map));
    for (const side of ['south', 'north'] as const) {
      const desk = props(map).find((p) => p.model === 'kit.table.desk' && inRoom(p, side))!;
      const chair = 0.41 + 0.35;
      expect(world.headroom({ x: desk.position[0] + Math.sin(desk.yaw!) * chair, y: 0, z: desk.position[2] + Math.cos(desk.yaw!) * chair }, 1.2, 0.33), `${side}: a chair's place, 0.6 m wide`).toBe(true);
      for (const [name, size] of Object.entries(BODY_SIZES)) {
        const seen = walked(world, side, size.scale, 0.02);
        expect(seen.has(front[room]), `${side}: ${name}, ${seen.size} spots from the door`).toBe(true);
      }
    }
    world.free();
  });
});

describe('what looks open lets every body in', () => {
  // (Until 25 December the pupils' rows stood 0.80 and 0.70 m apart, the stalls' fronts 0.65 and 0.70 m, the registrar's second desk 0.71 and 0.74 m from the hall's wall: a standard body is 0.80 m wide, a large one 0.94 m.)
  const ways: [string, string, Side[], Record<string, string>, string[], [number, number]?][] = [
    ['between the rows in Lessons', 'setpiece.classroom_bay', ['south', 'north'], {}, ['-24,-50', '6,-50']],
    ['between the rows in Lessons', 'setpiece.classroom_entry_bay', ['north'], {}, ['-24,-50', '6,-50']],
    ['between the rows in Maps', 'setpiece.classroom_bay', ['south', 'north'], { south: 'maps', north: 'maps' }, ['1,-50']],
    ['between the rows in Science', 'setpiece.classroom_bay', ['south', 'north'], { south: 'science', north: 'science' }, ['3,-50']],
    ['behind both of the registrar\'s desks', 'setpiece.admin_bay', ['south', 'north'], { south: 'registrar', north: 'registrar' }, ['-65,35', '-65,-52']],
    ['behind both of the registrar\'s desks', 'setpiece.admin_entry_bay', ['north'], { north: 'registrar' }, ['-65,35', '-65,-52']],
    ['up to both toilets', 'setpiece.dorm_bay_end', ['south'], { room: 'washroom' }, ['-52,-60', '-52,-34'], [0, 44]],
  ];
  it.each(ways)('%s: %s', (_, piece, sides, options, spots, door) => {
    const map = bay(piece, options);
    const world = new PhysicsWorld([...buildMapGeometry(map), ...propBoxes(map, true), ...blockBoxes(map, true)], mapTerrainMesh(map));
    for (const side of sides) {
      for (const [name, size] of Object.entries(BODY_SIZES)) {
        const seen = walked(world, side, size.scale, 0.01, door);
        expect(spots.filter((spot) => !seen.has(spot)), `${side}: ${name}, ${seen.size} spots from the door`).toEqual([]);
      }
    }
    world.free();
  });
});

describe('setpiece.admin_bay: its east end closed', () => {
  // (The bookcases, benches and boards of six rooms stood 44 cm in the wall that closes it: they were placed for a hall that runs on.)
  it.each(['office', ...BAYS['setpiece.admin_bay'].rooms])('%s: no furniture stands in that wall', (room) => {
    const map = bay('setpiece.admin_bay', { south: room, north: room, end: 'east' });
    const things = new Set(props(map).map((p) => p.id));
    const walls = buildMapGeometry(map).filter((b) => b.kind !== 'prop' && !things.has(b.sourceId ?? '')).map((b) => boxBounds(b)).filter((b) => b.min[0] > 3.4 && b.max[0] - b.min[0] < 0.6 && b.max[1] > 0.3);
    expect(walls.length).toBeGreaterThan(0);
    const inside: string[] = [];
    for (const b of [...propBoxes(map), ...propBoxes(map, true)]) {
      const model = props(map).find((p) => p.id === b.sourceId)?.model ?? '';
      if (model.startsWith('kit.door.')) continue;
      const box = boxBounds(b);
      for (const w of walls) if ([0, 1, 2].every((k) => Math.min(box.max[k]!, w.max[k]!) - Math.max(box.min[k]!, w.min[k]!) > 0.02)) inside.push(`${model} at x ${box.min[0].toFixed(2)} to ${box.max[0].toFixed(2)}, z ${box.min[2].toFixed(2)} to ${box.max[2].toFixed(2)}`);
    }
    expect(inside).toEqual([]);
    // What hangs on it hangs before it: on the open bay's own wall it would be out of sight behind this one.
    for (const p of props(map)) if (!p.model.startsWith('kit.door.')) expect(p.position[0], p.model).toBeLessThan(3.5);
  });
});

describe('setpiece.admin_bay: the corridor\'s pictures', () => {
  const plain = { hall: 'plain' };
  /** Everything solid in the corridor's strip before its north wall, as boxes sorted by place (cm). */
  const inHall = (map: MapDocument) =>
    buildMapGeometry(map)
      .filter((b) => b.min[2] > 5.1 && b.max[2] < 5.21 && b.min[1] > 1.5 && b.max[1] < 2.45)
      .map((b) => [...b.min, ...b.max].map((v) => Math.round(v * 1000)))
      .sort((a, b) => a[0]! - b[0]! || a[1]! - b[1]! || a[2]! - b[2]!);

  it('unset are the three frames with their plain canvases, as built', () => {
    const map = bay('setpiece.admin_bay', plain);
    expect(map.entities.filter((e) => e.kind === 'block' && e.name?.startsWith('Framed picture'))).toHaveLength(6);
    expect(bay('setpiece.admin_bay', { ...plain, pictures: 'frames' }).entities).toEqual(map.entities);
  });

  for (const pictures of ['officers', 'scenes']) {
    it(`${pictures}: painted canvases in the same three frames, solid where the plain ones were`, () => {
      const [today, map] = [bay('setpiece.admin_bay', plain), bay('setpiece.admin_bay', { ...plain, pictures })];
      expect(blocks(map)).toBe(blocks(today) - 3);
      expect(map.entities.filter((e) => e.kind === 'block' && e.name === 'Framed picture: frame')).toHaveLength(3);
      expect(props(map)).toHaveLength(props(today).length + 1);
      expect(inHall(map)).toEqual(inHall(today));
      expect(inHall(map)).toHaveLength(6);
      // To a bullet they are what they were: canvas, and the frame's wood round it.
      const painted = props(map).find((p) => p.model === 'kit.school.pictures')!;
      expect(propMaterial(painted.model)).toBe('drywall');
    });

    it(`${pictures}: the reception's two frames keep their plain canvases`, () => {
      const hung = (map: MapDocument) => map.entities.filter((e) => e.kind === 'block' && e.name?.startsWith('Framed picture')).map((e) => JSON.stringify({ ...e, id: '' })).sort();
      const [today, map] = [bay('setpiece.admin_bay', { hall: 'reception' }), bay('setpiece.admin_bay', { hall: 'reception', pictures })];
      expect(hung(map)).toEqual(hung(today));
      expect(hung(map)).toHaveLength(4);
      expect(props(map)).toHaveLength(props(today).length);
    });
  }
});
