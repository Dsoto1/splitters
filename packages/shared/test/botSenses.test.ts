// Bot senses (2026-12-12; bots/notice.ts, bots/light.ts, docs/BOTS.md "Noticing"): darkness, quieter guns and glass.
import { beforeAll, describe, expect, it } from 'vitest';
import { BOT_DIFFICULTIES, BUTTON_CROUCH, BUTTON_FIRE, CORE_BOT_PROFILES, DEFAULT_DEATHMATCH_RULES, TICK_RATE, getWeapon, initPhysics, loadMap, weaponCode, type MapDocument, type MapEntity } from '../src/index.ts';
import { DARK, LOUD, LightField, Match, SHOT_HEARD, THROUGH_GLASS, darkFactor, gunLoudness, initNavigation, noticeRate, type Combatant, type NoiseView, type NoticeMeter, type NoticeSighting } from '../src/match.ts';
import { makeMap } from './helpers.ts';

beforeAll(() => Promise.all([initPhysics(), initNavigation()]));

interface Yard {
  /** Hour (the day cycle off). */
  hour?: number;
  /** A lamp over the player's spot. */
  lamp?: boolean;
  /** A glass wall across the yard halfway between. */
  glass?: boolean;
  /** A roof over the player's spot. */
  roof?: boolean;
}

/** An open yard 48 x 32 m (x -8..40, z -8..24): the bot at (0, 12), the player along +x. */
function yard(o: Yard = {}, playerX = 20): MapDocument {
  const tiles: MapDocument['classicStructure']['tiles'] = [];
  for (let x = -1; x < 7; x++) for (let z = -1; z < 3; z++) tiles.push({ id: `y${x}_${z}`, tile: 'core.yard', x, y: z, z: 0, rotation: 0 });
  const map = makeMap(tiles, [[0, 0, 12], [playerX, 0, 12]]);
  map.timeOfDay = o.hour ?? 12;
  map.dayCycle = 0;
  const block = (id: string, position: [number, number, number], size: [number, number, number], extra: Partial<MapEntity> = {}): MapEntity =>
    ({ id, kind: 'block', position, size, yaw: 0, material: 'core.pbr_concrete', tint: null, behaviour: 'solid', trigger: 'step', delaySeconds: 0.8, respawnSeconds: 8, health: 120, ...extra }) as MapEntity;
  if (o.glass) map.entities.push(block('pane', [playerX / 2, 0, 12], [0.1, 4, 8], { glass: 'breakable' } as Partial<MapEntity>));
  if (o.roof) map.entities.push(block('roof', [playerX, 3, 12], [6, 0.3, 6]));
  if (o.lamp) map.entities.push({ id: 'lamp', kind: 'light', position: [playerX, 3, 12], yaw: 0, color: '#fff1d6', intensity: 1.5, range: 10, fixture: 'ceiling' } as MapEntity);
  const r = loadMap(map);
  if (!r.ok) throw new Error(JSON.stringify(r.issues));
  return r.map;
}

type Brain = { yaw: number; pitch: number; notice: NoticeMeter; target: number | null; heard: unknown; heardNews: unknown };

interface Run {
  /** Seconds until the bot noticed the player (Infinity: not within `seconds`). */
  found: number;
  /** Whether the bot heard gunfire (out of sight). */
  heard: boolean;
  noises: NoiseView[];
}

/**
 * The bot held at (0, 12) looking along +x (or away, -x), the player crouched still at (`x`, 12), firing `gun` every 10
 * ticks from 1 s (aimed off to the side and up, away from the bot) when given.
 */
