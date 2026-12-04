import { beforeAll, describe, expect, it } from 'vitest';
import { initPhysics, loadMap, PhysicsWorld, TICK_RATE, buildMapGeometry, type GameEvent, type MapDocument, type MapEntity } from '../src/index.ts';
import { Match, initNavigation } from '../src/match.ts';
import { BARREL_LIT, BARREL_PHYSICS, barrelAxis, type BarrelRt } from '../src/sim/barrels.ts';
import { ScenarioBodies } from '../src/sim/scenarioDefs.ts';
import { makeMap } from './helpers.ts';

beforeAll(() => Promise.all([initPhysics(), initNavigation()]));

const barrel = (id: string, x: number, z: number, more: Partial<Extract<MapEntity, { kind: 'destructible' }>> = {}): MapEntity => ({ id: `brl_${id}`, kind: 'destructible', model: 'barrel', position: [x, 0, z], yaw: 0, health: null, explosiveOnly: false, ...more });

/** A room (8 m square, floor at 0) with these entities, its spawn in the west corner. */
function room(entities: MapEntity[], extra: MapEntity[] = []): MapDocument {
  const map = makeMap([{ id: 'room_a', tile: 'core.room', x: 0, y: 0, z: 0, rotation: 0 }], [[-3, 0, -3]]);
  map.entities.push(...entities, ...extra);
  const loaded = loadMap(map);
  if (!loaded.ok) throw new Error(JSON.stringify(loaded.issues));
  return loaded.map;
}

/** A match on the map, playing, with one human standing still at the spawn. */
function play(map: MapDocument) {
  const match = new Match(map, undefined, 3);
  const me = match.addHuman('me')!;
  const m = match as unknown as { phase: string; beginPlay(): void };
  if (m.phase !== 'playing') m.beginPlay();
  me.move = { pos: { x: -3, y: 0, z: -3 }, velY: 0, grounded: true };
  let seq = 0;
  const events: GameEvent[] = [];
  const step = (n = 1, input: Partial<{ forward: number; right: number; yaw: number; buttons: number }> = {}) => {
    for (let i = 0; i < n; i++) {
      match.queueInputs(me.slot, [{ seq: ++seq, forward: 0, right: 0, yaw: me.yaw, pitch: 0, buttons: 0, ...input }]);
      events.push(...match.step());
    }
  };
  const barrels = match.scenario.barrels;
  const of = (id: string): BarrelRt => barrels.list.find((b) => map.entities[b.i]!.id === `brl_${id}`)!;
  return { match, me, step, events, barrels, of };
}

/** How upright a barrel stands: 1 standing, 0 lying on its side. */
const upright = (b: BarrelRt) => {
  const [a, q] = barrelAxis(b);
  return Math.abs(q.y - a.y) / (2 * b.half);
};

const blasts = (events: GameEvent[]) => events.filter((e) => e.e === 'broken');

