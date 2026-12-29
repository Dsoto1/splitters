// Bots at doors by hand (`auto: false`, moved by no rule; docs/BOTS.md, "Doors by hand"): one on their way they open and
// walk through, and nobody of them ever shuts one. A locked door, or another team's, is a wall; automatic doors and those
// the map's logic moves are as they were.
import { beforeAll, describe, expect, it } from 'vitest';
import { BOT_DIFFICULTIES, CORE_BOT_PROFILES, DEFAULT_ELIM_RULES, PLAYER, TICK_RATE, doorMotion, initPhysics, leafBox, type MapEntity, type Vec3 } from '../src/index.ts';
import { Match, initNavigation } from '../src/match.ts';
import { makeMap } from './helpers.ts';
import { EAST, act, bareScenario, rule, twoRooms } from './kit20.ts';

type Any = any;
beforeAll(() => Promise.all([initPhysics(), initNavigation()]));

const door = (id: string, position: [number, number, number], extra: object = {}): MapEntity =>
  ({ id, kind: 'door', position, yaw: EAST, startOpen: false, locked: false, auto: false, style: 'sliding', ...extra }) as MapEntity;
/** Four rooms in a ring: from the first to the one east of it by the door between them, or round by the two in the south. */
const ring = (entities: MapEntity[], logic: object = {}) => {
  const map = makeMap(
    [[0, 0], [1, 0], [0, 1], [1, 1]].map(([x, y], i) => ({ id: `room_${i}`, tile: 'core.room', x: x!, y: y!, z: 0, rotation: 0 })) as Any,
    [[-2, 0, 0], [10, 0, 0]] as Any,
  );
  map.entities.push(...entities);
  map.logic = { variables: [], timers: [], objectives: [], rules: [], ...logic } as Any;
  return map;
};

/** Bots of one side standing at `from`, every one meant to get to `goal`; what the doors did meanwhile. */
function walk(map: Any, from: Vec3[], to: Vec3 | Vec3[], seconds: number, each: (m: Any, t: number) => void = () => {}) {
  const m = new Match(map, { ...DEFAULT_ELIM_RULES, startingWeapons: ['core.knife'], startingGrenades: 0 }, 3) as Any;
  const team = m.mode.host.teams[0].id;
  from.forEach((_, i) => m.addBot(`bot${i}`, CORE_BOT_PROFILES[i % CORE_BOT_PROFILES.length]!, BOT_DIFFICULTIES.normal, true, { team }));
  const bots = m.combatants();
  const goal = (c: Any): Vec3 => (Array.isArray(to) ? to[bots.indexOf(c)]! : to);
  m.mode.botGoal = (c: Any) => ({ pos: goal(c), radius: 1, push: true });
  for (let t = 0; t < 10 && bots.some((c: Any) => !c.alive); t++) m.step();
  bots.forEach((c: Any, i: number) => Object.assign(c.move.pos, from[i]));
  const opened: number[] = [];
  const shut: number[] = [];
  const pressed: number[] = [];
  const there = new Map<number, number>();
  for (let t = 1; t <= seconds * TICK_RATE; t++) {
    for (const e of m.step()) {
      if (e.e === 'door') (e.open ? opened : shut).push(t);
      if (e.e === 'use') pressed.push(t);
    }
    each(m, t);
    for (const c of bots) if (!there.has(c.slot) && Math.hypot(c.move.pos.x - goal(c).x, c.move.pos.z - goal(c).z) < 2) there.set(c.slot, t / TICK_RATE);
  }
  const out = { opened, shut, pressed, there: [...there.values()], n: bots.length };
  m.destroy();
  return out;
}
const at = (x: number, z = 0): Vec3 => ({ x, y: 0, z });

