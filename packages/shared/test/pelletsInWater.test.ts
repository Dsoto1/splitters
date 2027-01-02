import { beforeAll, describe, expect, it } from 'vitest';
import { BUTTON_ALT, BUTTON_FIRE, CORE_WEAPONS, DEFAULT_DEATHMATCH_RULES, getWeapon, initPhysics, weaponCode, type GameEvent, type MapDocument } from '../src/index.ts';
import { Match, initNavigation } from '../src/match.ts';
import { gunplayOf } from '../src/sim/gunplay.ts';
import { makeMap } from './helpers.ts';

// PELLETS-IN-WATER (docs/verify/2027-01-02-pellets-in-water): only rounds with a `ballistic` entry met the water; a
// shotgun hit as hard through three metres of it as on land, and so did the mounted gun, sentries and the Gilded Pistol.

beforeAll(() => Promise.all([initPhysics(), initNavigation()]));

type Entity = MapDocument['entities'][number];
const block = (id: string, position: number[], size: number[], more: object = {}) => ({ id, kind: 'block', position, size, yaw: 0, material: null, tint: null, behaviour: 'solid', trigger: 'step', delaySeconds: 0.8, ...more }) as unknown as Entity;

/** A shooter at x 0 and a target at x 5, held still, `wet` metres of water between them from x 1 on. */
function stage(wet: number, extra: Entity[] = []) {
  const map = makeMap([], [[-30, 0, 0], [-30, 0, 15]]);
  map.entities.push(block('floor', [0, -1, 0], [120, 1, 60]), ...extra);
  if (wet > 0) map.entities.push({ id: 'pool', kind: 'water', position: [1 + wet / 2, 0, 0], size: [wet, 9, 20], liquid: 'water' } as unknown as Entity);
  const match = new Match(map, { ...DEFAULT_DEATHMATCH_RULES, respawnDelayTicks: 100_000 }, 7);
  const me = match.addHuman('me')!;
  const them = match.addHuman('them')!;
  const hold = (their = 5) => {
    me.move = { pos: { x: 0, y: 0, z: 0 }, velY: 0, grounded: true } as never;
    them.move = { pos: { x: their, y: 0, z: 0 }, velY: 0, grounded: true } as never;
    me.health = them.health = 10_000;
    them.armor = 0;
  };
  return { match, me, them, hold };
}

/** One pull of the trigger: what it took off the target, and the shot the match told of. */
function pull(gun: string, alt: boolean, wet: number, extra: Entity[] = [], their = 5) {
  const { match, me, them, hold } = stage(wet, extra);
  for (let i = 0; i < 430; i++) {
    hold(their);
    match.step();
  }
  hold(their);
  const def = getWeapon(gun);
  let shot: Extract<GameEvent, { e: 'shot' }> | undefined;
  if (def.slot === 0) {
    // (A mounted gun: its shot as the seat fires it, without the seat.)
    (match as unknown as { fire: (c: typeof me, d: typeof def, t: number) => void }).fire(me, def, match.tick);
  } else {
    me.weapons.set(weaponCode(def), { def, mag: def.magazine, reserve: 0 } as never);
    me.current = weaponCode(def);
    me.raiseTicks = 0;
    match.queueInputs(me.slot, [{ seq: 900, forward: 0, right: 0, yaw: Math.PI / 2, pitch: -0.1, buttons: alt ? BUTTON_ALT : BUTTON_FIRE } as never]);
  }
  if (def.slot === 0) me.yaw = Math.PI / 2;
  for (const e of match.step() as GameEvent[]) if (e.e === 'shot') shot = e;
  const damage = 10_000 - them.health;
  return { damage, shot: shot!, match };
}

/** Everything that fires shot or a cartridge down the plain ray's way: both triggers where both do. */
const GUNS: [string, boolean][] = [
  ['core.shotgun', false],
  ['core.shotgun', true],
  ['core.sawed_off', false],
  ['core.auto_shotgun', false],
  ['core.blunderbuss', false],
  ['core.net_scattergun', false],
  ['core.runebreaker', false],
  ['core.volley_carbine', false],
  ['core.volley_carbine', true],
  ['core.gilded_pistol', false],
];
/** Light, lightning, cold and force: water takes nothing from them (left as they are, 2027-01-02). */
const BEAMS = ['core.pulse_pistol', 'core.laser_rifle', 'core.railgun', 'core.arc_caster', 'core.freeze_ray', 'core.sentry_arc', 'core.nova6', 'core.laser_blaster', 'core.laser_cutter', 'core.lumen', 'core.repulsion'];

