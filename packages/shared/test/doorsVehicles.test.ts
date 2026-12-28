// A door waits for a vehicle standing in its doorway (VEHICLE-DOOR; lane A's cases, proto/vehicle-door-guard): it shut
// through one at rest, and threw one that had just stopped into the wall, for good.
import { beforeAll, describe, expect, it } from 'vitest';
import { DEFAULT_RULES, TICK_RATE, initPhysics, loadMap, type MapEntity, type MatchRules } from '../src/index.ts';
import { Match, initNavigation } from '../src/match.ts';
import { EAST, act, twoRooms } from './kit20.ts';
type Any = any; // eslint-disable-line @typescript-eslint/no-explicit-any

beforeAll(() => Promise.all([initPhysics(), initNavigation()]));

interface Case {
  model?: string;
  off?: number;
  yaw?: number;
  /** Ticks it has stood there before (a second: settled and asleep). */
  stood?: number;
  auto?: boolean;
  style?: string;
}

function setup({ model = 'troop_buggy', off = 0, yaw = EAST, stood = TICK_RATE, auto = false, style = 'portcullis' }: Case) {
  const door = { id: 'door_1', kind: 'door', position: [4, 0, 0], yaw: EAST, style, startOpen: !auto, locked: false, auto } as Any as MapEntity;
  const car = { id: 'mount_0', kind: 'mount', position: [4 + off, 0, 0], model, yaw, faction: null, respawnSeconds: null } as Any as MapEntity;
  const r = loadMap(twoRooms([door, car], {}, [-2, 0, -2]));
  if (!r.ok) throw new Error(JSON.stringify(r.issues));
  const match = new Match(r.map, { ...DEFAULT_RULES['core.tdm'], teamSizes: [1, 1], scoreLimit: 0, timeLimitSeconds: 0, fillBots: false } as MatchRules, 3);
  const me = match.addHuman('me')!;
  match.step();
  const I = match as Any;
  const car0 = I.mounts[0];
  let seq = 0;
  const run = (seconds: number, forward = 0) => {
    for (let t = 0; t < seconds * TICK_RATE; t++) {
      match.queueInputs(me.slot, [{ seq: ++seq, forward, right: 0, yaw: me.yaw, pitch: 0, buttons: 0 }]);
      match.step();
    }
  };
  const tell = (what: 'door_close' | 'door_open') => (match.scenario as Any).execute(act(what, { target: 'door_1' }), null);
  const stand = (x: number, z = 0) => (me.move = { pos: { x, y: 0, z }, velY: 0, grounded: true });
  const open = () => match.scenario.doorOpen('door_1');
  run(stood / TICK_RATE);
  return { me, I, car: car0, run, tell, stand, open };
}

describe('a door and a vehicle in its doorway', () => {
  it.each<[string, Case]>([
    ['a troop buggy at rest', {}],
    ['one that has only just stopped', { stood: 0 }],
    ['one a little past the middle', { off: 1.2, stood: 0 }],
    ['one standing askew', { yaw: EAST + 0.44, stood: 0 }],
    ['a gun jeep', { model: 'gun_jeep' }],
    ['a hover bike', { model: 'hover_bike' }],
    ['in a door that swings', { style: 'gym' }],
  ])('%s: the door waits, and the vehicle is not moved; driven out, the door shuts', (_name, c) => {
    const s = setup(c);
    const from = { ...s.car.pos };
    s.tell('door_close');
    s.run(4);
    expect(s.open()).toBe(1);
    expect(Math.hypot(s.car.pos.x - from.x, s.car.pos.z - from.z)).toBeLessThan(0.05);
    expect(s.car.pos.y).toBeLessThan(0.3);
    s.stand(s.car.pos.x, s.car.pos.z);
    expect(s.I.enterMount(s.me)).toBe(true);
    s.run(4, -1);
    expect(Math.hypot(s.car.pos.x - from.x, s.car.pos.z - from.z)).toBeGreaterThan(2);
    expect(s.open()).toBe(0);
  });

  it('an automatic door waits for it too, with nobody near', () => {
    const s = setup({ auto: true, off: 6 });
    s.stand(2.5, -1.5);
    s.run(1);
    expect(s.open()).toBe(1);
    s.car.pos = { x: 4, y: 0, z: 0 };
    s.car.rigid?.body?.setTranslation?.({ x: 4, y: 0, z: 0 }, true);
    s.stand(-3, -2);
    s.run(4);
    expect(s.open()).toBe(1);
  });

  it('one parked beside the doorway, or wrecked in it, holds nothing', () => {
    const beside = setup({ off: 3.5 });
    beside.tell('door_close');
    beside.run(1);
    expect(beside.open()).toBe(0);
    const wreck = setup({});
    wreck.I.destroyMount(wreck.car);
    wreck.tell('door_close');
    wreck.run(1);
    expect(wreck.open()).toBe(0);
  });

  it('asks for the vehicles only while a door is shutting', () => {
    const s = setup({ off: 3.5 });
    const host = s.I.scenario.host;
    const real = host.vehicles;
    let asked = 0;
    host.vehicles = () => (asked++, real());
    s.run(2);
    expect(asked).toBe(0);
    s.tell('door_close');
    s.run(2);
    expect(asked).toBeGreaterThan(0);
    expect(asked).toBeLessThanOrEqual(40);
    asked = 0;
    s.tell('door_open');
    s.run(2);
    expect(asked).toBe(0);
  });
});
