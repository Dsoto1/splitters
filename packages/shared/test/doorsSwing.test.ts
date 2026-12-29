// A door whose leaf swings (MODULAR-DOORS; the table is doorMotion's, here with doors of the test's own): what stops
// shots and what stops bodies while it goes, the side it goes to, and that whoever joins later has the same door.
import { beforeAll, describe, expect, it } from 'vitest';
import { DOOR, DOOR_MAKES, MADE_DOORS, PLAYER, PhysicsWorld, Scenario, TICK_RATE, buildMapGeometry, doorMotion, initPhysics, leafBox, type DoorMotionOf, type LeafMotion, type MapDocument, type MapEntity, type ScenarioActor, type ScenarioSnapshot } from '../src/index.ts';
import { EAST, loaded, twoRooms } from './kit20.ts';

beforeAll(() => initPhysics());

const D = { x: 4, y: 0, z: 0 };
/** One leaf across the whole doorway, its hinge on the right (the door's +x), as a dorm's. */
const leaf = (over: Partial<LeafMotion> = {}): LeafMotion => ({ kind: 'swing', at: 1.5, way: -1, width: 3, height: 3, thick: 0.1, travel: Math.PI / 2, seconds: 0.5, into: 'away', ...over });
const door = (extra: object = {}): MapEntity => ({ id: 'door_1', kind: 'door', position: [D.x, D.y, D.z], yaw: EAST, startOpen: false, locked: false, auto: false, ...extra }) as MapEntity;

function setup(motionOf: DoorMotionOf | undefined, extra: object = {}, at = 2) {
  const map = loaded(twoRooms([door(extra)]));
  const me: ScenarioActor = { slot: 0, alive: true, pos: { x: at, y: 0, z: 0 }, team: 'tide' };
  const actors = [me];
  const physics = new PhysicsWorld(buildMapGeometry(map));
  const tick = { n: 0 };
  const host = { get tick() { return tick.n; }, players: () => actors, actors: () => actors, teamOf: () => 'tide', hurt() {}, blast() {}, endRound() {}, encounter() {}, encounterAlive: () => 0, setPickupEnabled() {}, emit() {} };
  const scenario = new Scenario(map, physics, host, motionOf);
  physics.commit();
  const run = (seconds: number) => {
    for (let i = 0; i < Math.round(seconds * TICK_RATE); i++, tick.n++) scenario.step();
    return scenario.doorOpen('door_1')!;
  };
  const press = () => scenario.use(0, { x: me.pos.x, y: PLAYER.eyeHeight, z: me.pos.z }, me.pos.x < D.x ? EAST : -EAST, 0);
  /** Whether a round from a to b (x, z) at chest height gets there. */
  const shot = (a: [number, number], b: [number, number]) => {
    const d = { x: b[0] - a[0], y: 0, z: b[1] - a[1] };
    const l = Math.hypot(d.x, d.z);
    return physics.raycastHit({ x: a[0], y: 1.3, z: a[1] }, { x: d.x / l, y: 0, z: d.z / l }, l) === null;
  };
  /** How far east somebody gets who walks from x = 2.5 to 5.5 through the doorway, at z. */
  const walk = (z = 0) => {
    const c = physics.createPlayerCollider();
    let pos = { x: 2.5, y: 0, z };
    for (let i = 0; i < 90; i++) pos = physics.moveCharacter(c, pos, { x: 0.06, y: -0.02, z: 0 }).feet;
    return pos.x;
  };
  return { map, me, actors, physics, scenario, run, press, shot, walk };
}

/** The door's own row of what is sent, without its index. */
const row = (sc: ScenarioSnapshot | undefined, map: MapDocument) => sc?.es?.find((r) => map.entities[r[0]]?.kind === 'door')?.slice(1);

