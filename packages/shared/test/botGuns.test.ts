// BOT-GUNS (lane B weapons, 2026-12-21; docs/core-feel/2026-12-21-bot-guns.md): weapons a bot holds and silently fails
// with in ordinary combat. Each test here fails on main 2cc7b6ece; they are the fixes' tests (no fix on this branch).
import { beforeAll, describe, expect, it } from 'vitest';
import { BOT_DIFFICULTIES, CORE_BOT_PROFILES, DEFAULT_RULES, TICK_RATE, createRng, getWeapon, initPhysics, weaponCode, type GameEvent, type MatchRules } from '../src/index.ts';
import { AimModel, type AimContext } from '../src/bots/aim.ts';
import { fireReach } from '../src/bots/weaponBands.ts';
import { Match, initNavigation } from '../src/match.ts';
import { trial, yard } from './botGunsHarness.ts';

beforeAll(() => Promise.all([initPhysics(), initNavigation()]));

type Any = any; // eslint-disable-line @typescript-eslint/no-explicit-any

/**
 * Semi-automatic melee weapons strike once per press of the trigger (sim: the semi latch). AimModel.trigger keeps a
 * melee trigger down the whole time the target is in reach (`def.kind === 'melee'`: pull = true), so the bot swings
 * once and then holds the trigger: one hit in 6 s at arm's length. The knife (automatic) is the control.
 */
const SEMI_MELEE = ['core.katana', 'core.spear', 'core.battle_axe', 'core.scimitar', 'core.gladius', 'core.baseball_bat', 'core.zulu_shield', 'core.gladiator_shield', 'core.space_shield', 'core.riot_shield'];

describe('a bot with a semi-automatic melee weapon', () => {
  it('the knife (automatic, the control) strikes again and again at arm\'s length', () => {
    expect(trial('core.knife', 1, undefined, 'open', 6).hits).toBeGreaterThanOrEqual(5);
  });

  it.each(SEMI_MELEE)('%s strikes more than once in 6 s at arm\'s length', (id) => {
    const def = getWeapon(id);
    expect(def.fireMode).toBe('semi');
    // Even the slowest (the Battle Axe, a strike every 0.8 s) has time for several.
    expect(trial(id, 1, undefined, 'open', 6).hits).toBeGreaterThanOrEqual(3);
  });

  it('lets go of the trigger between strikes (AimModel.trigger, a target in reach for 3 s)', () => {
    const def = getWeapon('core.katana');
    const aim = new AimModel(createRng(31), BOT_DIFFICULTIES.normal, { ...CORE_BOT_PROFILES[3]!, accuracy: 70 }, createRng(32));
    let presses = 0;
    let was = false;
    for (let t = 0; t < 3 * TICK_RATE; t++) {
      const ctx: AimContext = { tick: t, eye: { x: 0, y: 1.6, z: 0 }, speed: 0, airborne: false, stance: 0, steady: true, weapon: def, reach: fireReach(def) };
      const target = { slot: 1, pos: { x: 0, y: 0, z: 1.6 } };
      aim.track(ctx, target);
      const sol = aim.solve(ctx, target);
      const pull = aim.trigger(ctx, sol, sol.yaw, sol.pitch, true);
      if (pull && !was) presses++;
      was = pull;
    }
    expect(presses).toBeGreaterThanOrEqual(3);
  });
});

/**
 * Proximity Mines: the Breacher class spawns with 3, the Military set's grenade rack and the "Proximity Mines" pickup
 * (botValue 0.4: bots go for it) hand them out, and no bot code ever lays one (considerGrenade leaves 'mine' out and
 * nothing else plants it). The expectation here is the least a fix should do: an enemy closing in on it from 25 m,
 * over 20 s it puts at least one down.
 */
describe('a bot carrying Proximity Mines', () => {
  it('lays one when an enemy closes in on it', () => {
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
      bot.throwable = { kind: 'mine', count: 3 } as Any;
      bot.move = { ...bot.move, pos: { x: 8, y: 0, z: 8 }, velY: 0, grounded: true };
      bot.yaw = Math.PI / 2;
      let seq = 0;
      for (let t = 0; t < 20 * TICK_RATE; t++) {
        // Walks at it from 25 m at 2 m/s, stopping 3 m short; nobody dies.
        const x = Math.max(8 + 3, 8 + 25 - (2 * t) / TICK_RATE);
        enemy.move.pos.x = x;
        enemy.move.pos.z = 8;
        match.queueInputs(enemy.slot, [{ seq: ++seq, forward: 0, right: 0, yaw: -Math.PI / 2, pitch: 0, buttons: 0 }]);
        const ev = match.step() as GameEvent[];
        enemy.health = enemy.maxHealth;
        bot.health = bot.maxHealth;
        if (ev.some((e: Any) => e.s === bot.slot && (e.e === 'throw' || e.e === 'plant'))) laid++;
      }
      laid = Math.max(laid, 3 - (bot.throwable?.count ?? 0));
      match.destroy();
    }
    expect(laid).toBeGreaterThanOrEqual(1);
  });
});
