import { beforeAll, expect, it } from 'vitest';
import {
  BOT_DIFFICULTIES,
  CORE_BOT_PROFILES,
  DEFAULT_DEATHMATCH_RULES,
  createRng,
  getWeapon,
  initPhysics,
  loadMap,
  weaponCode,
  type BotDifficulty,
  type GameEvent,
  type MapDocument,
} from '../src/index.ts';
import { Match, initNavigation, type Combatant } from '../src/match.ts';
import { makeMap } from './helpers.ts';

/**
 * Hard's deadliness, measured (docs/BOT_AI_PLAN.md "Human-like movement": step 1 keeps Hard's time-to-kill and hit
 * rate where they were). A bot starts each engagement facing well away from a player who strafes at walking pace;
 * the time-to-kill is from the start (reaction, the turn, the shots) until it has dealt 100 damage. `BOT_TTK=1` runs
 * it and prints the numbers; the unit suite keeps a loose band so a regression shows.
 */

beforeAll(() => Promise.all([initPhysics(), initNavigation()]));

function yard(): MapDocument {
  const tiles: MapDocument['classicStructure']['tiles'] = [];
  for (let x = 0; x < 4; x++) for (let z = 0; z < 3; z++) tiles.push({ id: `y${x}_${z}`, tile: 'core.yard', x, y: z, z: 0, rotation: 0 });
  const r = loadMap(makeMap(tiles, [[0, 0, 8], [15, 0, 8]]));
  if (!r.ok) throw new Error(JSON.stringify(r.issues));
  return r.map;
}

const give = (c: Combatant, id: string) => {
  const def = getWeapon(id);
  c.weapons.clear();
  c.weapons.set(weaponCode(def), { def, mag: def.magazine, reserve: def.reserveMax, alt: 0 });
  c.current = weaponCode(def);
};

export interface TtkResult {
  /** Median and mean time-to-kill (s) over the engagements that ended in a kill. */
  median: number;
  mean: number;
  kills: number;
  engagements: number;
  /** Share of rounds that hit. */
  hitRate: number;
  shots: number;
  /** Share of hits on the head, and the mean distance kept. */
  headShare: number;
  dist: number;
  /** Share of the time the bot crouched, and its mean speed (m/s). */
  crouched: number;
  speed: number;
}

export function measureTtk(difficulty: BotDifficulty, opts: { weapon?: string; range?: number; seeds?: number[]; engagements?: number } = {}): TtkResult {
  const weapon = opts.weapon ?? 'core.rifle';
  const range = opts.range ?? 15;
  const times: number[] = [];
  let shots = 0;
  let hits = 0;
  let engagements = 0;
  let heads = 0;
  let distSum = 0;
  let distN = 0;
  let crouched = 0;
  let moved = 0;
  let lastBot: { x: number; z: number } | null = null;
  for (const seed of opts.seeds ?? Array.from({ length: Number(process.env.BOT_TTK_SEEDS ?? 10) }, (_, i) => i + 1)) {
    const match = new Match(yard(), { ...DEFAULT_DEATHMATCH_RULES, scoreLimit: 0 }, seed);
    const target = match.addHuman('target')!;
    const bot = match.addBot('shooter', { ...CORE_BOT_PROFILES[3]!, accuracy: 50, rangePreference: ((range - 4) / 22) * 100, tags: [] }, difficulty, false, { look: 'core.dale' })!;
    const rng = createRng(seed * 31 + 7);
    let seq = 0;
    for (let e = 0; e < (opts.engagements ?? 8); e++) {
      engagements++;
      give(bot, weapon);
      bot.throwable = null; // guns only (a grenade would muddy the numbers)
      const off = (Math.PI / 3 + rng() * Math.PI / 2) * (rng() < 0.5 ? -1 : 1);
      const yaw0 = Math.PI / 2 + off;
      bot.move = { pos: { x: 0, y: 0, z: 8 }, velY: 0, grounded: true };
      bot.yaw = yaw0;
      bot.bot!.onSpawn(yaw0);
      lastBot = null;
      target.move = { pos: { x: range, y: 0, z: 4 + rng() * 8 }, velY: 0, grounded: true };
      target.shieldUntil = bot.shieldUntil = 0;
      const start = 5000;
      target.health = start;
      let hpBefore = start;
      target.armor = 0;
      let dir = rng() < 0.5 ? 1 : -1;
      let flip = Math.floor(rng() * 50);
      let killedAt = -1;
      for (let t = 0; t < 60 * 8; t++) {
        if (t >= flip) {
          dir = -dir;
          flip = t + 35 + Math.floor(rng() * 50);
        }
        if (target.move.pos.z > 15) dir = -1;
        if (target.move.pos.z < 1) dir = 1;
        match.queueInputs(target.slot, [{ seq: ++seq, forward: 0, right: -dir, yaw: -Math.PI / 2, pitch: 0, buttons: 0 }]);
        bot.health = 100;
        for (const w of bot.weapons.values()) w.reserve = w.def.reserveMax;
        const events = match.step();
        distSum += Math.hypot(bot.move.pos.x - target.move.pos.x, bot.move.pos.z - target.move.pos.z);
        distN++;
        if ((bot.move.stance ?? 0) > 0) crouched++;
        const bp = bot.move.pos;
        if (lastBot) moved += Math.hypot(bp.x - lastBot.x, bp.z - lastBot.z);
        lastBot = { x: bp.x, z: bp.z };
        for (const ev of events as GameEvent[]) {
          if (ev.e !== 'shot' || ev.s !== bot.slot) continue;
          shots += ev.hit.length;
          ev.hit.forEach((h, i) => {
            if (h === target.slot && ev.z?.[i] === 1) heads++;
          });
        }
        // Hits by the damage they did (bullets in flight land ticks later than their shot event).
        if (target.health < hpBefore) hits++;
        hpBefore = target.health;
        if (start - target.health >= 100) {
          killedAt = t + 1;
          break;
        }
      }
      if (killedAt > 0) times.push(killedAt / 60);
      // A breather between engagements: out of sight, so the next starts as a fresh sighting.
      target.move = { pos: { x: range, y: 0, z: 60 }, velY: 0, grounded: true };
      for (let t = 0; t < 70; t++) {
        match.queueInputs(target.slot, [{ seq: ++seq, forward: 0, right: 0, yaw: 0, pitch: 0, buttons: 0 }]);
        match.step();
      }
    }
    match.destroy();
  }
  times.sort((a, b) => a - b);
  const median = times.length ? times[Math.floor(times.length / 2)]! : Infinity;
  const mean = times.reduce((s, x) => s + x, 0) / Math.max(1, times.length);
  return { median, mean, kills: times.length, engagements, hitRate: hits / Math.max(1, shots), shots, headShare: heads / Math.max(1, hits), dist: distSum / Math.max(1, distN), crouched: crouched / Math.max(1, distN), speed: (moved / Math.max(1, distN)) * 60 };
}

