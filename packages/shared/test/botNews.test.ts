// Bot review 2026-12-11, fix 3: shared news reaches each bot after a short delay of its own (docs/bots/2026-12-11-review.md);
// its own fights don't wait.
import { beforeAll, describe, expect, it } from 'vitest';
import { BOT_DIFFICULTIES, CORE_BOT_PROFILES, TICK_RATE, initPhysics, type BotDifficulty, type Vec3 } from '../src/index.ts';
import { BotBrain, CalloutBoard, initNavigation } from '../src/match.ts';

beforeAll(() => Promise.all([initPhysics(), initNavigation()]));

type Any = any; // eslint-disable-line @typescript-eslint/no-explicit-any
const at = (x: number, z: number): Vec3 => ({ x, y: 0, z });
const mean = (a: number[]) => a.reduce((s, x) => s + x, 0) / a.length;
const brain = (slot: number, tier: BotDifficulty['id'] = 'normal', profile = CORE_BOT_PROFILES[slot % 4]!) => new BotBrain(slot, profile, BOT_DIFFICULTIES[tier], 42) as Any;

/** How long (s) a director alert at tick 1000 takes to reach the bot (its lastSeen set). */
function alertDelay(b: Any): number {
  b.alert(at(30, 0), 1000);
  expect(b.lastSeen).toBeNull();
  for (let t = 1000; t < 1000 + TICK_RATE * 2; t++) {
    b.takeNews(t);
    if (b.lastSeen) return (t - 1000) / TICK_RATE;
  }
  return Infinity;
}

describe('shared news reaches each bot after its own delay (fix 3)', () => {
  it('a director alert: 0.15-1 s, spread across a squad, quicker for better bots, never when it already has a target', () => {
    const byTier = (tier: BotDifficulty['id']) => Array.from({ length: 40 }, (_, i) => alertDelay(brain(i + 1, tier)));
    for (const tier of ['easy', 'normal', 'hard'] as const) {
      const d = byTier(tier);
      expect(Math.min(...d)).toBeGreaterThanOrEqual(0.15 - 1e-9);
      expect(Math.max(...d)).toBeLessThanOrEqual(1);
      // Not one tick for the lot: forty bots take it in on many different ticks.
      expect(new Set(d).size).toBeGreaterThanOrEqual(12);
    }
    expect(mean(byTier('hard'))).toBeLessThan(mean(byTier('normal')));
    expect(mean(byTier('normal'))).toBeLessThan(mean(byTier('easy')));
    // Hard stays quick: on average under half a second.
    expect(mean(byTier('hard'))).toBeLessThan(0.5);
    // A bot in a fight of its own ignores it, as before.
    const busy = brain(3);
    busy.targetSlot = 9;
    busy.alert(at(30, 0), 1000);
    for (let t = 1000; t < 1000 + TICK_RATE * 2; t++) busy.takeNews(t);
    expect(busy.lastSeen).toBeNull();
  });

  it('on edge (a fight a moment ago), news comes in quicker', () => {
    const calm: number[] = [];
    const edgy: number[] = [];
    for (let i = 1; i <= 30; i++) {
      calm.push(alertDelay(brain(i)));
      const b = brain(i);
      b.lastTargetTick = 1000 - TICK_RATE;
      edgy.push(alertDelay(b));
    }
    expect(mean(edgy)).toBeLessThan(mean(calm) * 0.7);
  });

  it('a squad’s new goal reaches a member after its delay, the time kept if the goal moves again meanwhile', () => {
    const b = brain(4);
    expect(b.squadNewsDue(500, at(50, 0))).toBe(false);
    const due = b.squadNews.at;
    expect(due - 500).toBeGreaterThanOrEqual(Math.round(TICK_RATE * 0.15));
    expect(due - 500).toBeLessThanOrEqual(TICK_RATE);
    expect(b.squadNewsDue(due - 1, at(80, 0))).toBe(false);
    expect(b.squadNews.at).toBe(due);
    expect(b.squadNews.goal.x).toBe(80);
    expect(b.squadNewsDue(due, at(80, 0))).toBe(true);
  });

  it('a shot heard far off waits its delay, one close by is taken at once, and a fight four teammates are in is left to them, at any match size', () => {
    const view = (b: Any, tick: number, noise: Vec3, allies: Vec3[] = []) => ({
      tick,
      self: { slot: b.slot, pos: at(0, 0), yaw: 0, alive: true },
      others: [],
      noises: [{ pos: noise, tick, range: 45, by: -1 }],
      allies: [{ slot: b.slot, pos: at(0, 0), alive: true }, ...allies.map((p, i) => ({ slot: 100 + i, pos: p, alive: true }))],
      crowded: false,
      nav: { closestPoint: (p: Vec3) => ({ ...p }) },
      // (An open field: every sound has a clear line; bots/notice.ts THROUGH_GLASS checks one heard far off.)
      physics: { lineOfSight: () => true },
    });
    // Far (30 m): not yet; later, yes.
    const far = brain(5);
    far.perceiveNow(view(far, 1000, at(30, 0)));
    expect(far.heard).toBeNull();
    expect(far.heardNews).not.toBeNull();
    const due = far.heardNews.at;
    expect(due).toBeGreaterThan(1000);
    far.takeNews(due);
    expect(far.heard).not.toBeNull();
    expect(far.heard.tick).toBe(1000);
    // Close (8 m): at once.
    const near = brain(6);
    near.perceiveNow(view(near, 1000, at(8, 0)));
    expect(near.heard).not.toBeNull();
    // A small match (not crowded): four teammates already at the far fight, so it stays out of it.
    const left = brain(7);
    left.perceiveNow(view(left, 1000, at(40, 0), [at(38, 2), at(41, -3), at(42, 1), at(39, 0)]));
    expect(left.heard).toBeNull();
    expect(left.heardNews).toBeNull();
  });

  it('a teammate’s callout comes in after the reader’s delay (the board reads up to a tick)', () => {
    const board = new CalloutBoard();
    board.post(1, 7, at(0, 0), 100);
    board.post(2, 8, at(0, 0), 140);
    const got: number[] = [];
    board.read(50, at(5, 0), 45, 3, (c) => got.push(c.slot), 120);
    expect(got).toEqual([7]);
  });

  it('its own fight doesn’t wait: an enemy just seen changes its plans once it has reacted, at once when a threat', () => {
    const b = brain(8);
    const self = { slot: 8, pos: at(0, 0), yaw: 0, alive: true };
    // Seen at tick 1000, reacting at 1020.
    b.visibleSince.set(9, 1000);
    b.reactAt.set(9, 1020);
    const enemy = (pos: Vec3, yaw: number) => ({ slot: 9, pos, yaw, alive: true });
    const away = enemy(at(30, 0), Math.PI / 2);
    expect(b.takenIn({ tick: 1005, self }, away, false)).toBe(false);
    expect(b.takenIn({ tick: 1020, self }, away, false)).toBe(true);
    // Shot at or hurt lately: at once.
    expect(b.takenIn({ tick: 1005, self }, away, true)).toBe(true);
    // Close: at once.
    expect(b.takenIn({ tick: 1005, self }, enemy(at(8, 0), Math.PI / 2), false)).toBe(true);
    // Looking its way (yaw toward the bot: from +x, facing -x): at once.
    expect(b.takenIn({ tick: 1005, self }, enemy(at(30, 0), -Math.PI / 2), false)).toBe(true);
  });
});
