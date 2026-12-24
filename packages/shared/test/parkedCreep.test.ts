import { readFileSync } from 'node:fs';
import { beforeAll, describe, expect, it } from 'vitest';
import { BUTTON_JUMP, BUTTON_USE, DEFAULT_DEATHMATCH_RULES, initPhysics, loadMap, rulesForMode, type MapDocument, type MapEntity, type MatchRules, type PlayerInput, type RigidState, type Vec3 } from '../src/index.ts';
import { Match, initNavigation, type Combatant } from '../src/match.ts';
import { makeMap } from './helpers.ts';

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

/** One of the game's maps. */
function mapOf(id: string): [MapDocument, MatchRules] {
  const r = loadMap(JSON.parse(readFileSync(new URL(`../../../maps/${id}.json`, import.meta.url), 'utf8')));
  if (!r.ok) throw new Error(id);
  return [r.map, { ...rulesForMode(r.map, 'core.tdm'), scoreLimit: 0 }];
}
/** The test's own ground: a long slab leaning 4 degrees to the side of the buggy on it, which faces along it (+x). */
function hillside(): [MapDocument, MatchRules] {
  const tiles = [];
  for (let x = 0; x < 16; x++) for (let y = 0; y < 5; y++) tiles.push({ id: `y${x}_${y}`, tile: 'core.yard', x, y, z: 0, rotation: 0 as const });
  const map = makeMap(tiles, [[0, 0, 0]]);
  const slab: MapEntity = { id: 'slab', kind: 'block', position: [60, 1.5, 16], yaw: 0, size: [120, 0.6, 32], material: null, tint: null, behaviour: 'solid', trigger: 'step', delaySeconds: 0.8, respawnSeconds: 8, health: 120, pitch: 0.07 };
  const buggy: MapEntity = { id: 'mount_0', kind: 'mount', position: [30, 2.2, 16], model: 'troop_buggy', yaw: Math.PI / 2, faction: null, respawnSeconds: null };
  return [{ ...map, entities: [...map.entities, slab, buggy] }, { ...DEFAULT_DEATHMATCH_RULES, scoreLimit: 0 }];
}

/** A match alone there, its playing phase on, and the rigid vehicle nearest (x, z). */
function alone([map, rules]: [MapDocument, MatchRules], x = 0, z = 0) {
  const m = new Match(map, rules, 1);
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
  [51.88, 2.09, 15.8],
  [57.81, 2.08, 15.62],
  [71.37, 2.04, 15.11],
  [85.53, 2.33, 19.28],
  [72.35, 1.72, 10.63],
  [70.1, 1.51, 7.51],
];
/** How far it rolled on there after its driver jumped out at full speed (m). */
const COASTED = 14.81;
const gone = (a: Vec3, b: Vec3) => Math.hypot(a.x - b.x, a.z - b.z);

describe('an empty vehicle on a slope', () => {
  it.each(['coldwater_gulch', 'canyon', 'primeval_park', 'verdant_ziggurat'])('%s: every parked buggy is where it was 20 seconds later', (id) => {
    const { rides, go } = alone(mapOf(id));
    go(180);
    const at = rides.map((v) => ({ ...v.pos }));
    go(1200);
    expect(rides.length).toBeGreaterThan(0);
    rides.forEach((v, i) => expect(gone(v.pos, at[i]!), `${v.def.id} at ${at[i]!.x.toFixed(1)}, ${at[i]!.z.toFixed(1)}`).toBeLessThan(0.02));
  });

  it('a push moves it, a hard one by metres, and it stays where that left it', () => {
    for (const [push, least] of [[0.5, 0.05], [3, 0.4], [8, 2]] as const) {
      const { ride, go } = alone(mapOf('coldwater_gulch'), -22, 84);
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
    const { m, me, ride, go, board } = alone(hillside());
    board();
    go(150, { forward: 1 });
    expect(ride.speed).toBeGreaterThan(15);
    const at = { ...ride.pos };
    (m as unknown as { leaveMount(c: Combatant, force: boolean): void }).leaveMount(me, true);
    go(300);
    expect(Math.abs(gone(ride.pos, at) - COASTED), `${gone(ride.pos, at)}`).toBeLessThan(0.3);
  });

  it('with a driver it runs as it did, standing on the slope too', () => {
    const { ride, go, board } = alone(hillside());
    board();
    const legs: [number, Partial<PlayerInput>][] = [[120, { forward: 1 }], [20, { forward: 1, right: 0.5 }], [50, { forward: 1, right: -0.5, buttons: BUTTON_JUMP }], [600, {}], [150, { forward: -1 }], [600, {}]];
    const at = legs.map(([n, i]) => {
      go(n, i);
      return [ride.pos.x, ride.pos.y, ride.pos.z].map((v) => +v.toFixed(2));
    });
    // Taken before the mend: a driven vehicle's path must not change with it.
    expect(at).toEqual(DRIVEN);
  });
});
