// BOT-ENTRANCES (docs/bots/2027-01-02-entrances): a side remembers which doorway cost it, each doorway by itself, and
// the team planner prices only the ways that go through that one.
import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { BOT_DIFFICULTIES, CORE_BOT_PROFILES, TICK_RATE, initPhysics, loadMap, rulesForMode, type Vec3 } from '../src/index.ts';
import { Match, TeamBrain, DEFAULT_PLAYBOOK, initNavigation, resample, type Corridor, type Trip } from '../src/match.ts';
import { ENTRANCE_SWITCHES, EntranceMemory, entranceRisk, type Entrance } from '../src/bots/entrances.ts';
import { findCover } from '../src/bots/cover.ts';
import { entrancesOf } from '../src/sim/entranceSpots.ts';

const at = (x: number, z: number, y = 0): Vec3 => ({ x, y, z });
const S = TICK_RATE;
/** A wall along x = 50: a door at z = 0, a window of the same wall 6 m along it, and a door a floor up over the first. */
const door: Entrance = { pos: at(50, 0), nx: 1, nz: 0, half: 1.5 };
const side: Entrance = { pos: at(50, 6), nx: 1, nz: 0, half: 1 };
const above: Entrance = { pos: at(50, 0, 4), nx: 1, nz: 0, half: 1.5 };

describe('the memory of entrances', () => {
  const made = () => new EntranceMemory([door, side, above]);

  it('a loss counts against the nearest entrance on that floor alone, not the one beside it', () => {
    const m = made();
    expect(m.loss(at(48, 1), 0)).toBe(0);
    expect([m.danger(0, 0), m.danger(1, 0), m.danger(2, 0)]).toEqual([1, 0, 0]);
    expect(m.loss(at(51, 0.5, 4), 0)).toBe(2);
    expect(m.loss(at(20, 0), 0)).toBe(-1);
  });

  it('hits count by their damage, less than a loss', () => {
    const m = made();
    for (let i = 0; i < 4; i++) m.hit(at(48, 0), 25, 0);
    expect(m.danger(0, 0)).toBeGreaterThan(0);
    expect(m.danger(0, 0)).toBeLessThan(1);
  });

  it('fades: half after 20 s, next to nothing after a minute and a half', () => {
    const m = made();
    m.loss(at(48, 0), 0);
    expect(m.danger(0, 20 * S)).toBeCloseTo(0.5, 2);
    expect(m.danger(0, 90 * S)).toBeLessThan(0.05);
    // (Asking doesn't change it.)
    expect(m.danger(0, 20 * S)).toBeCloseTo(0.5, 2);
  });

  // Steps through the door's line (x = 50) by one member; what is left of a danger of 1 after them.
  const after = (...xs: number[]) => {
    const m = made();
    m.loss(at(48, 0), 0);
    for (let i = 1; i < xs.length; i++) m.moved(7, at(xs[i - 1]!, 0), at(xs[i]!, 0), 0);
    return m.danger(0, 0);
  };

  it('a teammate who got through and stands clear eases it, once; out again the same way once more', () => {
    expect(after(48, 52)).toBeCloseTo(0.6, 5);
    expect(after(48, 49.5, 50.5, 52, 53)).toBeCloseTo(0.6, 5);
    expect(after(48, 52, 48)).toBeCloseTo(0.36, 5);
  });

  it('a crossing split exactly on the line counts once, either way', () => {
    expect(after(48, 50, 52)).toBeCloseTo(0.6, 5);
    expect(after(52, 50, 48)).toBeCloseTo(0.6, 5);
  });

  it('a fight in the doorway eases nothing: over the line and back, however often', () => {
    expect(after(48, 50.5)).toBe(1);
    expect(after(48, 50.5, 48)).toBe(1);
    expect(after(48, 50.5, 49.5, 50.5, 49.5, 50.5, 49.5, 50.5, 49.5, 50.5, 49.5)).toBe(1);
    expect(after(48, 50, 49.5, 50, 48)).toBe(1);
  });

  it('nor does walking past it, going round the building, or coming back at the spawn', () => {
    const m = made();
    m.loss(at(48, 0), 0);
    m.moved(1, at(48, -4), at(48, 4), 0);
    m.moved(1, at(48, 4), at(48, 20), 0);
    m.moved(1, at(48, 20), at(52, 20), 0);
    m.moved(1, at(52, 20), at(52, 0), 0);
    expect(m.danger(0, 0)).toBe(1);
    m.moved(2, at(48, 0), at(50.5, 0), 0);
    m.gone(2);
    m.moved(2, at(53, 0), at(54, 0), 0);
    expect(m.danger(0, 0)).toBe(1);
    expect(m.danger(2, 0)).toBe(0);
  });
});

