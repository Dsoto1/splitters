/** Bots with one life left to lose (BotWorldView.lastLife; docs/plans/last-man-standing.md, step 4). Without the flag every rule is as it was. */
import { describe, expect, it } from 'vitest';
import { BOT_DIFFICULTIES, CORE_BOT_PROFILES, TICK_RATE, type Vec3 } from '../src/index.ts';
import { BotBrain } from '../src/match.ts';
import { OPT_CHASE, OPTIONS, scoreChoices, type ChoiceInput } from '../src/bots/choices.ts';

type Any = any; // eslint-disable-line @typescript-eslint/no-explicit-any
const at = (x: number, z: number): Vec3 => ({ x, y: 0, z });
const base = CORE_BOT_PROFILES[0]!;
const plain = { ...base, selfPreservation: 50, tacticalAwareness: 60, aggression: 40, tags: [] };
const cautious = { ...plain, selfPreservation: 70 };
const berserk = { ...plain, selfPreservation: 5, aggression: 95, tags: ['BERSERKER'] };
const rifle = { def: { magazine: 30, kind: 'gun', botRange: [5, 60], view: {} }, mag: 30, reserve: 90 };
const brain = (profile: Any): Any => new BotBrain(1, profile, BOT_DIFFICULTIES.normal, 42);
/** Open ground with one wall along x = -6: what stands west of it is out of sight from the east. */
const world = {
  nav: { closestPoint: (p: Vec3) => ({ ...p, y: 0 }) },
  physics: { lineOfSight: (a: Vec3, b: Vec3) => a.x > -6 === b.x > -6 },
};
const view = (b: Any, health: number, lastLife: boolean, over: Any = {}): Any => {
  b.visibleSince.clear();
  for (let i = 0; i < 3; i++) b.visibleSince.set(50 + i, 70);
  return { tick: 100, self: { slot: 1, pos: at(0, 0), alive: true, health, armor: 0 }, allies: [], others: [], inventory: [rifle], held: 0, pickups: [], spawnPoints: [at(60, 0)], ...world, ...(lastLife ? { lastLife } : {}), ...over };
};
const enemy = { slot: 50, pos: at(20, 0), alive: true, health: 100, armor: 0 } as Any;

describe('one life', () => {
  it('counts as hurt sooner, never while nearly whole; a berserker does at last', () => {
    // 50 × 0.6 = 30 of 100; with one life 45.
    expect(brain(plain).hurt(view(brain(plain), 40, false))).toBe(false);
    expect(brain(plain).hurt(view(brain(plain), 40, true))).toBe(true);
    expect(brain(plain).hurt(view(brain(plain), 50, true))).toBe(false);
    const coward = { ...plain, selfPreservation: 95, tags: ['COWARD'] };
    expect(brain(coward).hurt(view(brain(coward), 75, true))).toBe(false);
    expect(brain(berserk).hurt(view(brain(berserk), 20, false))).toBe(false);
    expect(brain(berserk).hurt(view(brain(berserk), 20, true))).toBe(true);
    expect(brain(berserk).hurt(view(brain(berserk), 30, true))).toBe(false);
  });

  it('outnumbered and alone, a careful bot gets out of their sight, even on the hunt; without the flag it fights on', () => {
    const push = { pos: at(60, 0), radius: 2, push: true };
    for (const goal of [null, push]) {
      const before = brain(cautious);
      const v0 = view(before, 80, false);
      expect(before.backOff(v0, before.readFight(v0, enemy, false), enemy, goal)).toBe(false);
      const b = brain(cautious);
      const v = view(b, 80, true);
      expect(b.backOff(v, b.readFight(v, enemy, false), enemy, goal)).toBe(true);
      expect(b.retreatGoal.pos.x).toBeLessThan(-6);
    }
  });

  it('nowhere out of sight: it stands its ground', () => {
    const b = brain(cautious);
    const v = view(b, 80, true, { physics: { lineOfSight: () => true } });
    expect(b.backOff(v, b.readFight(v, enemy, false), enemy, null)).toBe(false);
  });

  it('looks for a way out at most once a second, four lines of sight at a time', () => {
    const b = brain(cautious);
    let rays = 0;
    const open = { physics: { lineOfSight: () => (rays++, true) } };
    for (let tick = 100; tick < 160; tick += 6) {
      const v = view(b, 80, true, { ...open, tick });
      b.backOff(v, b.readFight(v, enemy, false), enemy, null);
    }
    expect(rays).toBe(4);
    // A second on it looks at the next few places, and round again after them.
    for (let tick = 160; tick < 460; tick += 6) {
      const v = view(b, 80, true, { ...open, tick });
      b.backOff(v, b.readFight(v, enemy, false), enemy, null);
    }
    expect(rays).toBeLessThanOrEqual(24);
    expect(rays).toBeGreaterThan(12);
  });

  it('hurt with no health about, it runs out of sight, not to the far spawn point through the enemy', () => {
    const b = brain(plain);
    expect(b.refuge(view(b, 30, false), enemy.pos).x).toBe(60);
    const c = brain(plain);
    expect(c.refuge(view(c, 30, true), enemy.pos).x).toBeLessThan(-6);
  });

  it('an aggressive bot goes on after someone it wounded for longer; not once hurt itself, nor a calm one', () => {
    const sc = new Float32Array(OPTIONS);
    const chase = (over: Partial<ChoiceInput>, aggression = 80): number => {
      scoreChoices({ me: at(0, 0), goal: null, profile: { ...plain, aggression, pursuitPersistence: 40 }, hurt: false, lowAmmo: false, cover: false, retreating: false, pickup: -Infinity, post: -Infinity, lost: { pos: at(15, 0), age: 5 }, noise: null, posted: false, ...over }, sc);
      return sc[OPT_CHASE]!;
    };
    // Its persistence alone: 3.8 s.
    expect(chase({})).toBe(-Infinity);
    expect(chase({ wounded: true })).toBeGreaterThan(0);
    expect(chase({ wounded: true }, 40)).toBe(-Infinity);
    expect(chase({ wounded: true, hurt: true })).toBe(-Infinity);
    expect(chase({ wounded: true, lost: { pos: at(15, 0), age: 9 } })).toBe(-Infinity);
  });

  it('it knows its lost enemy was nearly down only with one life', () => {
    expect(TICK_RATE).toBe(60);
    for (const [lastLife, health, wounded] of [[true, 30, true], [true, 90, false], [false, 30, false]] as const) {
      const b = brain(plain);
      b.noteLost(view(b, 100, lastLife), { ...enemy, health });
      expect(b.lostWounded).toBe(wounded);
    }
  });
});
