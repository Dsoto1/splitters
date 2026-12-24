import { readFileSync } from 'node:fs';
import { beforeAll, describe, expect, it } from 'vitest';
import { BUTTON_JUMP, BUTTON_USE, initPhysics, loadMap, rulesForMode, type PlayerInput, type RigidState, type Vec3 } from '../src/index.ts';
import { Match, initNavigation, type Combatant } from '../src/match.ts';

/**
 * PARKED-CREEP: a parked, empty buggy slid sideways down the slope it stood on, 0.14 m/s at 4 degrees, for as long as
 * the match ran (its tyres only eased the slip). On the maps' own slopes: the flat strip of drivePhysics.test.ts has none.
 */

beforeAll(() => Promise.all([initPhysics(), initNavigation()]));

interface Ride {
  def: { id: string; health: number };
  home: { pos: Vec3; yaw: number };
  pos: Vec3;
  yaw: number;
  speed: number;
  health: number;
  push: { x: number; z: number };
  rigid?: RigidState;
}

/** A match alone on a map, its playing phase on, and the rigid vehicle nearest (x, z). */
function alone(id: string, x = 0, z = 0) {
  const r = loadMap(JSON.parse(readFileSync(new URL(`../../../maps/${id}.json`, import.meta.url), 'utf8')));
  if (!r.ok) throw new Error(id);
  const m = new Match(r.map, { ...rulesForMode(r.map, 'core.tdm'), scoreLimit: 0 }, 1);
  const me = m.addHuman('me')! as Combatant;
  const rides = (m as unknown as { mounts: Ride[] }).mounts.filter((v) => v.rigid);
  const far = (v: Ride) => Math.hypot(v.pos.x - x, v.pos.z - z);
  const ride = [...rides].sort((a, b) => far(a) - far(b))[0]!;
  let seq = 0;
  const go = (n: number, i: Partial<PlayerInput> = {}) => {
    for (let k = 0; k < n; k++) {
      m.queueInputs(me.slot, [{ seq: ++seq, forward: 0, right: 0, yaw: me.yaw, pitch: 0, buttons: 0, ...i }]);
      m.step();
      ride.health = ride.def.health;
    }
  };
  for (let t = 0; t < 900 && m.phase !== 'playing'; t++) m.step();
  const board = () => {
    me.move = { pos: { x: ride.pos.x, y: ride.pos.y + 0.3, z: ride.pos.z - 2.5 }, velY: 0, grounded: false };
    go(10);
    go(1, { buttons: BUTTON_USE });
    go(30);
    expect(me.mount).toBeTruthy();
    // From its own place, fresh, so nothing it did while empty counts.
    ride.pos = { ...ride.home.pos };
    ride.yaw = ride.home.yaw;
    go(60);
  };
  return { m, me, rides, ride, go, board };
}
/** The driven buggy's places at the end of each leg, on main before the mend. */
const DRIVEN = [
  [-27.27, 0.29, 11.08],
  [-32.99, 0.14, 1.81],
  [-35.42, 0.34, -5.03],
  [-32.79, 0.31, -6.66],
  [-34.28, 0.11, 2.85],
  [-34.1, 0.2, 2.79],
];
/** How far it rolled on there after its driver jumped out at full speed (m). */
const COASTED = 20.73;
const gone = (a: Vec3, b: Vec3) => Math.hypot(a.x - b.x, a.z - b.z);

describe('an empty vehicle on a slope', () => {
  it.each(['coldwater_gulch', 'canyon', 'primeval_park', 'verdant_ziggurat'])('%s: every parked buggy is where it was 20 seconds later', (id) => {
    const { rides, go } = alone(id);
    go(180);
    const at = rides.map((v) => ({ ...v.pos }));
    go(1200);
    expect(rides.length).toBeGreaterThan(0);
    rides.forEach((v, i) => expect(gone(v.pos, at[i]!), `${v.def.id} at ${at[i]!.x.toFixed(1)}, ${at[i]!.z.toFixed(1)}`).toBeLessThan(0.02));
  });

  it('a push moves it, a hard one by metres, and it stays where that left it', () => {
    for (const [push, least] of [[0.5, 0.05], [3, 0.4], [8, 2]] as const) {
      const { ride, go } = alone('coldwater_gulch', -22, 84);
      go(180);
      const at = { ...ride.pos };
      ride.push = { x: push, z: 0 };
      go(180);
      const after = { ...ride.pos };
      expect(gone(after, at), `${push} m/s`).toBeGreaterThan(least);
      go(600);
      expect(gone(ride.pos, after), `${push} m/s, later`).toBeLessThan(0.02);
    }
  });

  it('the driver jumps out at speed: it rolls on as far as before', () => {
    const { m, me, ride, go, board } = alone('coldwater_gulch', -22, 84);
    board();
    go(180, { forward: 1 });
    expect(ride.speed).toBeGreaterThan(15);
    const at = { ...ride.pos };
    (m as unknown as { leaveMount(c: Combatant, force: boolean): void }).leaveMount(me, true);
    go(300);
    expect(Math.abs(gone(ride.pos, at) - COASTED), `${gone(ride.pos, at)}`).toBeLessThan(0.3);
  });

  it('with a driver it runs as it did, standing on the slope too', () => {
    const { ride, go, board } = alone('coldwater_gulch', -22, 84);
    board();
    const legs: [number, Partial<PlayerInput>][] = [[300, { forward: 1 }], [120, { forward: 1, right: 1 }], [60, { forward: 1, right: -1, buttons: BUTTON_JUMP }], [600, {}], [240, { forward: -1 }], [600, {}]];
    const at = legs.map(([n, i]) => {
      go(n, i);
      return [ride.pos.x, ride.pos.y, ride.pos.z].map((v) => +v.toFixed(2));
    });
    // Taken before the mend: a driven vehicle's path must not change with it.
    expect(at).toEqual(DRIVEN);
  });
});
