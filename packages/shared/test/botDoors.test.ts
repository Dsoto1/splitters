// Bots at doors by hand (`auto: false`, moved by no rule; docs/BOTS.md, "Doors by hand"): one on their way they open and
// walk through, and nobody of them ever shuts one. A locked door, or another team's, is a wall; automatic doors and those
// the map's logic moves are as they were.
import { beforeAll, describe, expect, it } from 'vitest';
import { BOT_DIFFICULTIES, CORE_BOT_PROFILES, DEFAULT_ELIM_RULES, PLAYER, TICK_RATE, initPhysics, type MapEntity, type Vec3 } from '../src/index.ts';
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

  it('only doors that can shut a route take one of the 14 flags: the locked one after sixteen others is gone round', () => {
    const free = Array.from({ length: 16 }, (_, i) => door(`door_x${i}`, [-40 - i * 4, 0, 40], { auto: true }));
    const map = ring([...free, door('door_1', [4, 0, 0], { locked: true })]);
    const m = new Match(map, DEFAULT_ELIM_RULES, 1) as Any;
    expect(m.scenario.openings()).toHaveLength(1);
    expect(m.scenario.openingsShut(null)).toBe(2);
    m.destroy();
    const r = walk(map, [at(-2)], at(10), 12);
    expect(r.there).toHaveLength(1);
    expect(r.pressed).toHaveLength(0);
  });

  // (docs/bots/2026-12-29-bots-doors: a bot falling back from somebody stood with its back to the shut door, up to 2 s.)
  it('one falling back from an enemy in sight, through a shut door, turns to it and opens it', () => {
    for (const seed of [1, 2, 3, 4, 5]) {
      const m = new Match(twoRooms([door('door_1', [4, 0, 0])]), { ...DEFAULT_ELIM_RULES, startingWeapons: ['core.pistol'], startingGrenades: 0 }, seed) as Any;
      const teams = m.mode.host.teams.map((t: Any) => t.id);
      const profile = { ...CORE_BOT_PROFILES[0]!, selfPreservation: 70, aggression: 40, tags: [] };
      const me = m.addBot('me', profile, BOT_DIFFICULTIES.normal, true, { team: teams[0] });
      const foe = m.addBot('foe', profile, BOT_DIFFICULTIES.normal, true, { team: teams[1] });
      for (let t = 0; t < 10 && !(me.alive && foe.alive); t++) m.step();
      Object.assign(me.move.pos, at(2.9));
      let held = 0;
      let left = 0;
      for (let t = 1; t <= 6 * TICK_RATE && !left; t++) {
        // The enemy stands at the far wall and lives; the bot is badly hurt, lives too, and wants out into the other room.
        Object.assign(foe.move.pos, at(-3.2));
        foe.health = foe.maxHealth;
        me.health = 55;
        me.armor = 0;
        me.bot.retreatGoal = { pos: at(10), until: m.tick + 600 };
        m.step();
        if (me.move.pos.x > 3.2 && [...m.scenario.doors.values()][0].target === 0) held++;
        if (me.move.pos.x > 5) left = t;
      }
      expect(left, `seed ${seed}: through`).toBeGreaterThan(0);
      expect(held / TICK_RATE, `seed ${seed}: at the shut door (s)`).toBeLessThan(0.6);
      m.destroy();
    }
  });

  it('one shut in the face of a bot on the run, to the side of its middle, is opened again at once', () => {
    let from = 0;
    let again = 0;
    const r = walk(twoRooms([door('door_1', [4, 0, 0])]), [at(-2, 0.7)], at(10, 0.7), 8, (m, t) => {
      m.mode.botGoal = () => ({ pos: at(10, 0.7), radius: 1, push: true, hurry: 0 });
      const d = [...m.scenario.doors.values()][0];
      const me = m.combatants()[0].move.pos;
      if (!from && me.x > 3.35) {
        from = t;
        Object.assign(me, { x: 3.41, z: 0.6 });
        d.open = 0.06;
        m.scenario.setDoor(d, 0, null);
      } else if (from && !again && d.target === 1) again = t;
    });
    expect(from).toBeGreaterThan(0);
    expect(again).toBeGreaterThan(0);
    expect((again - from) / TICK_RATE).toBeLessThan(0.4);
    expect(r.there).toHaveLength(1);
  });

  // (Slow for a moment isn't held: at each start and turn beside a shut door it would turn its back on its enemy.)
  it('one in a fight that starts and turns beside a shut door on its way keeps aiming and firing', () => {
    const m = new Match(twoRooms([door('door_1', [4, 0, 0])]), { ...DEFAULT_ELIM_RULES, startingWeapons: ['core.smg'], startingGrenades: 0 }, 1) as Any;
    const teams = m.mode.host.teams.map((t: Any) => t.id);
    const profile = { ...CORE_BOT_PROFILES[0]!, selfPreservation: 70, aggression: 40, tags: [] };
    const me = m.addBot('me', profile, BOT_DIFFICULTIES.normal, true, { team: teams[0] });
    const foe = m.addBot('foe', profile, BOT_DIFFICULTIES.normal, true, { team: teams[1] });
    for (let t = 0; t < 10 && !(me.alive && foe.alive); t++) m.step();
    let away = 0;
    let shots = 0;
    for (let t = 0; t < 5 * TICK_RATE; t++) {
      Object.assign(foe.move.pos, at(-3.2));
      foe.health = foe.maxHealth;
      me.health = 55;
      me.armor = 0;
      me.bot.retreatGoal = { pos: at(10), until: m.tick + 600 };
      // (Walking back from them, not running off.)
      me.bot.retreatMode = { run: false, until: m.tick + 600 };
      // Five ticks in fifteen it stands, as at a turn, the door in reach behind it.
      if (t % 15 < 5) Object.assign(me.move.pos, at(2.9));
      for (const e of m.step()) if (e.e === 'shot' && e.s === me.slot) shots++;
      // (From a second on: it has seen them by then. The enemy is to the west, the door to the east.)
      if (t > TICK_RATE && Math.sin(me.yaw) > -0.95) away++;
    }
    m.destroy();
    expect(away / TICK_RATE).toBeLessThan(0.1);
    expect(shots).toBeGreaterThan(30);
  });
});