describe('a leaf that swings', () => {
  it('shut: stops shots and bodies', () => {
    const { shot, walk } = setup(() => [leaf()]);
    expect(shot([2.5, 0], [5.5, 0])).toBe(false);
    expect(shot([2.5, 1.2], [5.5, 1.2])).toBe(false);
    expect(walk()).toBeLessThan(D.x);
  });

  it('shut, it is a wall like any other: no camera looks through it, and nothing that asks for the level goes by', () => {
    const s = setup(() => [leaf()]);
    const wall = () => s.physics.raycastWorld({ x: 2.5, y: 1.3, z: 0 }, { x: 1, y: 0, z: 0 }, 3);
    expect(wall()).toBeCloseTo(1.45, 2);
    s.press();
    s.run(1);
    expect(wall()).toBeNull();
    s.press();
    s.run(1);
    expect(wall()).toBeCloseTo(1.45, 2);
  });

  it('open: the doorway is free for both, and the leaf stops shots where it stands, not bodies', () => {
    const { press, run, shot, walk } = setup(() => [leaf()]);
    press();
    expect(run(0.6)).toBe(1);
    expect(shot([2.5, 0], [5.5, 0])).toBe(true);
    expect(walk()).toBeGreaterThan(5);
    // Pressed from the west, it stands out east from its hinge, along x: across its face no round goes.
    const hinge = leafBox(leaf(), D, EAST, 1, 1).center;
    expect(hinge.x).toBeCloseTo(D.x + 1.5, 3);
    expect(shot([5.5, hinge.z - 0.6], [5.5, hinge.z + 0.4])).toBe(false);
    expect(shot([2.5, hinge.z - 0.6], [2.5, hinge.z + 0.4])).toBe(true);
  });

  it('on its way: shots meet the leaf where it is; bodies wait until it is half open', () => {
    const { press, run, shot, walk } = setup(() => [leaf()]);
    press();
    expect(run(0.2)).toBeCloseTo(0.4, 1);
    expect(walk()).toBeLessThan(D.x);
    expect(run(0.1)).toBeCloseTo(0.6, 1);
    expect(walk()).toBeGreaterThan(5);
    expect(shot([2.5, 1.2], [5.5, 1.2])).not.toBe(shot([2.5, -1.2], [5.5, -1.2]));
  });

  it('takes its own time from the table', () => {
    const slow = setup(() => [leaf({ seconds: 2 })]);
    slow.press();
    expect(slow.run(1)).toBeCloseTo(0.5, 1);
    expect(slow.run(1.05)).toBe(1);
  });

  it('does not shut on somebody in the doorway', () => {
    const { me, press, run } = setup(() => [leaf()]);
    press();
    run(1);
    press();
    me.pos = { x: 4, y: 0, z: 0 };
    expect(run(3)).toBeGreaterThan(0.9);
    me.pos = { x: 0, y: 0, z: 0 };
    expect(run(1)).toBe(0);
  });
});

describe('a leaf that opens away from people', () => {
  const eastwards = (s: ReturnType<typeof setup>) => {
    const z = leafBox(leaf(), D, EAST, 1, 1).center.z;
    return !s.shot([5.5, z - 0.6], [5.5, z + 0.4]);
  };

  it.each([[2, true], [6, false]])('opened from x = %s', (x, east) => {
    const s = setup(() => [leaf()], {}, x);
    s.press();
    s.run(1);
    expect(eastwards(s)).toBe(east);
  });

  it('by itself: away from whoever came near', () => {
    for (const [x, east] of [[2, true], [6, false]] as const) {
      const s = setup(() => [leaf()], { auto: true }, x);
      expect(s.run(1)).toBe(1);
      expect(eastwards(s)).toBe(east);
    }
  });

  it('opened again while it shuts, it keeps its side; once shut, it goes away from the next', () => {
    const s = setup(() => [leaf()]);
    s.press();
    s.run(1);
    s.press();
    s.run(0.2);
    s.me.pos = { x: 6, y: 0, z: 0 };
    s.press();
    s.run(1);
    expect(eastwards(s)).toBe(true);
    s.press();
    expect(s.run(1)).toBe(0);
    s.press();
    s.run(1);
    expect(eastwards(s)).toBe(false);
  });

  it('a fixed side is kept, whoever opens it', () => {
    for (const x of [2, 6]) {
      const s = setup(() => [leaf({ into: 1 })], {}, x);
      s.press();
      s.run(1);
      expect(eastwards(s)).toBe(true);
      expect(row(s.scenario.fullState(), s.map)).toHaveLength(2);
    }
  });
});

describe('the side in the door\'s state', () => {
  it('a fourth number, only on the far side: what an older page reads stays as it was', () => {
    const west = setup(() => [leaf()]);
    west.press();
    west.run(1);
    expect(row(west.scenario.fullState(), west.map)).toEqual([100, 0]);
    const east = setup(() => [leaf()], {}, 6);
    east.scenario.delta();
    east.press();
    east.run(1);
    expect(row(east.scenario.delta(), east.map)).toEqual([100, 0, -1]);
    // Whoever joins now is told as well.
    expect(row(JSON.parse(JSON.stringify(east.scenario.fullState())) as ScenarioSnapshot, east.map)).toEqual([100, 0, -1]);
  });

  it('the doors of today: the same rows, leaves and pace', () => {
    const s = setup(undefined, {}, 6);
    s.press();
    expect(s.run(DOOR.travelSeconds / 2)).toBeCloseTo(0.5, 1);
    expect(s.shot([2.5, 0], [5.5, 0])).toBe(true);
    expect(s.shot([2.5, 1.2], [5.5, 1.2])).toBe(false);
    expect(s.walk(1.2)).toBeLessThan(D.x);
    s.run(1);
    expect(row(s.scenario.fullState(), s.map)).toEqual([100, 0]);
    expect(s.shot([2.5, 1.2], [5.5, 1.2])).toBe(true);
    expect(s.walk()).toBeGreaterThan(5);
  });
});

