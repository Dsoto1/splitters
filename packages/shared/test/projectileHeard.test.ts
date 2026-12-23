import { beforeAll, describe, expect, it } from 'vitest';
import { BOT_DIFFICULTIES, BUTTON_CROUCH, BUTTON_FIRE, CORE_BOT_PROFILES, CORE_WEAPONS, DEFAULT_DEATHMATCH_RULES, DEFAULT_RULES, PHANTOM_REVEAL_TICKS, TICK_RATE, initPhysics, loadMap, weaponCode, type MapDocument, type MapEntity } from '../src/index.ts';
import { Match, SHOT_HEARD, gunLoudness, initNavigation, type Combatant, type NoiseView } from '../src/match.ts';
import { makeMap } from './helpers.ts';

/**
 * What the match itself does with a shot of a gun that launches a projectile (CQ01-PROJ-SHOT, 2026-12-23): bots hear it
 * by the gun's loudness and it gives a hidden shooter away, as every other gun's (Match.noteCombat). Before, neither.
 */
beforeAll(() => Promise.all([initPhysics(), initNavigation()]));

/** A long yard along +x: the bot at (0, 12) looking away, the shooter `x` m off; a wall across it halfway, or a bush at the shooter. */
function yard(x: number, o: { wall?: boolean; bush?: boolean; mount?: [string, number] } = {}): MapDocument {
  const tiles: MapDocument['classicStructure']['tiles'] = [];
  for (let i = -1; i < 11; i++) for (let j = -1; j < 3; j++) tiles.push({ id: `y${i}_${j}`, tile: 'core.yard', x: i, y: j, z: 0, rotation: 0 });
  const map = makeMap(tiles, [[0, 0, 12], [x, 0, 12]]);
  if (o.wall) map.entities.push({ id: 'wall', kind: 'block', position: [x / 2, 0, 12], size: [0.5, 5, 28], yaw: 0, material: 'core.pbr_concrete', tint: null, behaviour: 'solid', trigger: 'step', delaySeconds: 0.8, respawnSeconds: 8, health: 120 } as unknown as MapEntity);
  if (o.mount) map.entities.push({ id: 'mount', kind: 'mount', model: o.mount[0], position: [x, 0, 12], yaw: Math.PI / 2, faction: null, respawnSeconds: null } as unknown as MapEntity);
  const r = loadMap(map);
  if (!r.ok) throw new Error(JSON.stringify(r.issues));
  return r.map;
}

interface Inside {
  noises: NoiseView[];
  hides: { x: number; z: number; r: number; y0: number; y1: number }[];
  mounts: { alive: boolean; seats: (number | null)[] }[];
  concealed(c: Combatant): boolean;
  phantomHidden(c: Combatant): boolean;
}
type Brain = { yaw: number; pitch: number; heard: unknown; heardNews: unknown };

/** One pull of `gun`'s trigger, `x` m behind a bot: the noise it made, whether the bot heard, and each tick after it whether the shooter was hidden. */
function pull(gun: string, x: number, o: { wall?: boolean; bush?: boolean; phantom?: boolean; mate?: boolean; mount?: [string, number] } = {}) {
  const match = new Match(yard(x, o), o.mate ? { ...DEFAULT_RULES['core.tdm']!, teamSizes: [2, 0], scoreLimit: 0 } : { ...DEFAULT_DEATHMATCH_RULES, scoreLimit: 0 }, 1);
  const inside = match as unknown as Inside;
  const me = match.addHuman('me')!;
  const bot = match.addBot('bot', { ...CORE_BOT_PROFILES[1]!, tags: [] }, BOT_DIFFICULTIES.normal, false)! as Combatant;
  const brain = bot.bot as unknown as Brain;
  const def = CORE_WEAPONS[gun]!;
  me.weapons.set(weaponCode(def), { def, mag: Math.max(1, def.magazine), reserve: 0, alt: 0, heat: 0 });
  me.current = weaponCode(def);
  me.raiseTicks = 0;
  // (In a seat of the mount from the start: its gun is the one that fires.)
  if (o.mount) {
    inside.mounts[0]!.seats[o.mount[1]] = me.slot;
    me.mount = { index: 0, seat: o.mount[1] };
  }
  if (o.bush) inside.hides.push({ x, z: 12, r: 2, y0: -0.3, y1: 3 });
  let noise: NoiseView | undefined;
  let heard = false;
  let at = -1;
  const hidden: boolean[] = [];
  for (let t = 0; t < 30 + 3 * TICK_RATE; t++) {
    if (o.phantom) me.power.phantom = 10 * TICK_RATE;
    if (!o.mount) me.move = { pos: { x, y: 0, z: 12 }, velY: 0, grounded: true };
    bot.move = { pos: { x: 0, y: 0, z: 12 }, velY: 0, grounded: true };
    brain.yaw = -Math.PI / 2;
    brain.pitch = 0;
    me.health = me.maxHealth;
    // (Aimed up and away from the bot; held till it has fired, for the guns that wind up.)
    match.queueInputs(me.slot, [{ seq: t + 1, forward: 0, right: 0, yaw: Math.PI / 2, pitch: 0.9, buttons: BUTTON_CROUCH | (t >= 30 && at < 0 ? BUTTON_FIRE : 0) }]);
    match.step();
    const n = inside.noises.find((k) => k.shot && k.by === me.slot);
    if (n && at < 0) {
      noise = n;
      at = t;
    }
    // (Its round's own blast is heard besides: only what comes with the shot counts here.)
    if (at >= 0 && t - at < 12 && (brain.heard || brain.heardNews)) heard = true;
    hidden.push(o.phantom ? inside.phantomHidden(me) : inside.concealed(me));
  }
  match.destroy();
  return { noise, heard, before: hidden[29]!, after: at < 0 ? [] : hidden.slice(at) };
}

