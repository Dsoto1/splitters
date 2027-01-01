import { readFileSync } from 'node:fs';
import { beforeAll, describe, expect, it } from 'vitest';
import { BOT_DIFFICULTIES, CORE_BOT_PROFILES, DEFAULT_RULES, TICK_RATE, getWeapon, initPhysics, loadMap, weaponCode, type GameEvent, type MapDocument, type MatchRules, type Vec3 } from '../src/index.ts';
import { Match, initNavigation, type Combatant } from '../src/match.ts';
import { shoveOutcome } from '../src/bots/shove.ts';
import { BUTTON_FIRE } from '../src/sim/movement.ts';
import { makeMap } from './helpers.ts';

beforeAll(() => Promise.all([initPhysics(), initNavigation()]));

/**
 * Bots and the Repulsion Cannon (docs/BOTS.md, "The Repulsion Cannon"): a shove that would put someone over an edge or
 * into a hazard is worth firing from further out; a teammate in the cone holds its fire; an enemy's wind-up wail close
 * by, in front of it, and it steps out of the way.
 */

type Any = any; // eslint-disable-line @typescript-eslint/no-explicit-any
const at = (x: number, z: number, y = 0): Vec3 => ({ x, y, z });

/** Open courtyard (x -4..28, z -4..20) over nothing: off its edges is a fall out of the world. */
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

/** Void Yard: a platform (x -15..15, z -17..6) over nothing. */
function voidYard(): MapDocument {
  const r = loadMap(readFileSync(new URL('../../../maps/void_yard.json', import.meta.url), 'utf8'));
  if (!r.ok) throw new Error(JSON.stringify(r.issues));
  return r.map;
}

function duel(seed: number, difficulty: keyof typeof BOT_DIFFICULTIES = 'hard', map: MapDocument = yard()) {
  const rules: MatchRules = { ...DEFAULT_RULES['core.tdm'], teamSizes: [2, 2], scoreLimit: 0, timeLimitSeconds: 0 };
  const match = new Match(map, rules, seed);
  const enemy = match.addHuman('enemy')!;
  const teams = (match as unknown as { teams: { id: string }[] }).teams.map((t) => t.id);
  const own = teams.find((t) => t !== enemy.faction)!;
  const bot = match.addBot('bot', { ...CORE_BOT_PROFILES[3]!, accuracy: 70, tacticalAwareness: 90, tags: [] }, BOT_DIFFICULTIES[difficulty], false, { team: own })!;
  return { match, enemy, bot, own };
}

const place = (c: Combatant, p: Vec3, yaw = 0) => {
  c.move = { ...c.move, pos: { ...p }, velY: 0, grounded: true };
  c.yaw = yaw;
};
/** The floor under (x, z): where someone stands there. */
const ground = (match: Match, x: number, z: number): Vec3 => {
  const h = (match as Any).physics.raycastNormal({ x, y: 20, z }, { x: 0, y: -1, z: 0 }, 60);
  return { x, y: 20 - h.dist, z };
};
const yawTo = (a: Vec3, b: Vec3) => Math.atan2(b.x - a.x, b.z - a.z);

/** Steps the match `ticks`, the human standing still (or holding fire); stops early on `until`. */
/** Input sequence numbers: one count for the whole file (a repeated one is dropped as already played). */
let seq = 0;
function run(match: Match, enemy: Combatant, ticks: number, fire = false, until?: (ev: GameEvent[]) => boolean): GameEvent[] {
  const all: GameEvent[] = [];
  for (let t = 0; t < ticks; t++) {
    match.queueInputs(enemy.slot, [{ seq: ++seq, forward: 0, right: 0, yaw: enemy.yaw, pitch: 0, buttons: fire ? BUTTON_FIRE : 0 }]);
    const ev = match.step();
    all.push(...ev);
    if (until?.(ev)) break;
  }
  return all;
}

describe('where a shove ends', () => {
  const shove = (match: Match, from: Vec3, to: Vec3, hazards: Any[] = []) => {
    const view: Any = { physics: (match as Any).physics, fall: { killY: (match as Any).killY, gravity: 1, damage: false }, hazards };
    return shoveOutcome(view, { ...from, y: from.y + 1.6 }, { pos: to, health: 100, armor: 0 }, getWeapon('core.repulsion').cone!, 15);
  };

  it('off Void Yard\'s edge: out of the world; in the middle of it, or shoved inward: on the ground', () => {
    const { match } = duel(1, 'hard', voidYard());
    expect(shove(match, ground(match, 9, -5), ground(match, 14.3, -5))).toBe('void');
    expect(shove(match, ground(match, -6, -5), ground(match, -1, -5))).toBeNull();
    expect(shove(match, ground(match, 14.5, -5), ground(match, 9, -5))).toBeNull();
  });

  it('into a hazard it would land in', () => {
    const { match } = duel(1, 'hard', voidYard());
    const g = ground(match, 0, -5);
    expect(shove(match, ground(match, -6, -5), ground(match, -2, -5), [{ min: { x: -1, y: g.y - 1, z: -8 }, max: { x: 4, y: g.y + 2, z: -2 } }])).toBe('hazard');
    expect(shove(match, ground(match, -6, -5), ground(match, -2, -5), [{ min: { x: 8, y: g.y - 1, z: -8 }, max: { x: 10, y: g.y + 2, z: -2 } }])).toBeNull();
  });
});

