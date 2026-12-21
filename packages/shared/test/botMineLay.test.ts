// BOT-MINE-LAY groundwork (lane B weapons, 2026-12-21; QUEUE "GPT review requests", BOT-MINE-LAY;
// docs/core-feel/2026-12-21-bot-guns.md, FAIL 2). On proto/bot-mine-lay only: it never merges, and no fix is built
// until GPT's review answers (MASTER, 12-21: keep placement out of the candidates; measure wasted trips, escapes and
// self-blasts first). The mine case fails on main 180c00e28; the Inverter case is the control (same scene, passes).
import { beforeAll, describe, expect, it } from 'vitest';
import { BOT_DIFFICULTIES, CORE_BOT_PROFILES, DEFAULT_RULES, TICK_RATE, getWeapon, initPhysics, weaponCode, type GameEvent, type MatchRules } from '../src/index.ts';
import { Match, initNavigation } from '../src/match.ts';
import { yard } from './botGunsHarness.ts';

beforeAll(() => Promise.all([initPhysics(), initNavigation()]));

type Any = any; // eslint-disable-line @typescript-eslint/no-explicit-any

/**
 * A bot holding a pistol and 3 of a throwable, an enemy walking at it from 25 m at 2 m/s and stopping 3 m short
 * (nobody dies), 20 s, seeds 1-3: how many it puts down (a throw/plant event, or its count going down).
 */
function laidWhenChased(kind: 'mine' | 'inverter', count: number): number {
  let laid = 0;
  for (const seed of [1, 2, 3]) {
    const rules: MatchRules = { ...DEFAULT_RULES['core.tdm'], teamSizes: [1, 1], scoreLimit: 0, timeLimitSeconds: 0 };
    const match = new Match(yard(), rules, seed);
    const enemy = match.addHuman('enemy')!;
    const teams = (match as unknown as { teams: { id: string }[] }).teams.map((t) => t.id);
    const own = teams.find((t) => t !== enemy.faction)!;
    const bot = match.addBot('bot', { ...CORE_BOT_PROFILES[3]!, accuracy: 70, tacticalAwareness: 90, tags: [] }, BOT_DIFFICULTIES.normal, false, { team: own })!;
    const pistol = getWeapon('core.pistol');
    bot.weapons.clear();
    bot.weapons.set(weaponCode(pistol), { def: pistol, mag: pistol.magazine, reserve: pistol.reserveMax, alt: 0 } as Any);
    bot.current = weaponCode(pistol);
    bot.throwable = { kind, count } as Any;
    bot.move = { ...bot.move, pos: { x: 8, y: 0, z: 8 }, velY: 0, grounded: true };
    bot.yaw = Math.PI / 2;
    let seq = 0;
    let mine = 0;
    for (let t = 0; t < 20 * TICK_RATE; t++) {
      enemy.move.pos.x = Math.max(8 + 3, 8 + 25 - (2 * t) / TICK_RATE);
      enemy.move.pos.z = 8;
      match.queueInputs(enemy.slot, [{ seq: ++seq, forward: 0, right: 0, yaw: -Math.PI / 2, pitch: 0, buttons: 0 }]);
      const ev = match.step() as GameEvent[];
      enemy.health = enemy.maxHealth;
      bot.health = bot.maxHealth;
      if (ev.some((e: Any) => e.s === bot.slot && (e.e === 'throw' || e.e === 'plant'))) mine++;
    }
    laid += Math.max(mine, count - (bot.throwable?.count ?? 0));
    match.destroy();
  }
  return laid;
}

describe('a bot chased by an enemy closing in from 25 m', () => {
  it('with Gravity Inverters (the control: considerInverter drops one in its path) lays at least one', () => {
    expect(laidWhenChased('inverter', 2)).toBeGreaterThanOrEqual(1);
  });

  it('with Proximity Mines lays at least one (fails on main: no bot code lays a mine)', () => {
    expect(laidWhenChased('mine', 3)).toBeGreaterThanOrEqual(1);
  });
});
