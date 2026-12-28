// A door that swings, on a player's own page (game/scenarioState.ts): it stands as the match says, also for whoever
// joins once it is open, so shots and steps are predicted against the same leaf.
import { beforeAll, expect, it } from 'vitest';
import { PhysicsWorld, buildMapGeometry, initPhysics, leafBox, type LeafMotion, type MapEntity } from '@tiletrigger/shared';
import { loaded, twoRooms } from '../../shared/test/kit20.ts';
import { ScenarioState } from '../src/game/scenarioState.ts';

beforeAll(() => initPhysics());

const leaf: LeafMotion = { kind: 'swing', at: 1.5, way: -1, width: 3, height: 3, thick: 0.1, travel: Math.PI / 2, seconds: 0.5, into: 'away' };

it('joined once it is open, with the leaf on either side; and back', () => {
  const map = loaded(twoRooms([{ id: 'door_1', kind: 'door', position: [4, 0, 0], yaw: Math.PI / 2, startOpen: false, locked: false, auto: false } as MapEntity]));
  const i = map.entities.findIndex((e) => e.kind === 'door');
  const physics = new PhysicsWorld(buildMapGeometry(map));
  const sc = new ScenarioState(map, physics, () => [leaf]);
  physics.commit();
  const z = leafBox(leaf, { x: 4, y: 0, z: 0 }, Math.PI / 2, 1, 1).center.z;
  const free = (x: number) => physics.raycastHit({ x, y: 1.3, z: z - 0.6 }, { x: 0, y: 0, z: 1 }, 1) === null;
  sc.apply({ es: [[i, 100, 0, -1]] });
  expect([free(2.5), free(5.5)]).toEqual([false, true]);
  expect(sc.doorSide(i)).toBe(-1);
  sc.apply({ es: [[i, 100, 0]] });
  expect([free(2.5), free(5.5)]).toEqual([true, false]);
  sc.apply({ es: [[i, 0, 0]] });
  expect([free(2.5), free(5.5)]).toEqual([true, true]);
  expect(physics.raycastHit({ x: 2.5, y: 1.3, z: 0 }, { x: 1, y: 0, z: 0 }, 3)).not.toBeNull();
});
