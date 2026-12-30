// The shut side of a Dorm Bay as a solid wall (St. Jasper's step 157; owner, 30 December 2026): stone outside and plaster inside, no glass, sill or frame
// left, nobody and no round gets in; a bay that says nothing keeps its windows.
import { beforeAll, describe, expect, it } from 'vitest';
import { PhysicsWorld, buildMapGeometry, builtInSetPieces, expandSetPieces, initPhysics, yawXZ, type MapDocument } from '../src/index.ts';
import { makeMap } from './helpers.ts';

beforeAll(() => initPhysics());
const CLOSED = 'setpiece.dorm_bay_closed';
const bay = (rotation: 0 | 1 | 2 | 3, mirror: boolean, options: Record<string, string> = {}): MapDocument =>
  expandSetPieces({ ...makeMap([], [[60, 0, 60]]), setPieces: [{ id: 'bay', piece: CLOSED, x: 0, y: 0, z: 0, rotation, mirror, pack: 'collegiate', ...(Object.keys(options).length ? { overrides: { options } } : {}) }] }, builtInSetPieces()).map;

describe('the shut rooms of a dorm bay', () => {
  it('keep their windows of bulletproof glass where nothing is said', () => {
    expect(bay(0, false)).toEqual(bay(0, false, { shut: 'window' }));
    expect(JSON.stringify(bay(0, false))).toMatch(/reinforced/);
  });

  for (const roomDoors of ['slim', 'slim_room'])
    it(`${roomDoors}: solid in every turn and mirrored; the open side keeps its breakable windows`, () => {
      for (const rotation of [0, 1, 2, 3] as const) for (const mirror of [false, true]) {
        const map = bay(rotation, mirror, { shut: 'wall', roomDoors, furniture: 'set_pair', washstands: 'paired' });
        const where = `turn ${rotation}${mirror ? ', mirrored' : ''}`;
        const text = JSON.stringify(map);
        expect(text, where).not.toMatch(/reinforced/);
        expect(text, where).toMatch(/breakable/);
        const physics = new PhysicsWorld(buildMapGeometry(map), null);
        // From 6 m outside toward the shut side (the piece's north, z 12): stopped at the wall wherever one looks, the same depth but for the stonework.
        const [ox, oz] = yawXZ(0, 1, -rotation * (Math.PI / 2));
        for (let u = -3.8; u <= 3.8; u += 0.2) for (const y of [0.3, 0.9, 1.6, 2.4, 3.2]) {
          const [x, z] = yawXZ(u, 18, -rotation * (Math.PI / 2));
          const far = physics.raycastWorld({ x, y, z }, { x: -ox, y: 0, z: -oz }, 12);
          expect(far, `${where}: at ${u.toFixed(1)}, ${y} m`).not.toBeNull();
          expect(far!, `${where}: at ${u.toFixed(1)}, ${y} m`).toBeLessThan(6.01);
        }
        physics.free();
      }
    });

  it('stand empty behind it: no prop is spent on what nobody sees', () => {
    const props = (m: MapDocument) => m.entities.filter((e) => e.kind === 'prop').length;
    for (const furniture of ['set_pair', 'set_door', 'separate']) expect(props(bay(0, false, { furniture, roomDoors: 'slim_room', shut: 'wall' })), furniture).toBeLessThan(props(bay(0, false, { furniture, roomDoors: 'slim_room' })));
  });
});
