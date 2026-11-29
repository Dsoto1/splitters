import { beforeAll, describe, expect, it } from 'vitest';
import { BOT_DIFFICULTIES, CORE_BOT_PROFILES, DEFAULT_RULES, getWeapon, initPhysics, loadMap, weaponCode, type GameEvent, type MapDocument, type MatchRules } from '../src/index.ts';
import { Match, initNavigation, type Combatant } from '../src/match.ts';
import { makeMap } from './helpers.ts';

beforeAll(() => Promise.all([initPhysics(), initNavigation()]));

/**
 * Bots mind their teammates with friendly fire on (owner, 2026-11-29: "Yes, next fix batch"; BotBrain.clearShot,
 * allyInFire, considerGrenade). A teammate on the line, or by where a blast would go off: the bot holds fire (and
 * steps aside), as for a wall in the way. Friendly fire off: nothing of this is checked, as before.
 */

/** Open courtyard (x -4..28, z -4..20). */
function yard(): MapDocument {
  const tiles: MapDocument['classicStructure']['tiles'] = [];
  for (let x = 0; x < 4; x++) for (let z = 0; z < 3; z++) tiles.push({ id: `y${x}_${z}`, tile: 'core.yard', x, y: z, z: 0, rotation: 0 });
  const r = loadMap(makeMap(tiles, [[0, 0, 8], [20, 0, 8]]));
  if (!r.ok) throw new Error(JSON.stringify(r.issues));
  return r.map;
}

const give = (c: Combatant, id: string) => {
  const def = getWeapon(id);
  c.weapons.clear();
  c.weapons.set(weaponCode(def), { def, mag: def.magazine, reserve: def.reserveMax, alt: 0 });
  c.current = weaponCode(def);
};

/**
 * A bot at (0, 8) and an enemy standing 20 m off at (20, 8); its teammate stands at `mate` (held there). Over a few
 * seeds: the teammate's and the enemy's damage taken, the bot's shots, and the shots it held for the teammate.
 */
function scene(ff: MatchRules['friendlyFire'], weapon: string, mate: { x: number; z: number }, seconds = 6) {
  let mateHurt = 0;
  let enemyHurt = 0;
  let shots = 0;
  let held = 0;
  for (const seed of [1, 2, 3]) {
    const rules: MatchRules = { ...DEFAULT_RULES['core.tdm'], teamSizes: [2, 2], scoreLimit: 0, timeLimitSeconds: 0, friendlyFire: ff };
    const match = new Match(yard(), rules, seed);
    const enemy = match.addHuman('enemy')!;
    const teams = (match as unknown as { teams: { id: string }[] }).teams.map((t) => t.id);
    const friend = match.addHuman('friend', undefined, teams.find((t) => t !== enemy.faction)!)!;
    expect(friend.faction).not.toBe(enemy.faction);
    const bot = match.addBot('shooter', { ...CORE_BOT_PROFILES[3]!, accuracy: 60, rangePreference: 75, aggression: 20, tags: [] }, BOT_DIFFICULTIES.hard, false, { team: friend.faction! })!;
    expect(bot.faction).toBe(friend.faction);
    give(bot, weapon);
    let seq = 0;
    for (let t = 0; t < seconds * 60; t++) {
      for (const [c, x, z] of [[bot, 0, 8], [enemy, 20, 8], [friend, mate.x, mate.z]] as const) {
        c.move = { ...c.move, pos: { x, y: 0, z }, velY: 0, grounded: true };
        if (c !== bot) c.health = c.maxHealth;
      }
      bot.health = bot.maxHealth;
      for (const w of bot.weapons.values()) w.reserve = w.def.reserveMax;
      for (const h of [enemy, friend]) match.queueInputs(h.slot, [{ seq: ++seq, forward: 0, right: 0, yaw: -Math.PI / 2, pitch: 0, buttons: 0 }]);
      const before = { m: friend.health, e: enemy.health };
      for (const e of match.step() as GameEvent[]) if (e.e === 'shot' && e.s === bot.slot) shots++;
      mateHurt += Math.max(0, before.m - friend.health);
      enemyHurt += Math.max(0, before.e - enemy.health);
    }
    held += bot.bot!.allyHeld;
    match.destroy();
  }
  return { mateHurt, enemyHurt, shots, held };
}

describe('bots and friendly fire', () => {
  it('holds fire with a teammate on the line (friendly fire on), and fires once the line is clear', () => {
    const blocked = scene('on', 'core.rifle', { x: 10, z: 8 });
    expect(blocked.held).toBeGreaterThan(0);
    expect(blocked.mateHurt).toBe(0);
    // The teammate two steps off the line: it fires and hits the enemy.
    const clear = scene('on', 'core.rifle', { x: 10, z: 10.5 });
    expect(clear.held).toBe(0);
    expect(clear.enemyHurt).toBeGreaterThan(0);
    expect(clear.mateHurt).toBe(0);
  });

  it('friendly fire off: nothing is checked, as before', () => {
    const off = scene('off', 'core.rifle', { x: 10, z: 8 });
    expect(off.held).toBe(0);
    expect(off.shots).toBeGreaterThan(0);
  });

  it.each(['core.rockets', 'core.launcher'])('no %s fired at an enemy with a teammate by them (in the blast)', (weapon) => {
    const near = scene('on', weapon, { x: 18.5, z: 10 });
    expect(near.held).toBeGreaterThan(0);
    expect(near.mateHurt).toBe(0);
    // Out of the blast: it fires.
    const far = scene('on', weapon, { x: 8, z: 16 });
    expect(far.held).toBe(0);
    expect(far.enemyHurt).toBeGreaterThan(0);
  });
});
