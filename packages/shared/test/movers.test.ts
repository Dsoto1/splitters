import { beforeAll, describe, expect, it } from 'vitest';
import { BUTTON_JUMP, BUTTON_USE, Movers, PhysicsWorld, ScenarioBodies, TICK_DT, buildMapGeometry, emptyInput, stepMovement, TICK_RATE, blockBoxes, carriedTransform, initPhysics, legTicks, liftLinks, loadMap, moverDefs, moverPose, validateMap, type MapDocument, type MapEntity, type Vec3 } from '../src/index.ts';
import { initNavigation } from '../src/match.ts';
import { act, block, button, codes, cond, loaded, rule, start, twoRooms, type Driver } from './kit20.ts';
import { makeMap } from './helpers.ts';

beforeAll(() => Promise.all([initPhysics(), initNavigation()]));

const mover = (id: string, blocks: string[], points: [number, number, number][], extra: Partial<Extract<MapEntity, { kind: 'mover' }>> = {}): MapEntity => ({
  id,
  kind: 'mover',
  position: [-1, 0, 1],
  yaw: 0,
  blocks,
  points,
  mode: 'pingpong',
  speed: 1,
  turnSpeed: 45,
  wait: 0.5,
  startActive: true,
  ...extra,
});

const liftMap = (extra: Partial<Extract<MapEntity, { kind: 'mover' }>> = {}, more: MapEntity[] = [], logic = {}) =>
  twoRooms([block('lift_1', [-1, 0, 1], { size: [2.4, 0.3, 2.4] }), mover('mover_1', ['lift_1'], [[0, 0, 0], [0, 1.5, 0]], extra), ...more], logic);

