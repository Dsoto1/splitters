// BOT-MELEE-SEMI (BOT-GUNS FAIL 1, lane B weapons, 2026-12-21; docs/core-feel/2026-12-21-bot-guns.md): a bot with a
// semi-automatic melee weapon lets go of the trigger between strikes, so it strikes again.
import { beforeAll, describe, expect, it } from 'vitest';
import { BOT_DIFFICULTIES, CORE_BOT_PROFILES, TICK_RATE, createRng, getWeapon, initPhysics } from '../src/index.ts';
import { AimModel, type AimContext } from '../src/bots/aim.ts';
import { fireReach } from '../src/bots/weaponBands.ts';
import { initNavigation } from '../src/match.ts';
import { trial } from './botGunsHarness.ts';

beforeAll(() => Promise.all([initPhysics(), initNavigation()]));

/**
 * Semi-automatic melee weapons strike once per press of the trigger (sim: the semi latch). AimModel.trigger keeps a
 * melee trigger down the whole time the target is in reach (`def.kind === 'melee'`: pull = true), so the bot swings
 * once and then held the trigger: one hit in 6 s at arm's length (main 2cc7b6ece). The knife (automatic) is the control.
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
