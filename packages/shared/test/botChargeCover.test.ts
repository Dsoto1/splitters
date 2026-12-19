// QA48 P2 (GPT FINDINGS 19 Dec 07:20 UTC, "Hyper Lumen fires into cover"): a bot charging the Hyper Lumen whose
// target goes out of sight a moment (cover or smoke between them) keeps the charge for when they come back. The aim
// model held it (botCharge.test.ts), but the brain let go of the fire button whenever it wasn't firing on purpose, and
// letting go fires: the shot went into the cover at 20-27 % charge. These run the whole match: the bot's real input,
// the shot events.
import { beforeAll, describe, expect, it } from 'vitest';
import { BOT_DIFFICULTIES, CORE_BOT_PROFILES, DEFAULT_RULES, getWeapon, initPhysics, loadMap, weaponCode, type GameEvent, type MapDocument, type MatchRules, type Vec3 } from '../src/index.ts';
import { Match, initNavigation, type Combatant } from '../src/match.ts';
import { BUTTON_FIRE } from '../src/sim/movement.ts';
import { makeMap } from './helpers.ts';

beforeAll(() => Promise.all([initPhysics(), initNavigation()]));

type Any = any; // eslint-disable-line @typescript-eslint/no-explicit-any

/** Open courtyard (x -4..28, z -4..20). */
function yard(): MapDocument {
  const tiles: MapDocument['classicStructure']['tiles'] = [];
  for (let x = 0; x < 4; x++) for (let z = 0; z < 5; z++) tiles.push({ id: `y${x}_${z}`, tile: 'core.yard', x, y: z, z: 0, rotation: 0 });
  const r = loadMap(makeMap(tiles, [[0, 0, 8], [20, 0, 8]]));
  if (!r.ok) throw new Error(JSON.stringify(r.issues));
  return r.map;
}

const LUMEN = getWeapon('core.lumen');
const MAX = LUMEN.charge!.maxTicks;

function duel(seed: number, gun = LUMEN) {
  const rules: MatchRules = { ...DEFAULT_RULES['core.tdm'], teamSizes: [1, 1], scoreLimit: 0, timeLimitSeconds: 0, spawnProtection: 0 } as MatchRules;
  const match = new Match(yard(), rules, seed);
  const enemy = match.addHuman('enemy')!;
  const teams = (match as unknown as { teams: { id: string }[] }).teams.map((t) => t.id);
  const own = teams.find((t) => t !== enemy.faction)!;
  const bot = match.addBot('bot', { ...CORE_BOT_PROFILES[3]!, accuracy: 50, tags: [] }, BOT_DIFFICULTIES.normal, false, { team: own })!;
  const give = (c: Combatant) => {
    c.weapons.clear();
    c.weapons.set(weaponCode(gun), { def: gun, mag: gun.magazine, reserve: gun.reserveMax, alt: 0 });
    c.current = weaponCode(gun);
  };
  give(bot);
  const place = (c: Combatant, p: Vec3, yaw: number) => {
    c.move = { ...c.move, pos: { ...p }, velY: 0, grounded: true };
    c.yaw = yaw;
  };
  place(bot, { x: 12, y: 0, z: -2 }, 0);
  place(enemy, { x: 12, y: 0, z: 28 }, Math.PI);
  (enemy as Any).health = 1e6;
  (enemy as Any).maxHealth = 1e6;
  return { match, enemy, bot };
}

let seq = 0;
/** What blocks the line for a while: a wall across it, or a smoke cloud. */
type Blocker = 'box' | 'smoke';

/**
 * Lets the bot charge `charge` ticks on a still target 30 m off, then puts `blocker` midway for `blocked` ticks and
 * takes it away. The bot's shots (tick, charge) from the moment the blocker came, and whether its fire button was
 * down each tick it stood.
 */
