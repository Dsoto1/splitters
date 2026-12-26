// A Dorm Bay's south side as one large room behind one arched window (St. Jasper's, 2026-12: Aldergrove's long front, "a
// run of bays … each with a tall arched upper window"), a choice of the Dorm Bay and of the Dorm Bay with two rooms shut.
// The first choice is the bay as first built, to the last part. In the large room both doors to the hall stay, a lane from
// each to the window's wall is free, nothing solid stands within 1.5 m of a door, and bots reach every open spot of it.
// Its fourth look is a bedroom for four (the owner, 2026-12-25: a dorm floor's study spaces become furnished cadet bedrooms).
import { beforeAll, describe, expect, it } from 'vitest';
import {
  PhysicsWorld, boxBounds, buildMapGeometry, builtInSetPieces, initPhysics, loadMap, mapTerrainMesh, mirrorWidth, navLinks, newTerrain, propBoxes, rotateXZ, serializeMap,
  type MapDocument, type Rotation, type Vec3,
} from '../src/index.ts';
import { NavWorld, initNavigation } from '../src/match.ts';
import { makeMap } from './helpers.ts';

beforeAll(() => Promise.all([initPhysics(), initNavigation()]));

const library = builtInSetPieces();
type Prop = Extract<MapDocument['entities'][number], { kind: 'prop' }>;
const LIGHT = { roomDoors: 'slim_room', furniture: 'set' };
const ROOMS = ['study', 'common', 'officers', 'cadets_four'];

function bay(piece: string, options: Record<string, string>, rotation: Rotation = 0, mirror = false): MapDocument {
  const map = makeMap([{ id: 'home', tile: 'core.room', x: -20, y: -20, z: 0, rotation: 0 }], [[-160, 0, -160]]);
  const r = loadMap(serializeMap({ ...map, setPieces: [{ id: 'piece', piece, x: 0, y: 0, z: 0, rotation, mirror, pack: 'collegiate', overrides: { options } }], terrain: newTerrain(200, 2, [0, 0], 'grass') }));
  if (!r.ok) throw new Error(r.issues.filter((i) => i.severity === 'error').map((i) => i.message).join('; '));
  return r.map;
}
const props = (map: MapDocument) => map.entities.filter((e): e is Prop => e.kind === 'prop');
const inRoom = (p: Prop) => p.position[2] < 2.08 && !p.model.startsWith('kit.door.');
/** What a piece brings: a cadet's half of a room is one piece with a bunk and its footlocker, two desks with hutches and the closets in it. */
const brings = (p: Prop) => (p.model === 'kit.room.cadet' ? 4 : 1);
const blocks = (map: MapDocument) => map.entities.filter((e) => e.kind === 'block' && !e.glass).length;
/** What stands in the room below a player's head: what never breaks, and (`all`) what does. */
const solids = (map: MapDocument, all = false) =>
  [...propBoxes(map), ...(all ? propBoxes(map, true) : [])].filter((b) => props(map).some((p) => inRoom(p) && b.sourceId === p.id)).map((b) => boxBounds(b)).filter((b) => b.min[1] < 1.8);

for (const piece of ['setpiece.dorm_bay', 'setpiece.dorm_bay_closed']) {
  describe(`${piece}: one large room on its south side`, () => {
    const def = library.pieces.get(piece)!;

    it('is a choice beside the two rooms as first built, which stay to the last part', () => {
      expect(def.options!.find((o) => o.name === 'south')!.choices.map((c) => c.value)).toEqual(['cadets', ...ROOMS]);
      for (const base of [{}, { roomDoors: 'slim' }, LIGHT] as Record<string, string>[]) expect(bay(piece, { ...base, south: 'cadets' }).entities).toEqual(bay(piece, base).entities);
    });

    for (const room of ROOMS) {
      it(`${room}: our own pieces, both doors, clear lanes, one arched window with glass`, () => {
        const two = bay(piece, LIGHT);
        const map = bay(piece, { ...LIGHT, south: room });
        const own = props(map).filter(inRoom);
        expect(own.every((p) => p.model.startsWith('kit.')), 'our own pieces only').toBe(true);
        const furniture = own.reduce((n, p) => n + brings(p), 0);
        expect(furniture).toBeGreaterThanOrEqual(6);
        expect(furniture).toBeLessThanOrEqual(10);
        // The hall's wall, four blocks: the lightest rooms have it in their tile.
        expect(blocks(map) - blocks(two)).toBeLessThanOrEqual(4);
        expect(props(map).filter((p) => p.model === 'kit.door.oak_slim_open' && p.position[2] < 3)).toHaveLength(2);
        const cell = map.classicStructure.tiles.find((t) => t.tile === 'core.room' && Object.values(t.edges ?? {}).includes('window_arched'))!;
        expect(Object.keys(cell.glass ?? {})).toHaveLength(1);
        for (const b of solids(map, true)) {
          for (const s of [-1, 1]) {
            const [x0, x1] = [Math.min(s * b.min[0], s * b.max[0]), Math.max(s * b.min[0], s * b.max[0])];
            expect(x1 <= 1.3 + 1e-6 || x0 >= 2.7 - 1e-6, `${room}: ${JSON.stringify(b)} stands in a door's lane`).toBe(true);
            expect(Math.hypot(Math.max(0, 1.25 - x1, x0 - 2.75), Math.max(0, 2.08 - b.max[2])), `${room}: ${JSON.stringify(b)} from a door`).toBeGreaterThanOrEqual(1.45);
          }
        }
      });
    }

    it('bots reach every open spot of it by both doors, in every turn and mirrored', { timeout: 240_000 }, () => {
      const W = mirrorWidth(def);
      for (const room of ROOMS) {
        const boxes = solids(bay(piece, { ...LIGHT, south: room }));
        const spots: Vec3[] = [];
        for (let x = -3.2; x <= 3.25; x += 0.5) for (let z = -2.7; z <= 1.4; z += 0.5) if (boxes.every((b) => Math.hypot(Math.max(0, b.min[0] - x, x - b.max[0]), Math.max(0, b.min[2] - z, z - b.max[2])) > 0.65)) spots.push({ x, y: 0, z });
        expect(spots.length, room).toBeGreaterThan(20);
        for (const rotation of [0, 1, 2, 3] as Rotation[]) {
          for (const mirror of [false, true]) {
            const map = bay(piece, { ...LIGHT, south: room }, rotation, mirror);
            const physics = new PhysicsWorld(buildMapGeometry(map), mapTerrainMesh(map));
            const nav = NavWorld.build(buildMapGeometry(map), mapTerrainMesh(map), navLinks(map.entities, physics));
            const at = (p: Vec3): Vec3 => {
              const [x, z] = rotateXZ(mirror ? W * 8 - p.x : p.x, p.z, rotation);
              return { x, y: p.y, z };
            };
            const missed = [-2, 2].flatMap((door) => spots.filter((p) => {
              const to = at(p);
              const end = nav.findPath(at({ x: door, y: 0, z: 4 }), to)?.at(-1);
              return !end || Math.hypot(end.x - to.x, end.y - to.y, end.z - to.z) > 1.2;
            }));
            expect(missed, `${room} turned ${rotation}${mirror ? ' mirrored' : ''}`).toEqual([]);
            nav.destroy();
            physics.free();
          }
        }
      }
    });
  });
}
