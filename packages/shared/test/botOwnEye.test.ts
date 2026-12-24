/**
 * Bots shoot and throw from their own eye (docs/BOTS.md, "Its own eye"): the match starts a round or a throw at the
 * body's eye, which is lower on a small body and higher on a large one.
 */
import { beforeAll, describe, expect, it } from 'vitest';
import { BOT_DIFFICULTIES, CORE_BOT_PROFILES, DEFAULT_RULES, getWeapon, initPhysics, weaponCode, type Vec3 } from '../src/index.ts';
import { Match, initNavigation } from '../src/match.ts';
import { STANCES } from '../src/sim/constants.ts';
import { THROWABLE_DEFS, throwableWeaponId } from '../src/sim/weapons.ts';
import { makeMap } from './helpers.ts';
import { loaded } from './kit20.ts';

beforeAll(() => Promise.all([initPhysics(), initNavigation()]));
type Any = any; // eslint-disable-line @typescript-eslint/no-explicit-any

/** A bot of body size `size` on a yard 40 m long, and an enemy player well out of the way. */
function scene(size: number, w = 3) {
  const t = [];
  for (let x = 0; x < 5; x++) for (let z = 0; z < w; z++) t.push({ id: `y${x}_${z}`, tile: 'core.yard', x, y: z, z: 0, rotation: 0 });
  const m: Any = new Match(loaded(makeMap(t as Any, [[0, 0, 0], [36, 0, 0]])), { ...DEFAULT_RULES['core.tdm'], teamSizes: [1, 1], scoreLimit: 0, timeLimitSeconds: 0 } as Any, 2);
  const foe = m.addHuman('far')!;
  const bot = m.addBot('bot', CORE_BOT_PROFILES[3]!, BOT_DIFFICULTIES.normal, true);
  for (let i = 0; i < 3; i++) m.step();
  bot.size = size;
  const z = w > 1 ? 8 : 0;
  bot.move = { ...bot.move, pos: { x: 4, y: 0, z }, velY: 0 };
  const def = getWeapon('core.rifle');
  bot.weapons.clear();
  bot.weapons.set(weaponCode(def), { def, mag: 30, reserve: 90, alt: 0 });
  bot.current = weaponCode(def);
  const hide = () => (foe.move = { ...foe.move, pos: { x: 36, y: 0, z: 90 } });
  hide();
  return { m, foe, bot, z, hide };
}

describe.each([0.78, 1, 1.18])('a body of size %f', (size) => {
  it('shoots an enemy\'s Gravity Inverter in its way within a few rounds', () => {
    const { m, foe, bot, z, hide } = scene(size, 1);
    const id = m.nextProjectileId++;
    m.projectiles.push({ id, owner: foe.slot, by: foe, side: foe.faction, spec: THROWABLE_DEFS.inverter.projectile, weapon: throwableWeaponId('inverter'), pos: { x: 12, y: 0, z }, vel: { x: 0, y: 0, z: 0 }, ticksLeft: 1e9, age: 0, stuck: true, armAt: 0 });
    const brain = bot.bot;
    const act = brain.act;
    brain.act = function (v: Any, ...r: Any[]) {
      this.followPathTo = () => Math.PI / 2;
      try {
        return act.call(this, { ...v, others: [] }, ...r);
      } finally {
        delete this.followPathTo;
      }
    };
    let k = 0;
    for (; k < 60 * 12 && m.projectiles.some((p: Any) => p.id === id); k++) {
      hide();
      m.step();
    }
    const w = bot.weapons.get(bot.current);
    expect(k).toBeLessThan(60 * 12);
    expect(120 - w.mag - w.reserve).toBeLessThan(5);
  });

  it('notices an enemy\'s Gravity Inverter from its own eye, not over a wall it can\'t see over', () => {
    const { bot } = scene(size);
    const brain = bot.bot;
    const eyes: number[] = [];
    const mine = { id: 9, pos: { x: 6, y: 0, z: 0 }, ours: false, lifts: true };
    brain.noteMines({ tick: 10, mines: [mine], self: { slot: 1, pos: { x: 0, y: 0, z: 0 }, stance: 0, size }, physics: { lineOfSight: (eye: Vec3) => !eyes.push(eye.y) } });
    expect(eyes).toHaveLength(1);
    expect(eyes[0]).toBeCloseTo(STANCES[0].eye * size, 2);
  });

  it('looks level at a place as high as its own eye', () => {
    const { bot } = scene(size);
    const brain = bot.bot;
    let pitch = NaN;
    brain.turnToward = (_yaw: number, p: number) => (pitch = p);
    brain.lookAt({ self: { pos: { x: 0, y: 0, z: 0 }, stance: 0, size } }, { x: 5, y: STANCES[0].eye * size, z: 0 }, 0);
    expect(pitch).toBeCloseTo(0, 2);
  });

  /** How far along its way (m) a throw it plans at an enemy `d` m off first comes down, in the match's own flight. */
  function lands(kind: 'frag' | 'smoke', d: number, size: number): number {
    const { m, bot, z, hide } = scene(size);
    bot.throwable = kind;
    bot.throwables = 2;
    const brain = bot.bot;
    let seen: Any = null;
    const think = brain.think;
    brain.think = function (v: Any) {
      seen = v;
      return think.call(this, v);
    };
    m.step();
    const at: Vec3 = { x: 4 + d, y: 0, z };
    brain.throwPlan = null;
    brain.nextThrow = 0;
    bot.move = { ...bot.move, pos: { x: 4, y: 0, z }, velY: 0 };
    const view = { ...seen, tick: m.tick, self: { ...seen.self, pos: bot.move.pos, size }, throwable: kind, throwables: 2 };
    if (kind === 'smoke') brain.smokeScreen(view, at);
    else {
      brain.rng = () => 0;
      brain.targetMount = null;
      brain.heard = null;
      brain.lastKnown = { pos: at, tick: m.tick - 60 };
      brain.considerGrenade({ ...view, physics: Object.create(view.physics, { lineOfSight: { value: () => false } }) }, undefined);
    }
    const plan = brain.throwPlan;
    expect(plan).not.toBeNull();
    bot.yaw = plan.yaw;
    bot.pitch = plan.pitch;
    const spec = THROWABLE_DEFS[kind].projectile;
    m.launch(bot, spec, throwableWeaponId(kind), 0.12);
    const p = m.projectiles[m.projectiles.length - 1];
    for (let k = 0; k < 240; k++) {
      hide();
      m.step();
      if (p.pos.y < 0.25 || p.stuck) break;
    }
    return p.pos.x - 4;
  }
  it.each([['frag', 12], ['frag', 18], ['smoke', 14]] as const)('throws a %s at %i m as true as a full-size body', (kind, d) => {
    expect(Math.abs(lands(kind, d, size) - lands(kind, d, 1))).toBeLessThan(0.25);
  });
});
