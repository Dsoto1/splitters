// BOT-GUN-CHOICE evidence, the Heart Taser (measurement: it asserts nothing about choice). A Normal bot on an open yard
// for 12 s, seeds 1-8: an enemy only, a hurt teammate only, both; holding the Taser with a pistol and knife, or alone.
import { appendFileSync } from 'node:fs';
import { beforeAll, it } from 'vitest';
import { BOT_DIFFICULTIES, CORE_BOT_PROFILES, DEFAULT_RULES, TICK_RATE, getWeapon, initPhysics, weaponCode } from '../src/index.ts';
import { Match, initNavigation } from '../src/match.ts';
import { weaponScore } from '../src/bots/brain.ts';
import { yard } from './botGunsHarness.ts';
type Any = any; // eslint-disable-line @typescript-eslint/no-explicit-any
beforeAll(() => Promise.all([initPhysics(), initNavigation()]));
const say = (s: string) => appendFileSync(process.env.TASER_OUT!, s + '\n');
const ALLY = 8, ENEMY = 14;
it('cases', { timeout: 600000 }, () => {
  for (const guns of [['core.heart_taser', 'core.pistol', 'core.knife'], ['core.heart_taser', 'core.knife'], ['core.heart_taser']]) for (const scene of ['enemy only', 'hurt ally only', 'both']) for (const start of ['core.heart_taser', guns[1] ?? '']) {
    if (!start) continue;
    let held = 0, ticks = 0, spent = 0, heals = 0, healed = 0, dmg = 0;
    for (let seed = 1; seed <= 8; seed++) {
      const match = new Match(yard(), { ...DEFAULT_RULES['core.tdm'], teamSizes: [2, 2], scoreLimit: 0, timeLimitSeconds: 0 }, seed) as Any;
      const enemy = match.addHuman('enemy'), own = match.teams.map((t: Any) => t.id).find((t: string) => t !== enemy.faction);
      const ally = match.addHuman('ally', undefined, own);
      const bot = match.addBot('bot', { ...CORE_BOT_PROFILES[3]!, accuracy: 70, tacticalAwareness: 90, tags: [] }, BOT_DIFFICULTIES.normal, false, { team: own });
      if (ally.faction !== own || bot.faction !== own) throw new Error('teams');
      bot.weapons.clear();
      for (const g of guns) { const def = getWeapon(g); bot.weapons.set(weaponCode(def), { def, mag: def.magazine, reserve: def.reserveMax, alt: 0 }); }
      bot.current = weaponCode(getWeapon(start));
      const y = (x: number, z: number) => 20 - match.physics.raycastNormal({ x, y: 20, z }, { x: 0, y: -1, z: 0 }, 60).dist;
      const put = (c: Any, x: number, z: number) => { c.move = { ...c.move, pos: { x, y: y(x, z), z }, velY: 0, grounded: true }; };
      put(bot, 8, 8); bot.yaw = Math.PI / 2;
      const taser = bot.weapons.get(weaponCode(getWeapon('core.heart_taser')));
      let rounds = taser.mag + taser.reserve, seq = 0;
      for (let t = 0; t < 12 * TICK_RATE; t++) {
        // Whoever isn't in the scene stands at the yard's far end, whole.
        scene === 'hurt ally only' ? put(enemy, 58, 18) : put(enemy, 8 + ENEMY, 8);
        scene === 'enemy only' ? put(ally, 58, 2) : put(ally, 8, 8 + ALLY);
        if (scene === 'hurt ally only') { enemy.alive = false; enemy.respawnTick = Infinity; }
        ally.health = scene === 'enemy only' ? ally.maxHealth : 40; bot.health = bot.maxHealth; enemy.health = enemy.alive ? enemy.maxHealth : 0;
        for (const c of [enemy, ally]) match.queueInputs(c.slot, [{ seq: ++seq, forward: 0, right: 0, yaw: 0, pitch: 0, buttons: 0 }]);
        const ev = match.step() as Any[];
        ticks++; if (bot.current === weaponCode(getWeapon('core.heart_taser'))) held++;
        for (const e of ev) if (e.e === 'heal' && e.s === bot.slot) { heals++; healed += e.n; }
        if (enemy.alive) dmg += Math.max(0, enemy.maxHealth - enemy.health);
      }
      const left = taser.mag + taser.reserve; spent += rounds - left; match.destroy();
    }
    say(`${guns.map((g) => g.slice(5)).join('+')} | starts with ${start.slice(5)} | ${scene} | taser in hand ${((100 * held) / ticks).toFixed(0)}% | taser rounds spent ${spent} | heals ${heals} (${healed} health) | damage to the enemy ${Math.round(dmg)}`);
  }
  // The choice's own numbers: weaponScore for each gun at each distance (a plain profile, not held).
  const profile = { ...CORE_BOT_PROFILES[3]!, tags: [], weaponPreferences: [] } as Any;
  for (const g of ['core.heart_taser', 'core.pistol', 'core.knife', 'core.oil_slicker', 'core.rifle', 'core.shotgun']) {
    const def = getWeapon(g);
    say(`score ${g} ` + [1, 4, 8, 15, 25, 40].map((dist) => `${dist}m ${weaponScore({ def, mag: def.magazine, reserve: def.reserveMax, alt: 0 } as Any, { dist, target: { health: 100, armor: 0 } as Any, held: false, loadedElsewhere: true, profile, vehicle: false, shove: false } as Any).toFixed(2)}`).join(' '));
  }
});