/** A corridor along a polyline, as the nav makes them. */
function corridor(pts: Vec3[]): Corridor {
  const line = resample(pts, 4);
  const lineAt = line.reduce<number[]>((a, p, i) => (a.push(i ? a[i - 1]! + Math.hypot(p.x - line[i - 1]!.x, p.z - line[i - 1]!.z) : 0), a), []);
  return { points: line, pointsAt: lineAt, line, lineAt, length: lineAt[lineAt.length - 1]!, shared: 0, via: null, viaApart: 0, vias: [], polys: [] };
}

describe('the team planner with it', () => {
  // Two ways side by side, 6 m apart: one through the door, one through the other opening.
  const byDoor = corridor([at(0, 0), at(200, 0)]);
  const bySide = corridor([at(0, 6), at(200, 6)]);
  const trip: Trip = { from: at(0, 0), to: at(200, 0), corridors: [byDoor, bySide] };
  const through = (c: Corridor) => (c === byDoor ? [0] : [1]);

  it("prices the way through the door for the door's losses, and not the way beside it", () => {
    const brain = new TeamBrain();
    brain.entrances = { memory: new EntranceMemory([door, side]), through };
    for (let i = 0; i < 3; i++) brain.death(at(48, 1), S);
    brain.update(S, [], null, [trip], [trip]);
    expect(brain.trips[0]!.deaths).toEqual([3, 0]);
    expect(brain.trips[0]!.cost[0]).toBeGreaterThan(brain.trips[0]!.cost[1]! * 1.5);
  });

  it('losses in the open count as before, near a way, and without the memory everything is as it was', () => {
    for (const on of [true, false]) {
      const brain = new TeamBrain();
      if (on) brain.entrances = { memory: new EntranceMemory([door, side]), through };
      brain.death(at(120, 3), S);
      if (!on) brain.death(at(48, 1), S);
      brain.update(S, [], null, [trip], [trip]);
      expect(brain.trips[0]!.deaths).toEqual(on ? [1, 1] : [2, 2]);
    }
  });
});