describe('bots at a door by hand', () => {
  it('one bot opens it once and walks through', () => {
    const r = walk(twoRooms([door('door_1', [4, 0, 0])]), [at(-2)], at(10), 8);
    expect(r.there).toHaveLength(1);
    expect(r.there[0]).toBeLessThan(5);
    expect(r.opened).toHaveLength(1);
    expect(r.pressed).toHaveLength(1);
    expect(r.shut).toHaveLength(0);
  });

  it('two pressing in the same tick open it: a bot never shuts a door', () => {
    const { scenario, tick } = bareScenario(twoRooms([door('door_1', [4, 0, 0])]), [0, 1].map((slot) => ({ slot, alive: true, pos: at(2), team: 'tide' })));
    const eye = { x: 2, y: PLAYER.eyeHeight, z: 0 };
    const run = () => {
      for (let i = 0; i < TICK_RATE; i++, tick.n++) scenario.step();
      return scenario.doorOpen('door_1');
    };
    scenario.use(0, eye, EAST, 0, true);
    scenario.use(1, eye, EAST, 0, true);
    expect(run()).toBe(1);
    scenario.use(1, eye, EAST, 0, true);
    expect(run()).toBe(1);
    // (A person's press shuts it.)
    scenario.use(1, eye, EAST, 0);
    expect(run()).toBe(0);
  });

  it('a squad: it is opened once, the others walk on, everybody gets through', () => {
    const r = walk(twoRooms([door('door_1', [4, 0, 0])]), [at(-2), at(-2, 1.5), at(-2, -1.5), at(0, 1), at(0, -1)], at(10), 12);
    expect(r.there).toHaveLength(5);
    expect(r.opened).toHaveLength(1);
    expect(r.shut).toHaveLength(0);
  });

  it('a locked one is gone round, and nobody tries it', () => {
    const r = walk(ring([door('door_1', [4, 0, 0], { locked: true })]), [at(-2)], at(10), 12);
    expect(r.there).toHaveLength(1);
    expect(r.pressed).toHaveLength(0);
  });

  it("the other side's is gone round too", () => {
    const m = new Match(ring([]), DEFAULT_ELIM_RULES, 3) as Any;
    const other = m.mode.host.teams[1].id;
    m.destroy();
    const r = walk(ring([door('door_1', [4, 0, 0], { team: other })]), [at(-2)], at(10), 12);
    expect(r.there).toHaveLength(1);
    expect(r.pressed).toHaveLength(0);
  });

  it('one shut again before it, while it is on its way, it opens again', () => {
    let again = 0;
    const r = walk(twoRooms([door('door_1', [4, 0, 0])]), [at(-2)], at(10), 10, (m) => {
      const d = [...m.scenario.doors.values()][0];
      if (!again && d.open >= 0.5) {
        again++;
        m.scenario.setDoor(d, 0, null);
      }
    });
    expect(again).toBe(1);
    expect(r.shut).toHaveLength(1);
    expect(r.opened).toHaveLength(2);
    expect(r.there).toHaveLength(1);
  });

  it('one that is not on its way it leaves alone', () => {
    const r = walk(twoRooms([door('door_1', [4, 0, 0])]), [at(-2, -2)], at(2.6, 2.5), 6);
    expect(r.there).toHaveLength(1);
    expect(r.pressed).toHaveLength(0);
  });

  it('a door the logic moves stays a wall to them, and an automatic one opens by itself', () => {
    const logic = { rules: [rule({ when: { event: 'match_start', target: null } as Any, if: [], enabled: false, do: [act('door_open', { target: 'door_1' })] })] };
    const r = walk(ring([door('door_1', [4, 0, 0])], logic), [at(-2)], at(10), 12);
    expect(r.there).toHaveLength(1);
    expect(r.pressed).toHaveLength(0);
    const a = walk(twoRooms([door('door_1', [4, 0, 0], { auto: true })]), [at(-2)], at(10), 8);
    expect(a.there).toHaveLength(1);
    expect(a.pressed).toHaveLength(0);
  });

  it('two squads at one door from both sides: opened, never shut, everybody through', () => {
    const west = [at(-2), at(-1, 1.5), at(-1, -1.5), at(0, 0.5)];
    const east = [at(10), at(9, 1.5), at(9, -1.5), at(8, 0.5)];
    const r = walk(twoRooms([door('door_1', [4, 0, 0])]), [...west, ...east], [...west.map(() => at(9.5)), ...east.map(() => at(-1.5))], 15);
    expect(r.there).toHaveLength(8);
    expect(r.opened).toHaveLength(1);
    expect(r.shut).toHaveLength(0);
  });

  it('the fifteenth door of a map and the later ones, too', () => {
    // (Fourteen others stand in the far wall's line, on nobody's way.)
    const others = Array.from({ length: 14 }, (_, i) => door(`door_x${i}`, [-40 - i * 4, 0, 40], { auto: true }));
    const r = walk(twoRooms([...others, door('door_1', [4, 0, 0])]), [at(-2)], at(10), 8);
    expect(r.there).toHaveLength(1);
    expect(r.opened).toHaveLength(1);
  });

  // (With the doors made of parts: a gym door's two leaves swing away from whoever opens them; MODULAR-DOORS.)
  it.each([['from the west', 1], ['from the east', -1]] as const)('a door that swings away opens away from the bot, %s, and neither it nor its follower is held', (_from, way) => {
    const x = (d: number): Vec3 => at(4 + way * d);
    const run = (auto: boolean) => {
      let leaves: number[] = [];
      let still = 0;
      const last = new Map<number, number>();
      const r = walk(twoRooms([door('door_1', [4, 0, 0], { style: 'gym', auto })]), [x(-5), x(-7)], x(6), 10, (m) => {
        const d = [...m.scenario.doors.values()][0];
        if (d.open === 1 && !leaves.length) leaves = doorMotion(d.e).map((l) => (leafBox(l, { x: 4, y: 0, z: 0 }, d.e.yaw, 1, d.side).center.x - 4) * way);
        for (const c of m.combatants()) {
          const v = c.move.pos.x;
          if (last.has(c.slot) && Math.abs(v - 4) < 1.5 && Math.abs(v - last.get(c.slot)!) < 0.5 / TICK_RATE) still++;
          last.set(c.slot, v);
        }
      });
      return { ...r, leaves, still };
    };
    const hand = run(false);
    expect(hand.there).toHaveLength(2);
    expect(hand.opened).toHaveLength(1);
    expect(hand.shut).toHaveLength(0);
    // Both leaves stand on the far side of the frame.
    expect(hand.leaves).toHaveLength(2);
    for (const l of hand.leaves) expect(l).toBeGreaterThan(0.5);
    expect(hand.still / TICK_RATE).toBeLessThan(0.3);
    expect(Math.max(...hand.there)).toBeLessThan(Math.max(...run(true).there) + 1);
  });
});
