import { readFileSync } from 'node:fs';
import { beforeAll, describe, expect, it } from 'vitest';
import { BOT_DIFFICULTIES, CORE_BOT_PROFILES, FLAG_CARRIED, FLAG_DROPPED, FLAG_HOME, TICK_RATE, initPhysics, loadMap, rulesForMode, type Vec3 } from '../src/index.ts';
import { CtfMode, Match, initNavigation } from '../src/match.ts';
import { CtfBotPlan, ctfBotGoal } from '../src/sim/modes/ctfBots.ts';
import { CtfParts, ctfPartCounts, ctfPartPlace, placeOnWay } from '../src/sim/modes/ctfParts.ts';
import type { FlagRt } from '../src/sim/modes/ctf.ts';
import type { Combatant } from '../src/sim/match.ts';

/**
 * Capture the Flag, escort and recovery (owner, 2026-12-28: with both flags away on St. Jasper's the bots moved as one
 * wall behind their carrier, and the two walls ran into each other). docs/BOTS.md, "Escort and recovery". The plan is
 * worked out from the combatants, so most of these hand it plain ones on open ground (every way straight, floor everywhere).
 */
const FAR = 250;
const dist = (a: Vec3, b: Vec3) => Math.hypot(a.x - b.x, a.z - b.z);

function bot(slot: number, faction: string, pos: Vec3, kind = 'bot'): Combatant {
  return { slot, faction, kind, alive: true, move: { pos: { ...pos } }, ...(kind === 'bot' ? { bot: { profile: { ...CORE_BOT_PROFILES[0]!, tags: [] } } } : {}) } as unknown as Combatant;
}
const flag = (team: string, base: Vec3): FlagRt => ({ team, base, pos: { ...base }, state: FLAG_HOME, carrier: null, returnAt: 0, savedJet: null, since: 0, barred: new Set() }) as FlagRt;

class Field {
  everyone: Combatant[] = [];
  flags = [flag('red', { x: 0, y: 0, z: 0 }), flag('blue', { x: FAR, y: 0, z: 0 })];
  plan = new CtfBotPlan();
  tick = 0;
  routes = 0;
  constructor(n: number, parts = true) {
    // Red all by blue's flag, blue all by red's: each side has just come for the other's.
    for (let i = 0; i < n; i++) this.everyone.push(bot(i, 'red', { x: FAR - 5 - (i % 6) * 5, y: 0, z: Math.floor(i / 6) * 4 - 8 }));
    for (let i = 0; i < n; i++) this.everyone.push(bot(n + i, 'blue', { x: 5 + (i % 6) * 5, y: 0, z: Math.floor(i / 6) * 4 - 8 }));
    if (parts) this.plan.parts = new CtfParts((a, b) => (this.routes++, [{ ...a }, { x: (a.x + b.x) / 2, y: 0, z: 0 }, { ...b }]), (p) => ({ ...p }));
    this.run(1);
  }
  /** Hand the flag of `team` to an attacker of the other side, put at `x`. */
  carry(team: string, x: number): Combatant {
    const f = this.flags.find((q) => q.team === team)!;
    const c = this.everyone.find((q) => q.faction !== team && q.alive && this.plan.roles.get(q.slot) !== 'defend')!;
    c.move.pos = { x, y: 0, z: 0 };
    f.state = FLAG_CARRIED;
    f.carrier = c.slot;
    f.pos = { ...c.move.pos };
    return c;
  }
  run(ticks: number): void {
    for (let i = 0; i < ticks; i++) this.plan.update(this.tick++, this.everyone, this.flags);
  }
  of(team: string, part?: string | null): Combatant[] {
    return this.everyone.filter((c) => c.faction === team && c.alive && (part === undefined || this.plan.partOf(c.slot) === part));
  }
  goal(c: Combatant) {
    return ctfBotGoal(c, this.flags, this.plan)!;
  }
  /** The largest number of this side's goals within 10 m of one of them. */
  crowd(team: string): number {
    const g = this.of(team).filter((c) => !this.flags.some((f) => f.carrier === c.slot)).map((c) => this.goal(c).pos);
    return Math.max(...g.map((p) => g.filter((q) => dist(p, q) < 10).length));
  }
}