describe('one flanker', () => {
  // Attackers on a long trip with three ways: through the door (the shortest), through the other opening, and round.
  const a = corridor([at(0, 0), at(200, 0)]);
  const b = corridor([at(0, 0), at(20, 6), at(180, 6), at(200, 0)]);
  const c = corridor([at(0, 0), at(30, -40), at(170, -40), at(200, 0)]);
  const trip: Trip = { from: at(0, 0), to: at(200, 0), corridors: [a, b, c] };
  const through = (k: Corridor) => (k === a ? [0] : k === b ? [1] : []);
  const profile = CORE_BOT_PROFILES[0]!;
  const goal = { pos: at(200, 0) } as never;
  const member = (slot: number, x = 0) => ({ slot, pos: at(x, 0), profile, goal, corridor: null, ordered: false, mounted: false, seen: null, arms: null });
  const pb = { ...DEFAULT_PLAYBOOK, split: 'always' as const, groupsFrom: 2, groupsFromLength: 50, reconFrom: 99, reconFrom1: 99, flank: 0, stretch: 2 };
  const brief = { attack: { pos: at(200, 0), stage: false }, intercept: null, playbook: pb } as never;
  const made = () => {
    const brain = new TeamBrain();
    brain.entrances = { memory: new EntranceMemory([door, side]), through };
    return brain;
  };
  const ways = (brain: TeamBrain, t: number, slots: number[]) => {
    const jobs = brain.update(t, slots.map((s) => member(s)) as never, brief, [trip], [trip]);
    return slots.map((s) => [a, b, c].indexOf(jobs.get(s)!.route!));
  };

  it('nobody turns round for it; the next to set out takes another way, one alone', () => {
    const brain = made();
    expect(ways(brain, S, [1, 2, 3])).toEqual([0, 0, 0]);
    // (Mid-push: a group not pushing changes its way by the price alone.)
    (brain as any).groups.main.sent.add(1);
    for (let i = 0; i < 3; i++) brain.death(at(48, 0), S);
    // Those on their way keep it.
    expect(ways(brain, 2 * S, [1, 2, 3])).toEqual([0, 0, 0]);
    expect(brain.flanks).toBe(0);
    // Two come anew: one goes round, the other with its group.
    const w = ways(brain, 3 * S, [1, 2, 3, 4, 5]);
    expect(w.slice(0, 3)).toEqual([0, 0, 0]);
    expect(w.slice(3).filter((k) => k !== 0)).toHaveLength(1);
    expect(brain.flanks).toBe(1);
    // It keeps its way, and there is no second while it lives.
    expect(ways(brain, 4 * S, [1, 2, 3, 4, 5, 6])).toEqual([...w, 0]);
    expect(brain.flanks).toBe(1);
  });

  it('a new objective gives the place free: the next to set out may flank though the first lives', () => {
    const brain = made();
    const push = () => (brain as any).groups.main.sent.add(1);
    ways(brain, S, [1, 2]);
    push();
    for (let i = 0; i < 4; i++) brain.death(at(48, 0), S);
    ways(brain, 2 * S, [1, 2, 3]);
    expect(brain.flanks).toBe(1);
    // The objective is elsewhere for a second (the flag dropped on the way), then back where it was.
    brain.update(3 * S, [1, 2, 3].map((s) => member(s)) as never, { attack: { pos: at(100, 90), stage: false }, intercept: null, playbook: pb } as never, [trip], [trip]);
    brain.update(4 * S, [], brief, [trip], [trip]);
    // (All set out anew; the group through the door, as in a push.)
    (brain as any).groups.main.corridor = 0;
    push();
    const keep = (brain as any).groups.main;
    keep.sent.add(3);
    ways(brain, 5 * S, [1, 2, 3]);
    expect(brain.flanks).toBe(2);
  });

  it('with every way through a dangerous entrance it goes with its group, and so it does with the switch off', () => {
    const run = (every: boolean) => {
      const brain = made();
      if (every) brain.entrances = { memory: brain.entrances!.memory, through: () => [0] };
      ways(brain, S, [1, 2]);
      for (let i = 0; i < 3; i++) brain.death(at(48, 0), S);
      (brain as any).groups.main.sent.add(1);
      return ways(brain, 2 * S, [1, 2, 3]);
    };
    expect(run(true)).toEqual([0, 0, 0]);
    ENTRANCE_SWITCHES.flanker = false;
    expect(run(false)).toEqual([0, 0, 0]);
    ENTRANCE_SWITCHES.flanker = true;
    expect(run(false)[2]).not.toBe(0);
  });
});