describe('movers', () => {
  it('poses are a pure function of the leg and the tick (eased), and hinges raise drawbridges', () => {
    const doc = loaded(liftMap());
    const [def] = moverDefs(doc);
    expect(legTicks(def!, 0, 1)).toBe(Math.round(1.5 * TICK_RATE));
    const leg = { from: 0, to: 1, start: 100 };
    expect(moverPose(def!, leg, 100).offset.y).toBe(0);
    expect(moverPose(def!, leg, 100 + 45).offset.y).toBeCloseTo(0.75, 5);
    expect(moverPose(def!, leg, 100 + 90).offset.y).toBeCloseTo(1.5, 5);
    // Eased: slow at the start.
    expect(moverPose(def!, leg, 101).offset.y).toBeLessThan(1.5 / 90);

    // Drawbridge: an 8 m deck reaching north from its hinge, raised 90°: its centre goes 4 m up over the hinge.
    const bridge = loaded(twoRooms([block('deck_1', [0, 0, 4], { size: [3, 0.3, 8] }), mover('bridge_1', ['deck_1'], [[0, 0, 0], [0, 0, 0]], { position: [0, 0, 0], angles: [Math.PI / 2, 0], mode: 'trigger' })], { rules: [rule({ when: { event: 'match_start', target: null }, do: [act('mover_go', { target: 'bridge_1' })] })] }));
    const [bd] = moverDefs(bridge);
    const up = carriedTransform(bd!, bd!.blocks[0]!, moverPose(bd!, { from: 0, to: 0, start: 0 }, 0));
    expect(up.center.y).toBeCloseTo(4, 1);
    expect(up.center.z).toBeCloseTo(-0.15, 1);
    // Navigation sees the deck where it starts: standing up.
    const box = blockBoxes(bridge, true)[0]!;
    expect((box.min[1] + box.max[1]) / 2).toBeCloseTo(4, 1);
    expect(box.pitch).toBeCloseTo(Math.PI / 2, 5);
  });

  it('a lift carries the player standing on it up and back down', () => {
    const d = start(liftMap());
    d.place(-1, 0.3, 1);
    let top = 0;
    for (let t = 0; t < TICK_RATE * 3; t++) {
      d.input();
      top = Math.max(top, d.me.move.pos.y);
    }
    expect(top).toBeGreaterThan(1.75);
    // Riding, not falling through or floating off: the feet stay on the platform.
    expect(Math.abs(d.me.move.pos.x + 1)).toBeLessThan(0.05);
    // Wait 0.5 s, up 1.5 s, wait 0.5 s, down 1.5 s: back at the bottom by 4 s.
    d.run(Math.round(TICK_RATE * 1.2));
    expect(d.me.move.pos.y).toBeLessThan(0.4);
    expect(d.me.move.pos.y).toBeGreaterThan(0.25);
  });

  it('trigger movers go when logic sends them, fire "arrives" and answer "parked at"', () => {
    const map = liftMap({ mode: 'trigger' }, [button('button_1', [2, 0, -3])], {
      variables: [{ id: 'var_up', name: 'up', initial: 0 }],
      rules: [
        rule({ when: { event: 'button_pressed', target: 'button_1' }, do: [act('mover_go', { target: 'mover_1' })] }),
        rule({ when: { event: 'mover_arrived', target: 'mover_1' }, if: [cond('mover_at', { target: 'mover_1', op: '==', value: 2 })], do: [act('set_var', { target: 'var_up', value: 1 })] }),
      ],
    });
    expect(codes(validateMap(loaded(map)))).toEqual([]);
    const d = start(map);
    d.run(TICK_RATE * 3);
    expect(d.match.scenario.moverAt('mover_1')).toBe(1);
    d.place(2, 0, -1.6, Math.PI);
    d.input({ yaw: Math.PI, pitch: -0.2, buttons: BUTTON_USE });
    d.run(10);
    expect(d.match.scenario.moverAt('mover_1')).toBe(0);
    d.run(TICK_RATE * 2);
    expect(d.match.scenario.moverAt('mover_1')).toBe(2);
    expect(d.match.scenario.variable('var_up')).toBe(1);
  });

  it('clients rebuild the same poses from the replicated leg', () => {
    const d = start(liftMap());
    d.run(TICK_RATE);
    const sent = d.match.scenario.fullState().es!.find(([i]) => d.match.map.entities[i]?.kind === 'mover')!;
    const client = new Movers(d.match.map);
    client.decode(sent[0], sent[1], sent[2]);
    const tick = d.match.tick + 7;
    expect(client.pose(0, tick)).toEqual(d.match.scenario.movers.pose(0, tick));
  });

  it('an entity on a mover (the mover itself, a carried block) is where the platform is now: objective markers follow it', () => {
    const d = start(liftMap());
    const movers = d.match.scenario.movers;
    const index = (id: string) => d.match.map.entities.findIndex((e) => e.id === id);
    // Placed: where they were put.
    expect(movers.positionOf(index('mover_1'), d.match.tick)).toEqual({ x: -1, y: 0, z: 1 });
    // Wait 0.5 s, then up 1.5 m over 1.5 s: at 1.5 s it is halfway up.
    d.run(Math.round(TICK_RATE * 1.5));
    const tick = d.match.tick;
    const up = movers.pose(0, tick).offset.y;
    expect(up).toBeGreaterThan(0.5);
    const at = movers.positionOf(index('mover_1'), tick)!;
    expect(at.x).toBeCloseTo(-1, 5);
    expect(at.y).toBeCloseTo(up, 5);
    expect(at.z).toBeCloseTo(1, 5);
    expect(movers.positionOf(index('lift_1'), tick)!.y).toBeCloseTo(up, 5);
    // Anything not carried: null (it stays where it was placed).
    expect(movers.positionOf(0, tick)).toBeNull();
  });

  it('prediction (same bodies, same carry, same movement) rides exactly like the server', () => {
    const d = start(liftMap());
    d.place(-1, 0.3, 1);
    d.run(TICK_RATE);
    // A client joins here: it gets the leg and the player's state, then predicts the next 90 ticks.
    const sent = d.match.scenario.fullState().es!.find(([i]) => d.match.map.entities[i]?.kind === 'mover')!;
    const physics = new PhysicsWorld(buildMapGeometry(d.match.map));
    const bodies = new ScenarioBodies(physics, d.match.map);
    const client = new Movers(d.match.map);
    client.decode(sent[0], sent[1], sent[2]);
    const collider = physics.createPlayerCollider();
    let state = { ...d.me.move, pos: { ...d.me.move.pos } };
    let tick = d.match.tick;
    for (let k = 0; k < 90; k++) {
      d.input();
      tick++;
      for (const t of client.transforms(tick)) bodies.setTransform(t.block.i, t.center, t.rot);
      bodies.commit();
      const ridden = client.carry(state.pos, tick);
      if (ridden) state = { ...state, pos: ridden };
      state = stepMovement(physics, collider, state, { ...emptyInput(), seq: k }, 1, TICK_DT, 1, {});
    }
    expect(Math.abs(state.pos.y - d.me.move.pos.y)).toBeLessThan(0.01);
    expect(state.pos.y).toBeGreaterThan(1);
  });

  /** A car with a floor, a roof and rails on three sides (open to the east), in a yard: a lift's cab or a tram's, by where it goes. */
  const carMap = (to: [number, number, number], speed = 6): MapDocument => {
    const map = makeMap([0, 1, 2].flatMap((x) => [0, 1, 2].map((z) => ({ id: `yard_${x}${z}`, tile: 'core.yard', x, y: z, z: 0, rotation: 0 as const }))), [[0, 0, 0]]);
    map.entities.push(
      block('floor', [4, 0, 8], { size: [3.2, 0.3, 3.2] }),
      block('roof', [4, 3.5, 8], { size: [3.2, 0.2, 3.2] }),
      block('rail_w', [2.5, 0.3, 8], { size: [0.2, 1, 2.8] }),
      block('rail_n', [4, 0.3, 9.5], { size: [2.8, 1, 0.2] }),
      block('rail_s', [4, 0.3, 6.5], { size: [2.8, 1, 0.2] }),
      mover('mover_car', ['floor', 'roof', 'rail_w', 'rail_n', 'rail_s'], [[0, 0, 0], to], { position: [4, 0, 8], speed, wait: 1 }),
    );
    return map;
  };
  /** Where the car of `carMap` is now, from where it was placed. */
  const carAt = (d: Driver): Vec3 => d.match.scenario.movers.pose(0, d.match.tick).offset;
  /** A jump in the car as it is now: how high over its floor, and whether the body lands on it again. */
  const jumpInCar = (d: Driver): { high: number; landed: boolean } => {
    let high = 0;
    for (let t = 0; t < 60; t++) {
      d.input({ buttons: t < 2 ? BUTTON_JUMP : 0 });
      high = Math.max(high, d.me.move.pos.y - carAt(d).y - 0.3);
      if (t > 10 && d.me.move.grounded) return { high, landed: d.me.alive && Math.abs(d.me.move.pos.y - carAt(d).y - 0.3) < 0.1 };
    }
    return { high, landed: false };
  };

  it('a jump in a lift going up or down, or in a tram, is a jump as on the ground: whoever is inside a car goes with it', () => {
    const still = start(carMap([0, 12, 0]));
    still.place(4, 0.3, 8);
    const ground = jumpInCar(still).high;
    expect(ground).toBeGreaterThan(0.9);
    for (const [to, way] of [[[0, 12, 0], 1], [[0, 12, 0], -1], [[12, 0, 0], 1]] as [[number, number, number], number][]) {
      const d = start(carMap(to));
      d.place(4, 0.3, 8);
      // Well on its way: 4 m from where it set out.
      const gone = () => carAt(d).x + carAt(d).y;
      if (way < 0) while (gone() < 11.99) d.input();
      while (way > 0 ? gone() < 4 : gone() > 8) d.input();
      const jump = jumpInCar(d);
      expect(d.of('kill')).toEqual([]);
      expect(jump.landed).toBe(true);
      expect(Math.abs(jump.high - ground)).toBeLessThan(0.15);
      // Still in the middle of the car.
      expect(Math.abs(d.me.move.pos.x - carAt(d).x - 4)).toBeLessThan(0.2);
    }
  });

  it('prediction jumps in a moving car exactly like the server', () => {
    const d = start(carMap([0, 12, 0]));
    d.place(4, 0.3, 8);
    while (carAt(d).y < 11.99) d.input();
    while (carAt(d).y > 9) d.input();
    const sent = d.match.scenario.fullState().es!.find(([i]) => d.match.map.entities[i]?.kind === 'mover')!;
    const physics = new PhysicsWorld(buildMapGeometry(d.match.map));
    const bodies = new ScenarioBodies(physics, d.match.map);
    const client = new Movers(d.match.map);
    client.decode(sent[0], sent[1], sent[2]);
    const collider = physics.createPlayerCollider();
    let state = { ...d.me.move, pos: { ...d.me.move.pos } };
    let tick = d.match.tick;
    let apart = 0;
    for (let k = 0; k < 50; k++) {
      const buttons = k < 2 ? BUTTON_JUMP : 0;
      d.input({ buttons });
      tick++;
      for (const t of client.transforms(tick)) bodies.setTransform(t.block.i, t.center, t.rot);
      bodies.commit();
      const ridden = client.carry(state.pos, tick, () => true, !state.grounded);
      if (ridden) state = { ...state, pos: ridden };
      state = stepMovement(physics, collider, state, { ...emptyInput(), seq: k, buttons }, 1, TICK_DT, 1, {});
      apart = Math.max(apart, Math.abs(state.pos.y - d.me.move.pos.y));
    }
    expect(apart).toBeLessThan(0.01);
  });

  it('a lift runs over nobody, however fast: whoever stands beside it stays there, whoever stands under it comes up into the car', () => {
    // 30 cm beside its open side, and under its floor: down it comes, and waits.
    for (const speed of [6, 15]) {
      for (const [x, floor] of [[5.9, 0], [5, 0.3], [4, 0.3]] as const) {
        const d = start(carMap([0, 12, 0], speed));
        while (carAt(d).y < 11.99) d.input();
        d.place(x, 0, 8);
        while (carAt(d).y > 0.01) d.input();
        d.run(20);
        expect(d.of('kill')).toEqual([]);
        // Pushed out of the way at most: a shoulder's width.
        expect(Math.abs(d.me.move.pos.x - x)).toBeLessThan(0.15);
        expect(d.me.move.pos.y).toBeCloseTo(floor, 1);
      }
    }
  });

  it('lifts that run by themselves become navmesh links both ways', () => {
    const links = liftLinks(loaded(liftMap()));
    expect(links).toHaveLength(2);
    expect(links[0]!.start.y).toBeCloseTo(0.3, 5);
    expect(links[0]!.end.y).toBeCloseTo(1.8, 5);
    expect(liftLinks(loaded(liftMap({ mode: 'trigger' })))).toEqual([]);
  });

  it('the validator catches shared blocks, missing blocks and trigger movers nobody sends', () => {
    const map = twoRooms([block('blk_1', [0, 1, 0]), mover('mov_1', ['blk_1', 'nope_1'], [[0, 0, 0], [0, 1, 0]]), mover('mov_2', ['blk_1'], [[0, 0, 0], [1, 0, 0]], { mode: 'trigger' })]);
    // The shared block is an error, so the map won't load: check the issues loadMap reports.
    const result = loadMap(map);
    expect(result.ok).toBe(false);
    const issues = codes(result.issues);
    expect(issues).toContain('mover.block');
    expect(issues).toContain('mover.shared_block');
    expect(issues).toContain('mover.never_moves');
  });
});