describe('how many have each part', () => {
  it('a large side: three guards, some ahead, to the sides and behind; with our flag away too a third go after it', () => {
    const one = ctfPartCounts(28, false, null);
    expect(one).toMatchObject({ guard: 3, recover: 0 });
    expect(Math.min(one.van, one.flank, one.rear)).toBeGreaterThanOrEqual(4);
    const both = ctfPartCounts(28, true, null);
    expect(both).toMatchObject({ guard: 3, recover: 9 });
    expect(Math.min(both.van, both.flank, both.rear)).toBeGreaterThanOrEqual(3);
  });
  it('adds up for every size; the longer the carrier waits the more go, never everybody', () => {
    for (let n = 1; n <= 31; n++)
      for (const w of [null, 0, 20, 200])
        for (const away of [false, true]) {
          const c = ctfPartCounts(n, away, away ? w : null);
          expect(Object.values(c).reduce((a, b) => a + b, 0), `${n}`).toBe(n);
          expect(Math.min(...Object.values(c))).toBeGreaterThanOrEqual(0);
          expect(c.guard).toBeGreaterThan(0);
        }
    expect(ctfPartCounts(28, true, 0).recover).toBe(14);
    expect(ctfPartCounts(28, true, 20).recover).toBeGreaterThan(14);
    expect(ctfPartCounts(28, true, 500).recover).toBeLessThan(28);
  });
  it('five are not split into parts of one kind of bot each: guards, one ahead, the rest behind', () => {
    expect(ctfPartCounts(5, false, null)).toEqual({ guard: 2, recover: 0, van: 2, flank: 0, rear: 1 });
  });
});

describe('places on the way', () => {
  const way = [{ x: 0, y: 0, z: 0 }, { x: 100, y: 0, z: 0 }, { x: 100, y: 5, z: 50 }];
  it('along the way from where the carrier is, round its corners, and to its side', () => {
    expect(placeOnWay(way, { x: 40, y: 0, z: 3 }, 20, 0)!.at).toEqual({ x: 60, y: 0, z: 0 });
    expect(placeOnWay(way, { x: 90, y: 0, z: 0 }, 35, 0)!.at).toMatchObject({ x: 100, y: 2.5, z: 25 });
    expect(placeOnWay(way, { x: 40, y: 0, z: 0 }, 0, 4)!.at).toMatchObject({ x: 40, z: 4 });
  });
  it('behind it: the way it has come by, round the corner, and not one heap for want of a way back', () => {
    const f = new Field(32);
    const c = f.carry('blue', 240);
    for (let x = 240; x > 150; x -= 0.1) (c.move.pos.x = x), (f.flags[1]!.pos = { ...c.move.pos }), f.run(1);
    const rear = f.of('red', 'rear').map((q) => f.goal(q).pos);
    expect(rear.length).toBeGreaterThan(4);
    expect(new Set(rear.map((p) => `${p.x.toFixed()} ${p.z.toFixed()}`)).size).toBe(rear.length);
    for (const p of rear) expect(p.x).toBeGreaterThan(155);
  });
  it('no guard on the carrier\'s line, and no two places of a part the same', () => {
    for (let k = 0; k < 3; k++) expect(Math.abs(ctfPartPlace('guard', k).across)).toBeGreaterThanOrEqual(3);
    for (const p of ['guard', 'van', 'flank', 'rear', 'recover'] as const) {
      // (Every third of the recovery goes straight for the thief and has no place of its own.)
      const n = p === 'guard' ? 3 : 9;
      expect(new Set(Array.from({ length: n }, (_, k) => JSON.stringify(ctfPartPlace(p, k)))).size, p).toBe(p === 'recover' ? 6 : n);
    }
  });
});

