import { readFileSync } from 'node:fs';
import { beforeAll, describe, expect, it } from 'vitest';
import { BOT_DIFFICULTIES, CORE_BOT_PROFILES, DEFAULT_RULES, TICK_RATE, initPhysics, loadMap, type MapDocument, type MatchRules, type Vec3 } from '../src/index.ts';
import { Match, initNavigation, type Combatant } from '../src/match.ts';

beforeAll(() => Promise.all([initPhysics(), initNavigation()]));

/**
 * Bots on jump pads (docs/BOTS.md, "Jump pads"): once a pad throws a bot, it lets the pad carry it (no steering back
 * toward its route's corner behind it, which put Void Yard's bots in the void: 223 of 342 fall-outs in 4 matches), and
 * if it comes down off its route it plans again rather than walk on toward a corner across a gap (most of the other 112).
 */

type Any = any; // eslint-disable-line @typescript-eslint/no-explicit-any

/** Void Yard: a platform (x -15..15, z -17..6) over nothing; its floor pad at (-12, 0, 2) throws you onto the west island (-26.6, 4, 12.7). */
function voidYard(): MapDocument {
  const r = loadMap(readFileSync(new URL('../../../maps/void_yard.json', import.meta.url), 'utf8'));
  if (!r.ok) throw new Error(JSON.stringify(r.issues));
  return r.map;
}

function duel(seed: number) {
  const rules: MatchRules = { ...DEFAULT_RULES['core.tdm'], teamSizes: [2, 2], scoreLimit: 0, timeLimitSeconds: 0 };
  const match = new Match(voidYard(), rules, seed);
  const enemy = match.addHuman('enemy')!;
  const teams = (match as unknown as { teams: { id: string }[] }).teams.map((t) => t.id);
  const own = teams.find((t) => t !== enemy.faction)!;
  const bot = match.addBot('bot', { ...CORE_BOT_PROFILES[3]!, accuracy: 70, tacticalAwareness: 90, tags: [] }, BOT_DIFFICULTIES.normal, false, { team: own })!;
  return { match, enemy, bot };
}

const place = (c: Combatant, p: Vec3, yaw = 0) => {
  c.move = { ...c.move, pos: { ...p }, velY: 0, grounded: true };
  c.yaw = yaw;
};

let seq = 0;
/** Steps the match, the human standing still and unhurt; stops early on `until`. */
function run(match: Match, enemy: Combatant, ticks: number, until?: () => boolean): void {
  for (let t = 0; t < ticks; t++) {
    enemy.health = 100;
    match.queueInputs(enemy.slot, [{ seq: ++seq, forward: 0, right: 0, yaw: enemy.yaw, pitch: 0, buttons: 0 }]);
    match.step();
    if (until?.()) break;
  }
}

describe('a bot a jump pad throws', () => {
  it('lets the pad carry it: off the floor pad onto the island, an enemy on the platform behind it', () => {
    let landed = 0;
    for (const seed of [1, 2, 3, 4]) {
      const { match, enemy, bot } = duel(seed);
      place(enemy, { x: -2, y: 0, z: -8 }, Math.PI);
      // A step from the pad, walking onto it (its way to the enemy is the other way: once thrown, it wants back).
      place(bot, { x: -11.4, y: 0, z: 1.2 }, -2);
      let left = false;
      run(match, enemy, TICK_RATE * 6, () => {
        if (!bot.move.grounded) left = true;
        return !bot.alive || (left && bot.move.grounded);
      });
      if (left && bot.alive && bot.move.pos.y > 3) landed++;
    }
    expect(landed).toBe(4);
  });

  it('comes down off its route (back on the platform, its route already over the island): it plans again, not walks off', () => {
    for (const seed of [1, 2, 3, 4]) {
      const { match, enemy, bot } = duel(seed);
      place(enemy, { x: -27, y: 4, z: 15 }, Math.PI);
      const brain = (bot as Any).bot;
      // Where it means to go (its own goal: a route to it isn't asked for again while the goal stays put).
      place(bot, { x: -14, y: 0, z: 1.5 }, -2);
      run(match, enemy, 1);
      const goal = brain.goal ?? { x: -27, y: 4.1, z: 14 };
      // Steered back in a pad's flight, coming down by the pad's edge of the platform: its route's corners on the
      // island (passed over in the air) still ahead of it, the gap between.
      bot.move = { ...bot.move, pos: { x: -14, y: 0.4, z: 1.5 }, velY: -2, grounded: false };
      brain.path = [{ x: -12.4, y: 0.1, z: 2.4 }, { x: -24.5, y: 4.1, z: 10.5 }, { ...goal }];
      brain.pathIndex = 1;
      brain.goal = { ...goal };
      brain.lastPathTick = match.tick;
      brain.padFlight = { tick: match.tick - TICK_RATE };
      run(match, enemy, TICK_RATE, () => bot.move.grounded);
      // Its first steps on the ground: toward a corner on its own level (a route planned again from here), not the
      // island's across the gap (Void Yard's bots walked off toward it before the next decision changed their way).
      run(match, enemy, 2);
      const corner = brain.path[brain.pathIndex];
      expect(bot.move.pos.y).toBeLessThan(1);
      expect(corner && Math.abs(corner.y - bot.move.pos.y)).toBeLessThan(1.6);
      expect(brain.padReplans).toBe(1);
      run(match, enemy, TICK_RATE * 3, () => !bot.alive);
      expect(bot.alive).toBe(true);
    }
  });

  // A hop (or a step wide of it) over the pad its route goes by, never touching it: the pad's corner counted as passed,
  // and the next, across the void, was walked to (Void Yard: four of the five walk-offs left in twelve matches).
  it('hops over the pad of its route without touching it: back onto the pad, not on toward the landing across the gap', () => {
    for (const seed of [1, 2, 3, 4]) {
      const { match, enemy, bot } = duel(seed);
      place(enemy, { x: -27, y: 4, z: 15 }, Math.PI);
      const brain = (bot as Any).bot;
      place(bot, { x: -12.4, y: 0, z: -1.7 }, -0.8);
      run(match, enemy, 1);
      const goal = brain.goal ?? { x: -27, y: 4.1, z: 14 };
      bot.move = { ...bot.move, pos: { x: -12.6, y: 1, z: 2.3 }, velY: -2.7, grounded: false };
      brain.path = [{ x: -12.4, y: 0.1, z: -2.2 }, { x: -12.4, y: 0.1, z: 2 }, { x: -26.7, y: 4.1, z: 12.8 }, { ...goal }];
      brain.pathIndex = 1;
      brain.goal = { ...goal };
      brain.lastPathTick = match.tick;
      let skipped = false;
      run(match, enemy, TICK_RATE * 4, () => {
        const c = brain.path[brain.pathIndex];
        if (!brain.padFlight && bot.move.pos.y < 2 && c && c.x < -20) skipped = true;
        return !bot.alive;
      });
      expect({ seed, skipped, alive: bot.alive }).toEqual({ seed, skipped: false, alive: true });
    }
  });
});
