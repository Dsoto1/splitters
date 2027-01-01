import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { PhysicsWorld, buildMapGeometry, initPhysics, type MapEntity, type MountSnapshot } from '@tiletrigger/shared';
import { MountState } from '../src/game/mountState.ts';
import { makeMap } from '../../shared/test/helpers.ts';

/**
 * A vehicle that stands still is in every message, and putting its body where it already is had the prediction's
 * whole physics world worked out again each time (St. Jasper's: 0.6 of the messages' 0.9 ms a picture).
 */
beforeAll(() => initPhysics());
afterEach(() => vi.restoreAllMocks());

const YAWS = [0, Math.PI / 2, 0.7, -2.3, 3.1];

function yard() {
  const tiles = [];
  for (let x = 0; x < 8; x++) for (let y = 0; y < 4; y++) tiles.push({ id: `y${x}_${y}`, tile: 'core.yard', x, y, z: 0, rotation: 0 as const });
  const base = makeMap(tiles, [[0, 0, 0]]);
  const mounts = YAWS.map((yaw, i) => ({ id: `m${i}`, kind: 'mount', position: [4.1 + i * 6.37, 0, 8.3], model: 'troop_buggy', yaw, faction: null, respawnSeconds: null }) as unknown as MapEntity);
  const map = { ...base, entities: mounts };
  const physics = new PhysicsWorld(buildMapGeometry(map));
  const state = new MountState(map, physics);
  physics.commit();
  const step = vi.spyOn((physics.world as unknown as { physicsPipeline: { step: () => void } }).physicsPipeline, 'step');
  const row = (i: number, x: number, y: number, z: number, yaw: number) => [i, x, y, z, yaw, 0, 0, 300, 1, -1, -1, -1, -1] as unknown as MountSnapshot;
  const parked = () => YAWS.map((yaw, i) => row(i, 4.1 + i * 6.37, 0, 8.3, yaw));
  const at = (i: number) => {
    const b = state.mounts.get(i)!.body;
    const t = b.translation();
    const r = b.rotation();
    return [t.x, t.y - state.mounts.get(i)!.def.half[1], t.z, 2 * Math.atan2(r.y, r.w)];
  };
  return { physics, state, step, row, parked, at };
}

const near = (got: number[], want: number[]) => want.forEach((v, k) => expect(got[k]).toBeCloseTo(v, 4));

describe('parked vehicles', () => {
  it('cost the prediction physics nothing, message after message', () => {
    const y = yard();
    for (let tick = 2; tick < 40; tick += 2) y.state.apply(y.parked(), tick);
    expect(y.step).not.toHaveBeenCalled();
    YAWS.forEach((yaw, i) => near(y.at(i), [4.1 + i * 6.37, 0, 8.3, yaw]));
  });

  it('are followed at once when they move, only turn, or are wrecked and go', () => {
    const y = yard();
    y.state.apply(y.parked(), 2);
    const rows = y.parked();
    rows[1] = y.row(1, 10.5, 0.02, 8.31, Math.PI / 2);
    y.state.apply(rows, 4);
    expect(y.step).toHaveBeenCalledTimes(1);
    near(y.at(1), [10.5, 0.02, 8.31, Math.PI / 2]);
    rows[2] = y.row(2, 4.1 + 2 * 6.37, 0, 8.3, 0.7001);
    y.state.apply(rows, 6);
    expect(y.step).toHaveBeenCalledTimes(2);
    near(y.at(2), [4.1 + 2 * 6.37, 0, 8.3, 0.7001]);
    // Gone (neither alive nor a wreck): no longer solid; back where it was: solid again.
    const gone = [...rows];
    gone[1] = [...rows[1]!.slice(0, 8), 0, -1, -1, -1, -1] as unknown as MountSnapshot;
    y.state.apply(gone, 8);
    expect(y.state.mounts.get(1)!.body.isEnabled()).toBe(false);
    y.state.apply(rows, 10);
    expect(y.state.mounts.get(1)!.body.isEnabled()).toBe(true);
    expect(y.step).toHaveBeenCalledTimes(4);
  });

  it('are put back where the match has them after your prediction moved the body', () => {
    const y = yard();
    y.state.apply(y.parked(), 2);
    y.physics.setBoxPose(y.state.mounts.get(3)!.body, { x: 1, y: 2, z: 3 }, 1);
    y.state.apply(y.parked(), 4);
    near(y.at(3), [4.1 + 3 * 6.37, 0, 8.3, -2.3]);
  });
});
