import { describe, expect, it } from 'vitest';
import { CORE_BOT_PROFILES, FLAG_CARRIED, FLAG_HOME, TICK_RATE, type Vec3 } from '../src/index.ts';
import { CtfBotPlan, ctfBotAwareness, ctfBotGoal, ctfRunSize } from '../src/sim/modes/ctfBots.ts';
import type { FlagRt } from '../src/sim/modes/ctf.ts';
import type { Combatant } from '../src/sim/match.ts';

/**
 * Capture the Flag run groups (mode review fix 3, docs/bots/2026-12-12-mode-fixes2-ctf.md): a few attackers of a side
 * run for the enemy flag, noticing only what is in their way, and a fresh group goes when the side hasn't had the
 * enemy flag for a minute. The plan is worked out from the combatants alone, so these tests hand it plain ones.
 */

/** A plain soldier's profile (no tags), or one tagged `tag`. */
const profile = (tag: string | null) => ({ ...CORE_BOT_PROFILES[0]!, tags: tag ? [tag] : [] });

function bot(slot: number, faction: string, pos: Vec3, tag: string | null = null): Combatant {
  return { slot, faction, kind: 'bot', alive: true, move: { pos: { ...pos } }, bot: { profile: profile(tag) } } as unknown as Combatant;
}

function flag(team: string, base: Vec3): FlagRt {
  return { team, base, pos: { ...base }, state: FLAG_HOME, carrier: null, returnAt: 0, savedJet: null } as FlagRt;
}

/** Two sides of `n` bots each, red's base at x 0 and blue's at x 200; each side's bots spread toward the middle. */
function sides(n: number): { everyone: Combatant[]; flags: FlagRt[] } {
  const everyone: Combatant[] = [];
  for (let i = 0; i < n; i++) everyone.push(bot(i, 'red', { x: 5 + i * 10, y: 0, z: 0 }));
  for (let i = 0; i < n; i++) everyone.push(bot(n + i, 'blue', { x: 195 - i * 10, y: 0, z: 0 }));
  return { everyone, flags: [flag('red', { x: 0, y: 0, z: 0 }), flag('blue', { x: 200, y: 0, z: 0 })] };
}