const CASES: { weapon: string; range: number }[] = [
  { weapon: 'core.rifle', range: 15 },
  { weapon: 'core.smg', range: 9 },
  { weapon: 'core.pistol', range: 8 },
  { weapon: 'core.rifle', range: 22 },
];

it.runIf(process.env.BOT_TTK)('Hard time-to-kill and hit rate (BOT_TTK=1)', () => {
  const ids = (process.env.BOT_TTK_IDS ?? 'hard').split(',') as BotDifficulty['id'][];
  for (const id of ids) {
    for (const c of CASES.filter((k) => !process.env.BOT_TTK_CASES || process.env.BOT_TTK_CASES.split(',').some((w) => `${k.weapon}${k.range}`.includes(w)))) {
      // (Tuning: BOT_TTK_AIM / BOT_TTK_TURN hold JSON overrides of the tier's aim and turn skills.)
      const d = BOT_DIFFICULTIES[id];
      const tuned = { ...d, aim: { ...d.aim, ...JSON.parse(process.env.BOT_TTK_AIM ?? '{}') }, turn: { ...d.turn, ...JSON.parse(process.env.BOT_TTK_TURN ?? '{}') } };
      const r = measureTtk(tuned, c);
      console.log(`${id} ${c.weapon} ${c.range} m: TTK median ${r.median.toFixed(3)} s, mean ${r.mean.toFixed(3)} s, ${r.kills}/${r.engagements} kills, hit rate ${(r.hitRate * 100).toFixed(1)}% of ${r.shots}, heads ${(r.headShare * 100).toFixed(0)}%, at ${r.dist.toFixed(1)} m, crouched ${(r.crouched * 100).toFixed(0)}%, moving ${r.speed.toFixed(2)} m/s`);
    }
  }
}, 600_000);

it('Hard kills a strafing player with a rifle at 15 m about as fast as before the smoothness pass', () => {
  const r = measureTtk(BOT_DIFFICULTIES.hard, { seeds: [1, 2, 3], engagements: 6 });
  expect(r.kills).toBeGreaterThanOrEqual(r.engagements - 1);
  // Band around the measured value (BOTS.md, "Moving like people").
  expect(r.median).toBeGreaterThan(0.5);
  expect(r.median).toBeLessThan(2.2);
}, 120_000);