function watch(map: MapDocument, x: number, opts: { gun?: string; away?: boolean; seconds?: number; stand?: boolean; seed?: number; hold?: boolean } = {}): Run {
  const match = new Match(map, { ...DEFAULT_DEATHMATCH_RULES, scoreLimit: 0, timeLimitSeconds: 0 }, opts.seed ?? 1);
  const me = match.addHuman('player')! as Combatant;
  const bot = match.addBot('watcher', { ...CORE_BOT_PROFILES[1]!, tags: [] }, BOT_DIFFICULTIES.normal, false)! as Combatant;
  if (opts.gun) {
    const def = getWeapon(opts.gun);
    me.weapons.set(weaponCode(def), { def, mag: 999, reserve: def.reserveMax, alt: 0 });
    me.current = weaponCode(def);
  }
  const brain = bot.bot! as unknown as Brain;
  let seq = 0;
  let found = Infinity;
  let heard = false;
  const seen: NoiseView[] = [];
  const seconds = opts.seconds ?? 6;
  for (let t = 0; t < seconds * TICK_RATE; t++) {
    me.move.pos = { x, y: 0, z: 12 };
    me.move.velY = 0;
    const fire = !!opts.gun && t > TICK_RATE && (opts.hold || t % 10 === 0);
    // Aimed up and off to the side (away from the bot at -x).
    match.queueInputs(me.slot, [{ seq: ++seq, forward: 0, right: 0, yaw: 0, pitch: -0.6, buttons: (opts.stand ? 0 : BUTTON_CROUCH) | (fire ? BUTTON_FIRE : 0) }]);
    bot.move = { pos: { x: 0, y: 0, z: 12 }, velY: 0, grounded: true };
    brain.yaw = opts.away ? -Math.PI / 2 : Math.PI / 2;
    brain.pitch = 0;
    me.health = bot.health = 100;
    match.step();
    for (const n of (match as unknown as { noises: NoiseView[] }).noises) if (n.by === me.slot && !seen.includes(n)) seen.push(n);
    if (brain.heard || brain.heardNews) heard = true;
    if (found === Infinity && (brain.target === me.slot || brain.notice.knownWithin(me.slot, match.tick, 1))) found = t / TICK_RATE;
  }
  match.destroy();
  return { found, heard, noises: seen };
}

const plain: NoticeSighting = { dist: 20, off: 0, rise: 0, shown: 1, speed: 0, stance: 1, skill: 1, alert: 1 };

describe('darkness', () => {
  it('the light field: by day lit, at night dark outdoors, under a roof at least DARK.indoor by day, a lamp lights its spot', () => {
    const at = (o: Yard) => {
      const m = yard(o);
      const match = new Match(m, { ...DEFAULT_DEATHMATCH_RULES, scoreLimit: 0, timeLimitSeconds: 0 }, 1);
      const f = new LightField(m, match.geometry, match.rules);
      const v = f.darkness(20, 0, 12, 0);
      match.destroy();
      return v;
    };
    expect(at({ hour: 12 })).toBe(0);
    expect(at({ hour: 0 })).toBeGreaterThan(0.9);
    expect(at({ hour: 12, roof: true })).toBeCloseTo(DARK.indoor);
    expect(at({ hour: 0, lamp: true })).toBeLessThan(0.1);
    // The factor: slower the darker, none past the dark's reach.
    expect(darkFactor(1, 20)).toBeCloseTo(DARK.rate);
    expect(darkFactor(1, DARK.reach + 1)).toBe(0);
    expect(darkFactor(0.5, DARK.reach + 1)).toBeGreaterThan(0);
    expect(1 / noticeRate({ ...plain, dark: 1 })).toBeCloseTo(1 / noticeRate(plain) / DARK.rate);
  });

  it('a crouched, still player 20 m off is noticed about three times slower at night; under a lamp as by day; 40 m off in the dark not at all', () => {
    const day = watch(yard({ hour: 12 }), 20).found;
    const night = watch(yard({ hour: 0 }), 20).found;
    const lamp = watch(yard({ hour: 0, lamp: true }), 20).found;
    const far = watch(yard({ hour: 0 }, 40), 40, { seconds: 8 }).found;
    const farFiring = watch(yard({ hour: 0 }, 40), 40, { seconds: 4, gun: 'core.rifle' }).found;
    console.log(`darkness seconds to notice: day ${day}, night ${night}, night under a lamp ${lamp}, night at 40 m ${far}, firing ${farFiring}`);
    expect(day).toBeLessThan(2.5);
    expect(night).toBeGreaterThan(day * 2);
    expect(lamp).toBeLessThan(day + 0.5);
    expect(far).toBe(Infinity);
    // Firing still gives them away at once (from 1 s).
    expect(farFiring).toBeLessThan(1.6);
  }, 120_000);
});