describe('the doors made of parts (map/doorMakes.ts), as the table has them', () => {
  it.each(MADE_DOORS)('%s: shut it stops both, in its own time it is open, and it goes to its side', (style) => {
    for (const x of [2, 6]) {
      const s = setup(undefined, { style }, x);
      expect(s.shot([2.5, 0.4], [5.5, 0.4])).toBe(false);
      expect(s.walk()).toBeLessThan(D.x);
      s.press();
      expect(s.run(DOOR_MAKES[style].seconds - 0.1)).toBeLessThan(1);
      expect(s.run(0.15)).toBe(1);
      expect(s.shot([2.5, 0.4], [5.5, 0.4])).toBe(true);
      expect(s.walk()).toBeGreaterThan(5);
      const far = row(s.scenario.fullState(), s.map)?.[2] === -1;
      expect(far).toBe(DOOR_MAKES[style].parts.into === 'away' && x === 6);
    }
  });
});

describe('the older doors that move as they are drawn', () => {
  it('an Oak door: shut it stops both, open the doorway is free and its leaf stops shots beside it, not bodies', () => {
    for (const x of [2, 6]) {
      const s = setup(undefined, { style: 'oak' }, x);
      expect(s.shot([2.5, 0.4], [5.5, 0.4])).toBe(false);
      expect(s.walk()).toBeLessThan(D.x);
      s.press();
      expect(s.run(DOOR.travelSeconds + 0.1)).toBe(1);
      for (const z of [-1, 0, 1]) expect(s.shot([2.5, z], [5.5, z]), `z ${z}`).toBe(true);
      expect(s.walk()).toBeGreaterThan(5);
      // Across the leaf, a metre and a half to the side it stands on; nothing on the other.
      const leafAt = leafBox(doorMotion({ style: 'oak' })[0]!, D, EAST, 1).center;
      const to = Math.sign(leafAt.x - D.x);
      expect(s.shot([D.x + to * 1.5, 0], [D.x + to * 1.5, leafAt.z * 1.3])).toBe(false);
      expect(s.shot([D.x - to * 1.5, 0], [D.x - to * 1.5, leafAt.z * 1.3])).toBe(true);
      expect(row(s.scenario.fullState(), s.map)).toEqual([100, 0]);
    }
  });

  it.each(['vault', 'arched', 'painted', 'saloon'] as const)('a %s door: shut it stops both, open its leaves stop shots where they stand and the doorway is free', (style) => {
    const s = setup(undefined, { style });
    expect(s.shot([2.5, 0.4], [5.5, 0.4])).toBe(false);
    expect(s.walk()).toBeLessThan(D.x);
    s.press();
    expect(s.run(DOOR.travelSeconds + 0.1)).toBe(1);
    for (const z of [-1, 0, 1]) expect(s.shot([2.5, z], [5.5, z]), `z ${z}`).toBe(true);
    expect(s.walk()).toBeGreaterThan(5);
    for (const m of doorMotion({ style })) {
      const { x, z } = leafBox(m, D, EAST, 1).center;
      expect(s.shot([x, 0], [x, z + Math.sign(z) * 0.3])).toBe(false);
      expect(s.shot([2 * D.x - x, 0], [2 * D.x - x, z + Math.sign(z) * 0.3])).toBe(true);
    }
  });

  it('a Saloon door, shut: shots pass over it and at the ankles under it, bodies do not', () => {
    const s = setup(undefined, { style: 'saloon' });
    const at = (y: number) => s.physics.raycastHit({ x: 2.5, y, z: 0.6 }, { x: 1, y: 0, z: 0 }, 3) === null;
    expect([0.4, 0.8, 1.4, 2, 2.4].map(at)).toEqual([true, false, false, false, true]);
    expect(s.walk(0.6)).toBeLessThan(D.x);
  });

  it('a Portcullis: shots and bodies pass under it as it rises, over their feet first', () => {
    const s = setup(undefined, { style: 'portcullis' });
    const low = () => s.physics.raycastHit({ x: 2.5, y: 0.3, z: 0.4 }, { x: 1, y: 0, z: 0 }, 3) === null;
    expect([low(), s.shot([2.5, 0.4], [5.5, 0.4])]).toEqual([false, false]);
    expect(s.walk()).toBeLessThan(D.x);
    s.press();
    s.run(DOOR.travelSeconds * 0.3);
    expect([low(), s.shot([2.5, 0.4], [5.5, 0.4])]).toEqual([true, false]);
    expect(s.walk()).toBeLessThan(D.x);
    expect(s.run(DOOR.travelSeconds)).toBe(1);
    expect(s.shot([2.5, 0.4], [5.5, 0.4])).toBe(true);
    expect(s.walk()).toBeGreaterThan(5);
  });
});