describe('both flags away, 32 a side', () => {
  it('no wall: the goals of a side are spread, and before the parts they were one place', () => {
    const old = new Field(32, false);
    old.carry('blue', 180), old.carry('red', 70);
    old.run(60);
    expect(old.crowd('red')).toBeGreaterThan(24);
    const f = new Field(32);
    f.carry('blue', 180), f.carry('red', 70);
    f.run(60);
    for (const t of ['red', 'blue']) expect(f.crowd(t), t).toBeLessThanOrEqual(8);
  });
  it('a third goes after our flag at once, long before our carrier is home; the defenders stay', () => {
    const f = new Field(32);
    f.carry('blue', 180), f.carry('red', 70);
    f.run(12);
    expect(f.of('red', 'recover').length).toBeGreaterThanOrEqual(8);
    const own = f.flags[0]!;
    // Some straight at the thief, some to its way home ahead of it.
    const goals = f.of('red', 'recover').map((c) => f.goal(c).pos);
    expect(goals.some((p) => dist(p, own.pos) < 1)).toBe(true);
    expect(goals.some((p) => p.x > own.pos.x + 10)).toBe(true);
    for (const c of f.of('red').filter((x) => f.plan.roles.get(x.slot) === 'defend')) {
      c.move.pos = { x: 2, y: 0, z: 2 };
      expect(f.goal(c).pos).toEqual(own.base);
      // (The thief close by: after it.)
      c.move.pos = { x: 60, y: 0, z: 0 };
      expect(f.goal(c).pos).toEqual(own.pos);
    }
  });
  it('the carrier home and waiting: not everybody turns in the same moment, more go the longer it waits', () => {
    const f = new Field(32);
    const c = f.carry('blue', 180);
    f.carry('red', 70);
    f.run(60);
    const before = f.of('red', 'recover').length;
    c.move.pos = { x: 5, y: 0, z: 0 };
    f.flags[1]!.pos = { ...c.move.pos };
    f.run(13);
    expect(f.of('red', 'recover').length - before).toBeLessThanOrEqual(2);
    f.run(TICK_RATE * 5);
    const soon = f.of('red', 'recover').length;
    expect(soon).toBeGreaterThan(before + 2);
    f.run(TICK_RATE * 40);
    expect(f.of('red', 'recover').length).toBeGreaterThan(soon + 4);
    expect(f.of('red', 'guard').length).toBe(1);
  });
  it('our flag back: the recovery comes back to the escort, a few at a time', () => {
    const f = new Field(32);
    f.carry('blue', 180), f.carry('red', 70);
    f.run(60);
    Object.assign(f.flags[0]!, { state: FLAG_HOME, carrier: null, pos: { ...f.flags[0]!.base } });
    f.run(13);
    expect(f.of('red', 'recover').length).toBeGreaterThan(4);
    f.run(TICK_RATE * 5);
    expect(f.of('red', 'recover').length).toBe(0);
    expect(f.crowd('red')).toBeLessThanOrEqual(8);
  });
  it('the carrier falls: the guards take the flag up again, the others keep out of the heap; a fallen guard is replaced', () => {
    const f = new Field(32);
    const c = f.carry('blue', 180);
    f.run(60);
    const g = f.of('red', 'guard')[0]!;
    g.alive = false;
    f.run(12);
    expect(f.of('red', 'guard').length).toBe(3);
    c.alive = false;
    Object.assign(f.flags[1]!, { state: FLAG_DROPPED, carrier: null });
    for (const x of f.of('red')) x.move.pos = { ...f.goal(x).pos };
    f.run(12);
    const at = f.of('red').filter((x) => dist(f.goal(x).pos, f.flags[1]!.pos) < 1).length;
    expect(at).toBeGreaterThanOrEqual(3);
    expect(at).toBeLessThanOrEqual(8);
  });
  it('a fight goes first: near its place a bot is free to take cover and follow up; far from it, or with nobody about, it goes there', () => {
    const f = new Field(32);
    f.carry('blue', 180);
    f.run(30);
    const at = (part: string) => f.of('red', part)[0]!;
    for (const part of ['van', 'flank', 'rear']) {
      const c = at(part);
      const spot = f.goal(c).pos;
      c.move.pos = { x: spot.x + 10, y: 0, z: spot.z };
      expect(f.goal(c).push, part).toBe(true);
      (c.bot as unknown as { target: number }).target = 40;
      expect(f.goal(c).push, part).toBe(false);
      c.move.pos = { x: spot.x + 60, y: 0, z: spot.z };
      expect(f.goal(c).push, part).toBe(true);
    }
    // (The guards stay with the carrier.)
    const g = at('guard');
    (g.bot as unknown as { target: number }).target = 40;
    expect(f.goal(g).push).toBe(true);
  });
  it('a fallen rear guard\'s place is filled by one near by, not by whoever comes back from the spawn; the others keep their parts', () => {
    const f = new Field(32);
    f.carry('blue', 180);
    f.run(TICK_RATE * 6);
    for (const x of f.of('red')) if (f.plan.partOf(x.slot)) x.move.pos = { ...f.goal(x).pos };
    const was = new Map(f.of('red').map((c) => [c.slot, f.plan.partOf(c.slot)]));
    const gone = f.of('red', 'rear')[0]!;
    gone.alive = false;
    f.run(6);
    gone.alive = true;
    gone.move.pos = { x: 1, y: 0, z: 0 };
    f.run(TICK_RATE * 2);
    expect(f.plan.partOf(gone.slot)).toBe('van');
    const moved = f.of('red').filter((c) => c !== gone && f.plan.partOf(c.slot) !== was.get(c.slot));
    // (With one fewer for a moment the shares shift by one, too.)
    expect(moved.length).toBeLessThanOrEqual(2);
    expect(f.of('red', 'rear').length).toBe([...was.values()].filter((p) => p === 'rear').length);
  });
  it('a place behind a wall, in water or over a drop is given up for the way itself', () => {
    const f = new Field(32);
    // No way to anything more than 5 m off the straight line.
    f.plan.parts = new CtfParts((a, b) => (Math.abs(b.z) > 5 ? null : [{ ...a }, { ...b }]), (p) => (p.z < -12 ? null : { ...p }));
    f.carry('blue', 180);
    f.run(30);
    for (const c of f.of('red')) if (f.plan.partOf(c.slot) && f.plan.partOf(c.slot) !== 'recover') expect(Math.abs(f.goal(c).pos.z), f.plan.partOf(c.slot)!).toBeLessThanOrEqual(8);
  });
  it('the way home is searched once every couple of seconds per flag, a side place at most when it moves on', () => {
    const f = new Field(32);
    f.carry('blue', 180), f.carry('red', 70);
    f.routes = 0;
    f.run(TICK_RATE * 10);
    // (Nobody moves here, so no place moves on: the ways, and each side place once.)
    expect(f.routes).toBeLessThanOrEqual(12 + 2 * 16);
  });
  it('a person carries: the bots share out round them, and a person is never given a part', () => {
    const f = new Field(32);
    const p = bot(99, 'red', { x: 180, y: 0, z: 0 }, 'human');
    f.everyone.push(p);
    f.run(1);
    Object.assign(f.flags[1]!, { state: FLAG_CARRIED, carrier: 99, pos: { ...p.move.pos } });
    f.run(30);
    expect(f.of('red', 'guard').length).toBe(3);
    expect(f.plan.partOf(99)).toBeNull();
  });
});