function charged(seed: number, blocker: Blocker, charge = 10, blocked = 15, enemyX: (sinceBlocked: number) => number = () => 12, gun = LUMEN) {
  const { match, enemy, bot } = duel(seed, gun);
  const shots: { tick: number; c: number; during: boolean }[] = [];
  const buttonsDuring: boolean[] = [];
  let put = -1;
  let gone = -1;
  let wall: Any = null;
  for (let t = 0; t < 600; t++) {
    enemy.yaw = Math.PI;
    enemy.move = { ...enemy.move, pos: { x: put < 0 ? 12 : enemyX((match as Any).tick - put), y: enemy.move.pos.y, z: 28 } };
    match.queueInputs(enemy.slot, [{ seq: ++seq, forward: 0, right: 0, yaw: Math.PI, pitch: 0, buttons: 0 }]);
    const ev: GameEvent[] = match.step();
    const now = (match as Any).tick as number;
    if (put >= 0) for (const e of ev as Any[]) if (e.e === 'shot' && e.s === bot.slot) shots.push({ tick: now, c: e.c ?? 1, during: gone < 0 });
    if (put >= 0 && gone < 0) buttonsDuring.push(((bot as Any).prevButtons & BUTTON_FIRE) !== 0);
    if (put < 0 && (gun !== LUMEN ? t >= 90 : (bot as Any).windup >= charge)) {
      put = now;
      const mid = { x: 12, y: 0, z: 13 };
      if (blocker === 'box') {
        wall = (match as Any).physics.createBox({ x: mid.x, y: 1.5, z: mid.z }, { x: 6, y: 1.5, z: 0.3 }, 0);
        (match as Any).physics.commit();
      } else (match as Any).zones.push({ kind: 'smoke', pos: { x: mid.x, y: 0, z: mid.z }, radius: 6, start: now - 600, endTick: now + 6000, owner: enemy.slot, weapon: 'core.smoke' });
    } else if (put >= 0 && gone < 0 && now - put >= blocked) {
      gone = now;
      if (wall) {
        (match as Any).physics.removeCollider(wall);
        (match as Any).physics.commit();
      } else (match as Any).zones = (match as Any).zones.filter((z: Any) => z.kind !== 'smoke');
    }
    if (gone >= 0 && shots.some((s) => !s.during)) break;
    if (gone >= 0 && gun !== LUMEN && (match as Any).tick - gone > 60) break;
  }
  return { put, gone, shots, buttonsDuring };
}

describe('QA48 P2: a bot keeps the Hyper Lumen charged through a moment out of sight', () => {
  for (const blocker of ['box', 'smoke'] as const) {
    for (const seed of [1, 2, 3]) {
      it(`${blocker}, seed ${seed}: no shot into it, the first shot after at its full charge`, () => {
        const r = charged(seed, blocker);
        expect(r.put, 'the bot started charging').toBeGreaterThan(0);
        expect(r.shots.filter((s) => s.during), 'shots while the line was blocked').toEqual([]);
        const first = r.shots[0];
        expect(first, 'a shot once they were back in sight').toBeDefined();
        // 30 m off: it lets go at 60 % (bots/aim.ts botChargeTicks).
        expect(first!.c).toBeGreaterThanOrEqual(0.55);
      });
    }
  }

  it('the fire button stays down the whole time the line is blocked', () => {
    const r = charged(1, 'box');
    expect(r.buttonsDuring.length).toBeGreaterThan(0);
    expect(r.buttonsDuring.every(Boolean)).toBe(true);
  });

  it('reacquiring them where they went: they stepped 4 m aside behind the wall; the first shot is still the full 60 %', () => {
    for (const seed of [1, 2, 3]) {
      const r = charged(seed, 'box', 10, 20, (since) => 12 + Math.min(4, since * 0.2));
      expect(r.shots.filter((s) => s.during), `seed ${seed}`).toEqual([]);
      expect(r.shots[0]?.c, `seed ${seed}`).toBeGreaterThanOrEqual(0.55);
    }
  });

  it('the hold has an end: behind cover for good, it lets go once, a full charge, a second past full (not a weak shot)', () => {
    const r = charged(1, 'box', 10, 400);
    const during = r.shots.filter((s) => s.during);
    expect(during.length).toBeLessThanOrEqual(1);
    for (const s of during) {
      expect(s.c).toBe(1);
      // 30 m off it wanted 60 % (36 ticks); held a second (60) past that, from 10 ticks in.
      expect(s.tick - r.put).toBeGreaterThanOrEqual(36 + 60 - 10 - 5);
    }
  });

  it('control: another gun (the rifle) still lets go of its trigger while the line is blocked', () => {
    const r = charged(1, 'box', 10, 30, () => 12, getWeapon('core.rifle'));
    expect(r.buttonsDuring.length).toBeGreaterThan(0);
    expect(r.buttonsDuring.slice(5).some(Boolean)).toBe(false);
  });

  it('control: in the clear it lets go at 60 % on the first try', () => {
    const { match, enemy, bot } = duel(1);
    let first: number | null = null;
    for (let t = 0; t < 400 && first === null; t++) {
      match.queueInputs(enemy.slot, [{ seq: ++seq, forward: 0, right: 0, yaw: Math.PI, pitch: 0, buttons: 0 }]);
      for (const e of match.step() as Any[]) if (e.e === 'shot' && e.s === bot.slot) first = e.c ?? 1;
    }
    expect(first).not.toBeNull();
    expect(first!).toBeGreaterThanOrEqual(0.55);
    expect(first!).toBeLessThanOrEqual(0.65);
    expect(MAX).toBeGreaterThan(0);
  });
});