/** A gun a loudness class, with how far it is heard (m). */
const CLASSES: [string, number][] = [
  ['core.rockets', 72],
  ['core.crossbow', 58.5],
  ['core.plasma', 45],
  ['core.nailgun', 40.5],
  ['core.oil_slicker', 36],
];

describe('bots hear a gun that launches', () => {
  for (const [gun, range] of CLASSES)
    it(`${gun}: over ${range} m, by its loudness`, () => {
      expect(SHOT_HEARD * gunLoudness(CORE_WEAPONS[gun])).toBeCloseTo(range, 3);
      // (A bot adds twice the height of the sound over its feet: its edge is about 3 m inside the range, for every gun.)
      const near = pull(gun, range - 5);
      expect(near.noise?.range).toBeCloseTo(range, 3);
      expect(near.heard).toBe(true);
      expect(pull(gun, range + 1).heard).toBe(false);
    });

  it('the rifle by the same measure, as before', () => {
    expect(pull('core.rifle', 40).heard).toBe(true);
    expect(pull('core.rifle', 46).heard).toBe(false);
  });

  it('behind a wall, or a teammate\'s: as any gun of that loudness', () => {
    for (const o of [{ wall: true }, { mate: true }]) expect(pull('core.plasma', 30, o).heard, JSON.stringify(o)).toBe(pull('core.rifle', 30, o).heard);
  });

  it('the mounted launchers by a loudness of their own: the cannon and the rockets as the explosives, the blasters as the mounted machine gun', () => {
    const range = (id: string) => SHOT_HEARD * gunLoudness(CORE_WEAPONS[id]);
    expect(range('core.tank_cannon')).toBeCloseTo(72, 3);
    expect(range('core.mount_rockets')).toBeCloseTo(72, 3);
    expect(CORE_WEAPONS['core.speeder_guns']!.heard).toBe(1);
    expect(range('core.speeder_guns')).toBeCloseTo(range('core.mount_mg'), 3);
  });

  // The same fired from its seat, in the open: the match gives the shot its range. (The bot's edge is twice the gun's
  // height inside that range.)
  for (const [gun, mount, seat, range] of [['core.tank_cannon', 'tank', 1, 72], ['core.mount_rockets', 'turret_rocket', 0, 72], ['core.speeder_guns', 'speeder', 0, 45]] as const)
    it(`${gun} fired from the ${mount}: a noise over ${range} m`, () => {
      expect(pull(gun, 20, { mount: [mount, seat] }).noise?.range).toBeCloseTo(range, 3);
    });

  // (Not the tank or the hauler: a bot hears no gun that high over the floor, their machine guns included, since before
  // this change: MOUNT-EAR, docs/BOTS.md "Quieter guns".)
  for (const [gun, mount, range] of [['core.mount_rockets', 'turret_rocket', 72], ['core.speeder_guns', 'speeder', 45]] as const)
    it(`${gun} fired from the ${mount}: heard inside ${range} m, not outside`, () => {
      expect(pull(gun, range - 9, { mount: [mount, 0] }).heard).toBe(true);
      expect(pull(gun, range + 1, { mount: [mount, 0] }).heard).toBe(false);
    });
});

describe('a shot of a gun that launches gives a hidden shooter away', () => {
  it('Phantom: hidden before, seen as they fire, hidden again as after any shot', () => {
    for (const [gun] of [...CLASSES, ['core.rifle']] as [string][]) {
      const r = pull(gun, 20, { phantom: true });
      expect(r.before, gun).toBe(true);
      expect(r.after[0], gun).toBe(false);
      expect(r.after.indexOf(true), gun).toBe(PHANTOM_REVEAL_TICKS);
    }
  });

  it('in a bush: for two seconds', () => {
    for (const [gun] of [...CLASSES, ['core.rifle']] as [string][]) {
      const r = pull(gun, 20, { bush: true });
      expect(r.before, gun).toBe(true);
      expect(r.after[0], gun).toBe(false);
      expect(r.after.indexOf(true), gun).toBe(2 * TICK_RATE);
    }
  });
});