describe('fighting bots heed it', () => {
  // An open floor with a wall at x = 50, its door at z = 0, and a low crate to hide behind on each side.
  const memory = () => new EntranceMemory([door]);
  const from = at(48.5, 0);

  it('a spot past the door costs more while the side remembers losses there, one on this side nothing', () => {
    const m = memory();
    expect(entranceRisk(m, from, 0, false)).toBeUndefined();
    m.loss(at(48, 0), 0);
    const risk = entranceRisk(m, from, 0, false)!;
    expect(risk(at(53, 0))).toBeGreaterThan(0);
    expect(risk(at(44, 0))).toBe(0);
    // Under orders, or running an objective home: never.
    expect(entranceRisk(m, from, 0, true)).toBeUndefined();
    // Forgotten, as if it had never been.
    expect(entranceRisk(m, from, 90 * S, false)).toBeUndefined();
    for (let i = 0; i < 20; i++) m.loss(at(48, 0), 0);
    expect(m.risk(from, at(53, 0), 0)).toBe(6);
  });

  // The spots as findCover scores them, over a stub of the world: everywhere is walkable, and everything from 2 m away
  // on hides a bot crouched. `only`: the one spot there is.
  const search = (risk?: (p: Vec3) => number, only?: Vec3) => {
    let draws = 0;
    const spot = findCover({
      physics: { raycastWorld: () => 1, lineOfSight: () => false } as never,
      nav: { closestPoint: (p: Vec3) => (only ? { ...only } : p.x > 46 ? { x: p.x, y: 0, z: p.z } : null) } as never,
      from,
      threat: { x: 20, y: 1.6, z: 0 },
      radius: 8,
      preferred: 30,
      away: true,
      rng: () => (draws++, 0.25 / (Math.PI * 2)),
      ...(risk ? { risk } : {}),
    });
    return { spot, draws };
  };

  it('never a ban: the only spot stays the choice, and with nothing remembered the choice is the same', () => {
    const m = memory();
    for (let i = 0; i < 20; i++) m.loss(at(48, 0), 0);
    const risk = entranceRisk(m, from, 0, false)!;
    const plain = search();
    expect(plain.spot).not.toBeNull();
    expect(search(entranceRisk(memory(), from, 0, false))).toEqual(plain);
    const past = at(53, 0);
    expect(risk(past)).toBe(6);
    expect(search(risk, past).spot?.pos).toEqual(search(undefined, past).spot!.pos);
    // Without it, it runs through the door; with it, it takes one that doesn't lead there.
    expect(risk(plain.spot!.pos)).toBe(6);
    expect(risk(search(risk).spot!.pos)).toBe(0);
    expect(search(risk).draws).toBe(plain.draws);
  });
});

describe('in a match', () => {
  const load = (id: string) => {
    const r = loadMap(readFileSync(new URL(`../../../maps/${id}.json`, import.meta.url), 'utf8'));
    if (!r.ok) throw new Error(id);
    return r.map;
  };

  it("finds St. Jasper's doorways, its windows not among them", () => {
    const spots = entrancesOf(load('st_johns'));
    const near = (x: number, y: number, z: number) => spots.filter((e) => Math.hypot(e.pos.x - x, e.pos.y - y, e.pos.z - z) < 1);
    expect(near(49.2, 0, -2.9)).toHaveLength(1);
    expect(near(11.8, 0, 56)).toHaveLength(1);
    expect(near(11.8, 0.9, 62)).toHaveLength(0);
  });

  it('until a side has something to remember, a match plays the same tick for tick with it and without', async () => {
    await Promise.all([initPhysics(), initNavigation()]);
    const map = load('concrete_annex');
    const play = (on: boolean) => {
      ENTRANCE_SWITCHES.memory = ENTRANCE_SWITCHES.cover = on;
      const m = new Match(map, rulesForMode(map, 'core.tdm'), 3);
      for (let i = 0; i < 12; i++) m.addBot(`b${i}`, CORE_BOT_PROFILES[i % CORE_BOT_PROFILES.length]!, BOT_DIFFICULTIES.normal, true);
      return m;
    };
    const a = play(true);
    const b = play(false);
    ENTRANCE_SWITCHES.memory = ENTRANCE_SWITCHES.cover = true;
    const places = (m: Match) => JSON.stringify([...m.combatants()].map((c) => [c.move.pos, c.yaw, c.health]));
    const knows = (m: Match) => ['embers', 'tide'].some((t) => m.teamBrain(t)?.entrances?.memory.any());
    let same = 0;
    for (; same < 60 * S && !knows(a); same++) {
      a.step();
      b.step();
      if (!knows(a)) expect(places(a), `tick ${same}`).toBe(places(b));
    }
    expect(same).toBeGreaterThan(5 * S);
    expect(knows(a)).toBe(true);
    a.destroy();
    b.destroy();
  }, 120_000);
});
