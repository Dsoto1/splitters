// Bot review 2026-12-11, fix 10: bots that read the fight themselves (docs/bots/2026-12-11-fixes3.md, section 1).
import { describe, expect, it } from 'vitest';
import { BOT_DIFFICULTIES, CORE_BOT_PROFILES, TICK_RATE, type Vec3 } from '../src/index.ts';
import { BOT_SWITCHES, BotBrain } from '../src/match.ts';

type Any = any; // eslint-disable-line @typescript-eslint/no-explicit-any
const at = (x: number, z: number): Vec3 => ({ x, y: 0, z });
const base = CORE_BOT_PROFILES[0]!;
const cautious = { ...base, selfPreservation: 70, tacticalAwareness: 60, aggression: 40, teamLoyalty: 60, tags: [] };
const bold = { ...base, selfPreservation: 20, tacticalAwareness: 30, aggression: 80, teamLoyalty: 60, tags: [] };
const rifle = { def: { magazine: 30, kind: 'gun', botRange: [5, 60], view: {} }, mag: 30, reserve: 90 };

function brain(profile: Any = cautious): Any {
  return new BotBrain(1, profile, BOT_DIFFICULTIES.normal, 42);
}

/** A bot at the origin, `health`, its teammates at `allies` (slots 10+), enemies `seen` in its sight list. */
function setup(b: Any, tick: number, allies: Vec3[], seen: number, health = 100, over: Any = {}): Any {
  b.visibleSince.clear();
  for (let i = 0; i < seen; i++) b.visibleSince.set(50 + i, tick - 30);
  return {
    tick,
    self: { slot: 1, pos: at(0, 0), alive: true, health },
    allies: allies.map((pos, i) => ({ slot: 10 + i, pos, alive: true })),
    others: [],
    inventory: [rifle],
    held: 0,
    ...over,
  };
}

const enemy = { slot: 50, pos: at(30, 0), alive: true } as Any;

describe('the fight read (fix 10)', () => {
  it('counts only in a fight: enemies in sight, teammates within 20 m, and the odds', () => {
    const b = brain();
    expect(b.readFight(setup(b, 100, [at(5, 0)], 2), undefined, false)).toBeNull();
    const r = b.readFight(setup(b, 100, [at(5, 0), at(15, 3), at(40, 0)], 2), enemy, false);
    expect(r.near).toBe(2);
    expect(r.enemies).toBe(2);
    expect(r.odds).toBeCloseTo(1.5);
    // Shot at by someone unseen: one enemy.
    // Just out of sight of its target and shot at by someone unseen: one enemy.
    b.lastTargetTick = 100;
    expect(b.readFight(setup(b, 106, [], 0), undefined, true).enemies).toBe(1);
  });

  it('counts a teammate who fell close by, for a while', () => {
    const b = brain();
    b.readFight(setup(b, 100, [at(5, 0), at(10, 0)], 1), enemy, false);
    // The second teammate is gone (dead): one lost; the odds fall.
    const v = setup(b, 106, [at(5, 0)], 1);
    v.fallen = (s: number) => s === 11;
    const r = b.readFight(v, enemy, false);
    expect(r.lost).toBe(1);
    expect(r.odds).toBeCloseTo(2 / 1.5);
    // Eight seconds on, it no longer counts.
    const later = setup(b, 106 + TICK_RATE * 9, [at(5, 0)], 1);
    later.fallen = () => false;
    expect(b.readFight(later, enemy, false).lost).toBe(0);
  });

  it('outnumbered, a cautious bot backs off toward a teammate on its side of the fight; a bold one fights on', () => {
    const b = brain();
    // Three enemies, alone but for a teammate 25 m behind it (away from the enemy): odds 1 / 3.
    const v = setup(b, 100, [at(-25, 0)], 3, 80);
    const r = b.readFight(v, enemy, false);
    expect(b.backOff(v, r, enemy, null)).toBe(true);
    expect(b.retreatGoal.pos.x).toBe(-25);
    // ...and keeps backing off a moment even as the count flickers.
    expect(b.backOff(setup(b, 112, [at(-25, 0)], 1, 80), null, enemy, null)).toBe(true);
    const bb = brain(bold);
    const vb = setup(bb, 100, [at(-25, 0)], 3, 80);
    expect(bb.backOff(vb, bb.readFight(vb, enemy, false), enemy, null)).toBe(false);
  });

  it('does not back off untouched, without a teammate to go to, on its way to an objective, or at fair odds', () => {
    const fresh = brain();
    const v1 = setup(fresh, 100, [at(-25, 0)], 3, 100);
    expect(fresh.backOff(v1, fresh.readFight(v1, enemy, false), enemy, null)).toBe(false);
    const alone = brain();
    // The only teammate is beyond the enemy.
    const v2 = setup(alone, 100, [at(45, 0)], 3, 80);
    expect(alone.backOff(v2, alone.readFight(v2, enemy, false), enemy, null)).toBe(false);
    const pusher = brain();
    const v3 = setup(pusher, 100, [at(-25, 0)], 3, 80);
    expect(pusher.backOff(v3, pusher.readFight(v3, enemy, false), enemy, { pos: at(60, 0), radius: 1, push: true })).toBe(false);
    const fair = brain();
    const v4 = setup(fair, 100, [at(-15, 0), at(5, 5)], 2, 80);
    expect(fair.backOff(v4, fair.readFight(v4, enemy, false), enemy, null)).toBe(false);
  });

  it('hurt, with backup (two to one), it stands; a coward or a badly hurt bot does not', () => {
    const b = brain();
    const v = setup(b, 100, [at(5, 0), at(8, 2)], 1, 45);
    expect(b.backedUp(v, b.readFight(v, enemy, false))).toBe(true);
    const low = setup(b, 106, [at(5, 0), at(8, 2)], 1, 20);
    expect(b.backedUp(low, b.readFight(low, enemy, false))).toBe(false);
    const c = brain({ ...cautious, tags: ['COWARD'] });
    const vc = setup(c, 100, [at(5, 0), at(8, 2)], 1, 45);
    expect(c.backedUp(vc, c.readFight(vc, enemy, false))).toBe(false);
    const even = setup(b, 112, [at(5, 0)], 1, 45);
    expect(b.backedUp(even, b.readFight(even, enemy, false))).toBe(false);
  });

  it('flankers by trait: tactical and loose, or a lone wolf', () => {
    expect(brain({ ...base, tacticalAwareness: 70, teamLoyalty: 40, tags: [] }).flanker).toBe(true);
    expect(brain({ ...base, tacticalAwareness: 70, teamLoyalty: 80, tags: [] }).flanker).toBe(false);
    expect(brain({ ...base, tacticalAwareness: 20, teamLoyalty: 20, tags: ['LONE_WOLF'] }).flanker).toBe(true);
    expect(brain({ ...base, tacticalAwareness: 40, teamLoyalty: 40, tags: [] }).flanker).toBe(false);
  });

  it('switches off for measuring (BOT_OFF=fightRead)', () => {
    const b = brain();
    BOT_SWITCHES.fightRead = false;
    try {
      expect(b.readFight(setup(b, 100, [at(5, 0)], 3, 50), enemy, false)).toBeNull();
    } finally {
      BOT_SWITCHES.fightRead = true;
    }
  });
});