describe('a bot holding the Repulsion Cannon', () => {
  // Twelve matches: when it fires hangs on the bot's moves, and they on what lies near (the pickups a match deals). Over 24
  // seeds it fired from beyond 6.2 m in 12 and put 17 or 18 over the edge, before and after the pickups were dealt anew;
  // three seeds asked one by one held only by chance (2026-12-25).
  it('shoves an enemy standing by Void Yard\'s edge from further out than it otherwise would, and they fall out of the world', () => {
    let shoved = 0;
    const from: number[] = [];
    for (let seed = 1; seed <= 12; seed++) {
      const { match, enemy, bot } = duel(seed, 'hard', voidYard());
      give(bot, 'core.repulsion');
      place(enemy, ground(match, 14.4, -5));
      place(bot, ground(match, 7.2, -5), Math.PI / 2);
      const ev = run(match, enemy, TICK_RATE * 2, false, (e) => e.some((x: Any) => x.e === 'wave'));
      const wave: Any = ev.find((x: Any) => x.e === 'wave');
      if (!wave) continue;
      from.push(Math.hypot(wave.from[0] - enemy.move.pos.x, wave.from[2] - enemy.move.pos.z));
      run(match, enemy, TICK_RATE * 3);
      if (!enemy.alive) shoved++;
    }
    const all = from.map((d) => d.toFixed(2)).join(' ');
    // (In the open it waits for 6.2 m: the next test.)
    expect(from.filter((d) => d > 6.25).length, all).toBeGreaterThanOrEqual(4);
    expect(shoved, all).toBeGreaterThanOrEqual(6);
  });

  it('in the open waits until the enemy is close (three quarters of its reach)', () => {
    const { match, enemy, bot } = duel(1);
    give(bot, 'core.repulsion');
    place(enemy, at(14, 8));
    place(bot, at(6.8, 8), Math.PI / 2);
    const ev = run(match, enemy, Math.round(TICK_RATE * 0.6));
    const wave: Any = ev.find((x: Any) => x.e === 'wave');
    if (wave) expect(Math.hypot(wave.from[0] - 14, wave.from[2] - 8)).toBeLessThan(6.2);
  });

  it('holds its fire with a teammate in the cone (the push throws them too)', () => {
    const { match, enemy, bot, own } = duel(1);
    give(bot, 'core.repulsion');
    const mate = match.addHuman('mate', undefined, own)!;
    place(enemy, at(14, 8));
    place(bot, at(10, 8), Math.PI / 2);
    place(mate, at(12, 8.6));
    let waves = 0;
    for (let t = 0; t < TICK_RATE * 1.5; t++) {
      match.queueInputs(mate.slot, [{ seq: ++seq, forward: 0, right: 0, yaw: 0, pitch: 0, buttons: 0 }]);
      match.queueInputs(enemy.slot, [{ seq, forward: 0, right: 0, yaw: enemy.yaw, pitch: 0, buttons: 0 }]);
      for (const e of match.step()) if ((e as Any).e === 'wave') waves++;
    }
    expect(waves).toBe(0);
  });
});

describe('an enemy winding up the Repulsion Cannon close by', () => {
  it('a bot in front of it runs sideways off the blast\'s line within the wind-up (hard: most of the time)', () => {
    let dodged = 0;
    for (const seed of [1, 2, 3, 4]) {
      const { match, enemy, bot } = duel(seed);
      give(enemy, 'core.repulsion');
      give(bot, 'core.knife');
      place(enemy, at(8, 8), Math.PI / 2);
      // (The gun raised first: 24 ticks.)
      run(match, enemy, getWeapon('core.repulsion').raiseTicks + 2);
      place(bot, at(13, 8), -Math.PI / 2);
      const start = { ...bot.move.pos };
      // The wind-up (a quarter second) before the blast: too short to clear the cone from its middle at 5 m (it is
      // 3.6 m wide there), so what's checked is that it reacts, and the right way.
      run(match, enemy, getWeapon('core.repulsion').windupTicks! - 1, true);
      const p = bot.move.pos;
      const side = Math.abs(p.z - 8) - Math.abs(start.z - 8);
      if (side > 0.3 && (bot.bot as Any).doing === 'dodge') dodged++;
    }
    expect(dodged).toBeGreaterThanOrEqual(3);
  });
});