describe('what stays as it was', () => {
  it('4 v 4 and 6 v 6: no parts, the same goals as without them', () => {
    for (const n of [4, 6]) {
      const a = new Field(n);
      const b = new Field(n, false);
      for (const f of [a, b]) f.carry('blue', 180), f.carry('red', 70), f.run(60);
      expect(a.plan.partOf(a.everyone[0]!.slot)).toBeNull();
      expect(a.everyone.map((c) => a.goal(c))).toEqual(b.everyone.map((c) => b.goal(c)));
    }
  });
});

describe('in a match', () => {
  beforeAll(() => Promise.all([initPhysics(), initNavigation()]));
  const start = (id: string, mode: 'core.ctf' | 'core.forts', sizes: number[]) => {
    const r = loadMap(readFileSync(new URL(`../../../maps/${id}.json`, import.meta.url), 'utf8'));
    if (!r.ok) throw new Error(id);
    const match = new Match(r.map, { ...rulesForMode(r.map, mode), scoreLimit: 0, timeLimitSeconds: 0, teamSizes: sizes }, 1);
    for (let i = 0; i < sizes[0]! + sizes[1]!; i++) match.addBot(`bot${i}`, CORE_BOT_PROFILES[i % CORE_BOT_PROFILES.length]!, BOT_DIFFICULTIES.normal, true);
    return match;
  };

  it('Fort Wars, which has a Capture the Flag inside, keeps its bots as they are', () => {
    const forts = start('bunker_cross', 'core.forts', [4, 4]);
    expect((forts.mode as unknown as { ctf: CtfMode }).ctf.botPlan.parts).toBeNull();
    forts.destroy();
    const ctf = start('bunker_cross', 'core.ctf', [4, 4]);
    expect((ctf.mode as CtfMode).botPlan.parts).not.toBeNull();
    ctf.destroy();
  });

  // (Measured without the enemy, and with the attackers standing at the flag as it is taken. In a fight the crowd says little
  // about the plan: from seed to seed it was 0.5 to 1.25 of the one without it. This way: 0.25 to 0.36 on seeds 1 to 12, 7 to
  // 10 bots with the plan and 28 to 29 without. docs/bots/2026-12-29-escort-measure.)
  it('St. Jasper\'s, a side of 32 takes the flag as a crowd at its base: ten seconds on it is spread along the way, not one heap', () => {
    const crowdAfter = (parts: boolean): number => {
      const match = start('st_johns', 'core.ctf', [32, 32]);
      const mode = match.mode as CtfMode;
      if (!parts) mode.botPlan.parts = null;
      const [own, enemy] = mode.flags as [FlagRt, FlagRt];
      for (let i = 0; i < TICK_RATE * 2; i++) match.step();
      const side = () => match.combatants().filter((c) => c.alive && c.faction !== enemy.team);
      const attackers = side().filter((c) => mode.botPlan.roles.get(c.slot) === 'attack');
      const far = dist(own.base, enemy.base);
      const [ux, uz] = [(own.base.x - enemy.base.x) / far, (own.base.z - enemy.base.z) / far];
      attackers.forEach((c, i) => {
        const [along, across] = [3 + (i % 6) * 2.5, (Math.floor(i / 6) - 2) * 2.5];
        const p = match.nav!.closestPoint({ x: enemy.base.x + ux * along - uz * across, y: enemy.base.y, z: enemy.base.z + uz * along + ux * across }, { x: 6, y: 4, z: 6 })!;
        c.move = { ...c.move, pos: { x: p.x, y: p.y + 0.05, z: p.z }, velY: 0, grounded: true };
      });
      const who = attackers.sort((a, b) => dist(a.move.pos, enemy.base) - dist(b.move.pos, enemy.base))[4]!;
      (mode as unknown as { take(f: FlagRt, c: Combatant): void }).take(enemy, who);
      for (const c of match.combatants()) if (c.faction === enemy.team) match.remove(c.slot);
      let sum = 0;
      let n = 0;
      for (let i = 0; i < TICK_RATE * 20 && enemy.state === FLAG_CARRIED; i++) {
        match.step();
        if (i < TICK_RATE * 6 || i % 30) continue;
        const ps = side().map((c) => c.move.pos);
        sum += Math.max(...ps.map((p) => ps.filter((q) => dist(p, q) < 10).length));
        n++;
      }
      match.destroy();
      // (The whole time it was carried, or nothing was shown.)
      expect(n).toBeGreaterThan(20);
      return sum / n;
    };
    const old = crowdAfter(false);
    const now = crowdAfter(true);
    console.log('largest crowd', old.toFixed(1), '->', now.toFixed(1));
    expect(now).toBeLessThan(old * 0.75);
  }, 300_000);
});