describe('shot and cartridges in water', () => {
  for (const [gun, alt] of GUNS) {
    it(`${gun}${alt ? ', second trigger' : ''}: weaker with every half metre, and nothing past its reach`, () => {
      const [dry, quarter, half, two] = [0, 0.25, 0.5, 2].map((w) => pull(gun, alt, w));
      expect(dry!.damage).toBeGreaterThan(0);
      expect(quarter!.damage).toBeLessThan(dry!.damage * 0.85);
      expect(half!.damage).toBeLessThan(quarter!.damage);
      expect(half!.damage).toBeGreaterThan(0);
      expect(two!.damage).toBe(0);
      // Spent in the water: no hit told of (so no marker), every pellet's end short of the far side.
      expect(two!.shot.hit.every((h) => h === null)).toBe(true);
      for (const [x] of two!.shot.to) expect(x).toBeLessThan(2.1);
    });
  }
  it('the mounted gun as the machine gun in the hand: through two metres, not through four', () => {
    const aim = (wet: number) => {
      const { match, me, them, hold } = stage(wet);
      for (let i = 0; i < 430; i++) {
        hold(6);
        match.step();
      }
      hold(6);
      me.yaw = Math.PI / 2;
      me.pitch = -0.08;
      let took = 0;
      for (let i = 0; i < 10; i++) (match as unknown as { fire: (c: typeof me, d: ReturnType<typeof getWeapon>, t: number) => void }).fire(me, getWeapon('core.mount_mg'), match.tick);
      took = 10_000 - them.health;
      match.destroy();
      return took;
    };
    const [dry, two, four] = [aim(0), aim(2), aim(4)];
    expect(two).toBeGreaterThan(0);
    expect(two).toBeLessThan(dry! * 0.6);
    expect(four).toBe(0);
  });
  it('a sentry too', () => {
    const took = (wet: number) => {
      const { match, me, them, hold } = stage(wet, [{ id: 'gun', kind: 'mount', model: 'sentry', position: [0, 0, 0], yaw: Math.PI / 2, faction: null, respawnSeconds: null } as unknown as Entity]);
      let sum = 0;
      let fired = 0;
      for (let i = 0; i < 500; i++) {
        hold();
        me.move.pos = { x: -50, y: 0, z: 25 };
        for (const e of match.step() as GameEvent[]) if (e.e === 'shot' && e.w === 'core.sentry_gun') fired++;
        sum += 10_000 - them.health;
      }
      match.destroy();
      expect(fired).toBeGreaterThan(5);
      return sum / fired;
    };
    const [dry, half, two] = [took(0), took(0.5), took(2)];
    expect(half).toBeLessThan(dry! * 0.6);
    expect(half).toBeGreaterThan(0);
    expect(two).toBe(0);
  });
  it('what stands behind the water is not struck past their reach', () => {
    const crate = (wet: number) => {
      const r = pull('core.shotgun', false, wet, [block('crate', [4, 0, 0], [0.5, 2, 2], { behaviour: 'breakable' })], 12);
      const ends = r.shot.to.map(([x]) => x);
      r.match.destroy();
      return ends;
    };
    expect(Math.max(...crate(0))).toBeGreaterThan(3.7);
    expect(Math.max(...crate(2))).toBeLessThan(2.1);
  });
  it('every gun of the arsenal that hits at once is a round, shot with a water energy, or a beam named here', () => {
    for (const def of Object.values(CORE_WEAPONS)) {
      if (def.kind !== 'hitscan') continue;
      const ways = [!!gunplayOf(def).ballistic, def.waterEnergy !== undefined, BEAMS.includes(def.id)].filter(Boolean).length;
      expect([def.id, ways]).toEqual([def.id, 1]);
    }
  });
});