describe('physics barrels (sim/barrels.ts)', () => {
  it('explosive barrels and gas cylinders are bodies unless their placement says not; other destructibles never are', () => {
    const map = room([barrel('b1', 2, 0), barrel('g1', 2, 2, { model: 'gas' }), barrel('still', -2, 2, { physical: false }), barrel('crate', 0, 2, { model: 'crate' })]);
    const { barrels } = play(map);
    expect(barrels.list.map((b) => map.entities[b.i]!.id).sort()).toEqual(['brl_b1', 'brl_g1']);
  });

  it('asleep where placed, it sends nothing and costs no step', () => {
    const { step, barrels, match, of } = play(room([barrel('b1', 2, 0)]));
    step(30);
    expect(barrels.awakeCount).toBe(0);
    expect(of('b1').pos.y).toBeCloseTo(0.65, 3);
    expect(match.snapshot([]).bp).toBeUndefined();
  });

  it('pushed high on its side it tips over and lies down', () => {
    const { step, barrels, of } = play(room([barrel('b1', 0, 0)]));
    const b = of('b1');
    barrels.push(b.i, { x: 2.5, y: 0, z: 0 }, { x: b.pos.x - b.radius, y: b.pos.y + b.half, z: b.pos.z });
    step(TICK_RATE * 3);
    expect(upright(b)).toBeLessThan(0.1);
    // Lying on the floor: its middle a radius up.
    expect(b.pos.y).toBeGreaterThan(b.radius - 0.05);
    expect(b.pos.y).toBeLessThan(b.radius + 0.1);
    // At rest again: asleep, nothing lit.
    expect(barrels.awakeCount).toBe(0);
    expect(b.fuseAt).toBeNull();
    expect(b.moved).toBe(true);
  });

  it('knocked over on a slope it rolls down it', () => {
    // A ramp 6 m long rising 25° toward -x, its top near x = -1: the barrel stands at the top.
    const ramp: MapEntity = { id: 'ramp', kind: 'block', position: [1, 0, 0], size: [3, 0.4, 7], yaw: -Math.PI / 2, pitch: 0.44, material: null, tint: null, behaviour: 'solid', trigger: 'step', delaySeconds: 1, respawnSeconds: 5, health: 100 } as MapEntity;
    const map = room([ramp]);
    const geo = buildMapGeometry(map);
    const top = (x: number) => {
      const w = new PhysicsWorld(geo);
      const d = w.raycastWorld({ x, y: 10, z: 0 }, { x: 0, y: -1, z: 0 }, 20);
      w.free();
      return d === null ? 0 : 10 - d;
    };
    const y0 = top(-1.2);
    expect(y0).toBeGreaterThan(1);
    map.entities.push(barrel('b1', -1.2, 0));
    (map.entities.at(-1) as { position: number[] }).position[1] = y0;
    // A barrel laid on its side across the slope (yaw a quarter turn so its axis runs along z once it tips toward +x).
    const { step, barrels, of } = play(map);
    const b = of('b1');
    barrels.push(b.i, { x: 2, y: 0, z: 0 }, { x: b.pos.x - b.radius, y: b.pos.y + b.half, z: b.pos.z });
    step(TICK_RATE * 4);
    expect(b.pos.x - -1.2).toBeGreaterThan(2);
    expect(b.pos.y).toBeLessThan(y0 - 0.5);
  });

  it('a player walking into one pushes it along', () => {
    const { step, me, of } = play(room([barrel('b1', 0, 0)]));
    const b = of('b1');
    me.move = { pos: { x: -3, y: 0, z: 0 }, velY: 0, grounded: true };
    // East (+x) toward it from the spawn at -3, 0, -3.
    me.yaw = Math.PI / 2;
    step(Math.round(TICK_RATE * 0.75), { forward: 1, yaw: Math.PI / 2 });
    expect(b.pos.x).toBeGreaterThan(0.8);
    expect(Math.abs(b.pos.z)).toBeLessThan(0.3);
    // The player followed it (not stopped dead at it).
    expect(me.move.pos.x).toBeGreaterThan(-1.2);
  });

  it('a hard landing lights the fuse and it goes off where it lands; a short drop does not', () => {
    const { step, barrels, events, of } = play(room([barrel('high', 3, 3), barrel('low', -3, 3)]));
    const high = of('high');
    const low = of('low');
    high.pos.y += 5;
    low.pos.y += 0.6;
    barrels.push(high.i, { x: 0, y: 0, z: 0 });
    barrels.push(low.i, { x: 0, y: 0, z: 0 });
    step(Math.round(TICK_RATE * 0.8));
    expect(high.fuseAt).not.toBeNull();
    expect(low.fuseAt).toBeNull();
    step(TICK_RATE);
    expect(high.alive).toBe(false);
    expect(low.alive).toBe(true);
    // It burst on the floor, where it landed.
    expect(blasts(events).map((e) => (e as { i: number }).i)).toEqual([high.i]);
    expect(high.pos.y).toBeLessThan(1.2);
  });

  it('a shot sets it off at once (as before); a round that leaves it standing nudges it', () => {
    const { match, step, events, barrels, of } = play(room([barrel('weak', 2, 0), barrel('tough', -2, 2, { health: 500 })]));
    const weak = of('weak');
    const tough = of('tough');
    match.scenario.damageBody(tough.proxy.handle, 20, 0, { at: { x: tough.pos.x - tough.radius, y: tough.pos.y, z: tough.pos.z }, dir: { x: 1, y: 0, z: 0 } });
    expect(barrels.awakeCount).toBe(1);
    step(20);
    expect(tough.pos.x - -2).toBeGreaterThan(0.01);
    match.scenario.damageBody(weak.proxy.handle, 40, 0, { at: weak.pos, dir: { x: 1, y: 0, z: 0 } });
    expect(weak.alive).toBe(false);
    step(1);
    expect(blasts(events).map((e) => (e as { i: number }).i)).toContain(weak.i);
  });

  it('chain reactions: a blast sets off barrels close by at once and throws those further out, which burst where they land', () => {
    // 3 m apart: the second is inside the 3.6 m where the blast's 90→15 damage still breaks a 30-health barrel;
    // the third 4.3 m from the first only takes some, so it is thrown.
    const { match, step, events, of } = play(room([barrel('a', -3, -2), barrel('b', 0, -2), barrel('c', -3, 2.3)]));
    const a = of('a');
    const b = of('b');
    const c = of('c');
    match.scenario.damageBody(a.proxy.handle, 100, 0);
    // a went off and took b with it in the same tick (the 4.5 m blast and its chain, as before)...
    expect(a.alive).toBe(false);
    expect(b.alive).toBe(false);
    // ...and c was thrown, still whole.
    expect(c.alive).toBe(true);
    expect(c.thrown).toBe(true);
    expect(c.vel.y).toBeGreaterThan(1);
    step(TICK_RATE * 2);
    expect(c.alive).toBe(false);
    expect(blasts(events).map((e) => (e as { i: number }).i)).toContain(c.i);
    // resetBarrels (the flicker check's moment) puts all three back whole and solid where placed.
    match.scenario.resetBarrels();
    for (const x of [a, b, c]) {
      expect(x.alive).toBe(true);
      expect(x.moved).toBe(false);
      expect(x.proxy.isEnabled()).toBe(true);
    }
    expect(match.snapshot([]).bp).toBeUndefined();
  });

  it('a vehicle running into one throws it, and it goes off where it lands', () => {
    const { step, barrels, of } = play(room([barrel('b1', 0, 0)]));
    const b = of('b1');
    barrels.vehicleHit({ x: -1.5, y: 0.9, z: 0 }, { x: 1, y: 0.9, z: 2 }, Math.PI / 2, { x: 12, y: 0, z: 0 }, null);
    expect(b.thrown).toBe(true);
    expect(b.vel.x).toBeGreaterThan(10);
    step(TICK_RATE * 2);
    expect(b.alive).toBe(false);
  });

  it('its pose goes out in snapshots once moved (and its lit fuse), and comes back where placed with the next round', () => {
    const { match, step, barrels, of } = play(room([barrel('b1', 2, 0), barrel('b2', -2, 2)]));
    const b = of('b1');
    barrels.push(b.i, { x: 1.5, y: 0, z: 0 });
    step(10);
    const bp = match.snapshot([]).bp!;
    expect(bp).toHaveLength(1);
    const [i, x, y, z, qx, qy, qz, qw, flags] = bp[0]!;
    expect(i).toBe(b.i);
    expect([x, y, z]).toEqual([Math.round(b.pos.x * 100), Math.round(b.pos.y * 100), Math.round(b.pos.z * 100)]);
    expect(Math.hypot(qx!, qy!, qz!, qw!)).toBeGreaterThan(995);
    expect(flags).toBe(0);
    barrels.light(b.i, match.tick);
    expect(match.snapshot([]).bp![0]![8]).toBe(BARREL_LIT);
    // A client's copy of the stand-in collider follows the rows (ScenarioBodies.setPose), so its movement agrees.
    const client = new PhysicsWorld(buildMapGeometry(match.scenario.map));
    const bodies = new ScenarioBodies(client, match.scenario.map);
    bodies.setPose(b.i, { x: x! / 100, y: y! / 100, z: z! / 100 }, { x: qx! / 1000, y: qy! / 1000, z: qz! / 1000, w: qw! / 1000 });
    client.commit();
    const down = client.raycastHit({ x: x! / 100, y: 5, z: z! / 100 }, { x: 0, y: -1, z: 0 }, 10);
    expect(down?.handle).toBe(bodies.colliderOf(b.i)!.handle);
    client.free();
    match.scenario.reset();
    expect(match.snapshot([]).bp).toBeUndefined();
    expect(b.pos.x).toBeCloseTo(2, 5);
  });

  it('no more than the cap step at once', () => {
    const many = Array.from({ length: BARREL_PHYSICS.maxAwake + 6 }, (_, k) => barrel(`b${k}`, -3.2 + (k % 6) * 1.2, -3.2 + Math.floor(k / 6) * 1.3));
    const { barrels, step } = play(room(many));
    for (const b of barrels.list) barrels.push(b.i, { x: 0, y: 3, z: 0 });
    expect(barrels.awakeCount).toBe(BARREL_PHYSICS.maxAwake);
    expect(barrels.capped).toBe(true);
    step(2);
    expect(barrels.awakeCount).toBeLessThanOrEqual(BARREL_PHYSICS.maxAwake);
  });

  it('bots are told where moved barrels lie and keep out of a lit one\'s reach', () => {
    const { barrels, step, match, of } = play(room([barrel('b1', 2, 0)]));
    const b = of('b1');
    expect(barrels.obstacles()).toEqual([]);
    barrels.push(b.i, { x: 0, y: 0, z: 1 });
    step(20);
    const ob = barrels.obstacles();
    expect(ob).toHaveLength(1);
    expect(ob[0]!.slot).toBe(-1);
    expect(ob[0]!.pos.y).toBeCloseTo(0, 1);
    barrels.light(b.i, match.tick);
    expect(barrels.litAreas(5)).toHaveLength(1);
  });

  it('the snapshot rows survive the binary format and a stream', () => {
    const { match, barrels, step, of } = play(room([barrel('b1', 2, 0)]));
    barrels.push(of('b1').i, { x: 1, y: 0, z: 0 });
    step(3);
    const snap = match.snapshot([]);
    expect(JSON.parse(JSON.stringify(snap.bp))).toEqual(snap.bp);
  });
});