describe('quieter guns', () => {
  it("a gun's loudness: suppressed quietest, pistols and SMGs under a rifle, shotguns, the machine gun and launchers further", () => {
    const l = (id: string) => gunLoudness(getWeapon(id));
    expect(l('core.desert_carbine')).toBeLessThan(LOUD.loudEnough);
    expect(l('core.pistol')).toBeLessThan(l('core.rifle'));
    expect(l('core.smg')).toBeLessThan(l('core.rifle'));
    expect(l('core.rifle')).toBe(1);
    expect(l('core.shotgun')).toBeGreaterThan(l('core.rifle'));
    expect(l('core.lmg')).toBeGreaterThan(l('core.shotgun'));
    expect(l('core.rockets')).toBeGreaterThan(l('core.rifle'));
    for (const id of ['core.pistol', 'core.smg', 'core.rifle', 'core.shotgun', 'core.lmg']) expect(l(id)).toBeGreaterThanOrEqual(LOUD.loudEnough);
  });

  it('a shot is heard over its loudness: the suppressed carbine about 20 m, the rifle 45, the machine gun about 68', () => {
    const range = (gun: string) => watch(yard(), 20, { gun, seconds: 2.5, away: true, hold: true }).noises.find((n) => n.shot)?.range ?? 0;
    const carbine = range('core.desert_carbine');
    const rifle = range('core.rifle');
    const lmg = range('core.lmg');
    console.log(`shot heard (m): carbine ${carbine.toFixed(1)}, rifle ${rifle.toFixed(1)}, machine gun ${lmg.toFixed(1)}`);
    expect(carbine).toBeCloseTo(SHOT_HEARD * 0.45);
    expect(rifle).toBeCloseTo(SHOT_HEARD);
    expect(lmg).toBeCloseTo(SHOT_HEARD * 1.5);
  }, 60_000);

  it('behind a bot 30 m off: the rifle is heard, the suppressed carbine not', () => {
    const rifle = watch(yard({}, 30), 30, { gun: 'core.rifle', away: true, seconds: 2 });
    const carbine = watch(yard({}, 30), 30, { gun: 'core.desert_carbine', away: true, seconds: 2 });
    expect(rifle.heard).toBe(true);
    expect(carbine.heard).toBe(false);
  }, 60_000);

  it('in sight 25 m off, crouched still: firing the rifle gives them away at once, the suppressed carbine does not (past its range)', () => {
    const rifle = watch(yard({}, 25), 25, { gun: 'core.rifle', seconds: 3 }).found;
    const carbine = watch(yard({}, 25), 25, { gun: 'core.desert_carbine', seconds: 3 }).found;
    const quiet = watch(yard({}, 25), 25, { seconds: 3 }).found;
    console.log(`25 m seconds to notice: rifle ${rifle}, carbine ${carbine}, not firing ${quiet}`);
    expect(rifle).toBeLessThan(1.4);
    expect(carbine).toBeGreaterThan(rifle + 0.3);
  }, 60_000);

  it('in sight 15 m off at night: the suppressed carbine within its range but past LOUD.quietInstant of it fills the meter fast, not at once', () => {
    const rifle = watch(yard({ hour: 0 }, 15), 15, { gun: 'core.rifle', seconds: 5 }).found;
    const carbine = watch(yard({ hour: 0 }, 15), 15, { gun: 'core.desert_carbine', seconds: 5 }).found;
    const quiet = watch(yard({ hour: 0 }, 15), 15, { seconds: 5 }).found;
    console.log(`15 m at night seconds to notice: rifle ${rifle}, carbine ${carbine}, not firing ${quiet}`);
    expect(rifle).toBeLessThan(1.4);
    expect(carbine).toBeGreaterThanOrEqual(rifle);
    expect(carbine).toBeLessThan(quiet - 1);
  }, 60_000);
});

describe('glass', () => {
  it('seen through a window the meter fills at THROUGH_GLASS.sight of the rate: noticed about twice as slowly', () => {
    expect(noticeRate({ ...plain, glass: true }) / noticeRate(plain)).toBeCloseTo(THROUGH_GLASS.sight);
    const open = watch(yard({ hour: 12 }), 20, { stand: true }).found;
    const glass = watch(yard({ hour: 12, glass: true }), 20, { stand: true }).found;
    console.log(`glass seconds to notice: open ${open}, through glass ${glass}`);
    expect(glass).toBeGreaterThan(open * 1.5);
    expect(glass).toBeLessThan(Infinity);
  }, 60_000);

  it('heard through glass less far: a rifle 40 m off behind a pane (its range 45) is not heard, in the open it is', () => {
    const open = watch(yard({}, 40), 40, { gun: 'core.rifle', away: true, seconds: 2 });
    const pane = watch(yard({ glass: true }, 40), 40, { gun: 'core.rifle', away: true, seconds: 2 });
    expect(open.heard).toBe(true);
    expect(pane.heard).toBe(false);
  }, 60_000);
});