describe('CTF run groups', () => {
  it('3 go on a run, 4 on a team of 12 or more, never more than the attackers', () => {
    expect(ctfRunSize(6, 4)).toBe(3);
    expect(ctfRunSize(8, 6)).toBe(3);
    expect(ctfRunSize(12, 9)).toBe(4);
    expect(ctfRunSize(16, 13)).toBe(4);
    expect(ctfRunSize(3, 2)).toBe(2);
  });

  it('a group goes at once: the attackers nearest the enemy flag, none of the defenders', () => {
    const { everyone, flags } = sides(8);
    const plan = new CtfBotPlan();
    plan.update(0, everyone, flags);
    for (const team of ['red', 'blue']) {
      const run = plan.runs.get(team)!;
      expect(run.members.size).toBe(3);
      for (const s of run.members) expect(plan.roles.get(s)).toBe('attack');
      // The nearest attackers to the enemy flag (red's toward x 200: the highest x).
      const attackers = everyone.filter((c) => c.faction === team && plan.roles.get(c.slot) === 'attack');
      const enemyBase = team === 'red' ? 200 : 0;
      attackers.sort((a, b) => Math.abs(a.move.pos.x - enemyBase) - Math.abs(b.move.pos.x - enemyBase));
      expect([...run.members].sort()).toEqual(attackers.slice(0, 3).map((c) => c.slot).sort());
    }
    expect(plan.runsSent.get('red')).toBe(1);
  });

  it('campers and snipers go last', () => {
    const { everyone, flags } = sides(8);
    // Red's furthest-forward bots are a camper and a sniper: they aren't picked for the run while others can go.
    const fwd = everyone.filter((c) => c.faction === 'red').sort((a, b) => b.move.pos.x - a.move.pos.x);
    fwd[0]!.bot!.profile.tags = ['SNIPER'];
    fwd[1]!.bot!.profile.tags = ['CAMPER'];
    const plan = new CtfBotPlan();
    plan.update(0, everyone, flags);
    const run = plan.runs.get('red')!;
    expect(run.members.size).toBe(3);
    for (const c of fwd.slice(0, 2)) if (plan.roles.get(c.slot) === 'attack') expect(run.members.has(c.slot)).toBe(false);
  });

  it('a member runs for the enemy flag and notices only what is in its way; the others attack as before', () => {
    const { everyone, flags } = sides(8);
    const plan = new CtfBotPlan();
    plan.update(0, everyone, flags);
    const run = plan.runs.get('red')!;
    const member = everyone.find((c) => run.members.has(c.slot))!;
    const other = everyone.find((c) => c.faction === 'red' && plan.roles.get(c.slot) === 'attack' && !run.members.has(c.slot))!;
    expect(plan.role(member)).toBe('run');
    expect(ctfBotGoal(member, flags, plan)).toMatchObject({ pos: { x: 200 }, run: true, push: true, detour: 0, lane: -1 });
    expect(ctfBotAwareness(member, flags, plan)).toBe(20);
    expect(plan.role(other)).toBe('attack');
    expect(ctfBotGoal(other, flags, plan)!.run).toBeUndefined();
    expect(ctfBotAwareness(other, flags, plan)).toBe(Infinity);
  });

  it('a member that dies leaves the group; a fresh group goes after a minute without the enemy flag', () => {
    const { everyone, flags } = sides(8);
    const plan = new CtfBotPlan();
    plan.update(0, everyone, flags);
    const first = [...plan.runs.get('red')!.members];
    const dead = everyone.find((c) => c.slot === first[0])!;
    dead.alive = false;
    plan.update(6, everyone, flags);
    expect(plan.runs.get('red')!.members.has(dead.slot)).toBe(false);
    expect(plan.runs.get('red')!.members.size).toBe(2);
    // Still the same group just short of the minute...
    plan.update(60 * TICK_RATE - 6, everyone, flags);
    expect(plan.runsSent.get('red')).toBe(1);
    // ...and a fresh one at it.
    plan.update(60 * TICK_RATE, everyone, flags);
    expect(plan.runsSent.get('red')).toBe(2);
    expect(plan.runs.get('red')!.members.size).toBe(3);
  });

  it('the group ends when its side takes the flag, and the minute counts from the end of the carry', () => {
    const { everyone, flags } = sides(8);
    const plan = new CtfBotPlan();
    plan.update(0, everyone, flags);
    const member = everyone.find((c) => plan.runs.get('red')!.members.has(c.slot))!;
    const blue = flags[1]!;
    blue.state = FLAG_CARRIED;
    blue.carrier = member.slot;
    plan.update(30 * TICK_RATE, everyone, flags);
    expect(plan.runs.has('red')).toBe(false);
    expect(plan.role(member)).toBe('attack');
    // Still carried at 50 s, then captured: no group until 110 s.
    plan.update(50 * TICK_RATE, everyone, flags);
    blue.state = FLAG_HOME;
    blue.carrier = null;
    plan.update(51 * TICK_RATE, everyone, flags);
    expect(plan.runs.has('red')).toBe(false);
    plan.update(109 * TICK_RATE, everyone, flags);
    expect(plan.runs.has('red')).toBe(false);
    plan.update(110 * TICK_RATE, everyone, flags);
    expect(plan.runs.get('red')!.members.size).toBe(3);
    expect(plan.runsSent.get('red')).toBe(2);
  });

  it('each group takes a lane, left then right; a member far ahead of the rest waits for them, but not near the flag', () => {
    const { everyone, flags } = sides(8);
    const plan = new CtfBotPlan();
    plan.update(0, everyone, flags);
    expect(plan.runs.get('red')!.lane).toBe(-1);
    plan.update(60 * TICK_RATE, everyone, flags);
    expect(plan.runs.get('red')!.lane).toBe(1);
    // Red's group spread over 20 m (x 55, 65, 75): its leader, 20 m ahead of the rearmost, holds where it is.
    const members = everyone.filter((c) => plan.runs.get('red')!.members.has(c.slot)).sort((a, b) => b.move.pos.x - a.move.pos.x);
    expect(members.map((c) => c.move.pos.x)).toEqual([75, 65, 55]);
    plan.update(60 * TICK_RATE + 6, everyone, flags);
    const lead = members[0]!;
    expect(ctfBotGoal(lead, flags, plan)).toMatchObject({ pos: { x: 75 }, radius: 3 });
    expect(ctfBotGoal(members[1]!, flags, plan)!.run).toBe(true);
    // The rest catch up: it goes on.
    for (const c of members.slice(1)) c.move.pos.x = 70;
    plan.update(60 * TICK_RATE + 12, everyone, flags);
    expect(ctfBotGoal(lead, flags, plan)!.run).toBe(true);
    // Within 25 m of the flag nobody waits.
    lead.move.pos.x = 180;
    for (const c of members.slice(1)) c.move.pos.x = 100;
    plan.update(60 * TICK_RATE + 18, everyone, flags);
    expect(ctfBotGoal(lead, flags, plan)!.run).toBe(true);
  });
});
