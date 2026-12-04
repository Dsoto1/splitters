// Shields that block (docs/GUNPLAY_SPEC.md, "Shields that block"; owner, 2026-11-30): a shield on the off arm is a hit
// shape of its own. Rounds, pellets, thrown things, melee and blasts that meet its face from the front lose its block
// share (blasts since "Shields wear down and break", 2026-12-04); shots from the side or behind still hurt; the riot shield blocks more than the wooden ones; the second
// trigger raises it in front (a little slower, no sprint); bots raise it; others see it raised (`sb`).
import { beforeAll, describe, expect, it } from 'vitest';
import { BOT_DIFFICULTIES, BUTTON_ALT, BUTTON_FIRE, BUTTON_SPRINT, CORE_BOT_PROFILES, DEFAULT_TDM_RULES, getWeapon, initPhysics, weaponCode } from '../src/index.ts';
import { SHIELD_ZONE, bodyToWorld, lastHit, type ShieldShape } from '../src/sim/hitbox.ts';
import { SHIELD_RAISE_MOVE, raisableShield } from '../src/sim/offhand.ts';
import { shieldShape } from '../src/sim/shieldShape.ts';
import { rayTarget, type ShotTarget } from '../src/sim/weapons.ts';
import { lookHitbox } from '../src/sim/lookHitbox.ts';
import { shapesFor } from '../src/sim/hitbox.ts';
import { Match, initNavigation, type Combatant } from '../src/match.ts';
import type { Vec3 } from '../src/math.ts';
import { makeMap } from './helpers.ts';

beforeAll(() => Promise.all([initPhysics(), initNavigation()]));

const rules = { ...DEFAULT_TDM_RULES, respawnDelayTicks: 100_000, scoreLimit: 0, timeLimit: 0 };
/** A 40 × 16 m walled yard. */
const yard = () => {
  const tiles = [];
  for (let x = 0; x < 5; x++) for (let y = 0; y < 2; y++) tiles.push({ id: `y${x}_${y}`, tile: 'core.yard', x, y, z: 0, rotation: 0 as const });
  return makeMap(tiles, [[0, 0, 4]]);
};
const at = (c: Combatant, x: number, z: number) => (c.move = { pos: { x, y: 0, z }, velY: 0, grounded: true });
const give = (c: Combatant, id: string) => {
  const def = getWeapon(id);
  c.weapons.set(weaponCode(def), { def, mag: def.magazine, reserve: def.reserveMax, alt: def.alt?.max ?? 0 });
  c.current = weaponCode(def);
  c.raiseTicks = 0;
};
const drop = (c: Combatant, id: string) => c.weapons.delete(weaponCode(getWeapon(id)));

interface Inner {
  shotBody(c: Combatant): ShotTarget & { shield: ShieldShape | null };
  eyeOf(c: Combatant): Vec3;
  splash(at: Vec3, radius: number, damage: number, edge: number, owner: Combatant | null, weapon: string, selfScale: number): void;
  spreadDir(dir: Vec3, spread: number): Vec3;
}
const inner = (m: Match) => m as unknown as Inner;

function duel() {
  const match = new Match(yard(), rules);
  const me = match.addHuman('me')!;
  const others = [match.addHuman('b')!, match.addHuman('c')!];
  for (let i = 0; i < 3; i++) match.step();
  const foe = others.find((c) => match.hostile(me, c))!;
  const mate = others.find((c) => !match.hostile(me, c))!;
  // Out of the way, and no spread: each round goes exactly where it is aimed.
  at(mate, 30, 2);
  inner(match).spreadDir = (d) => d;
  return { match, me, foe };
}

/** Yaw and pitch from `from` to `to` (viewDirection's convention). */
const aimAt = (from: Vec3, to: Vec3) => {
  const dx = to.x - from.x, dy = to.y - from.y, dz = to.z - from.z;
  return { yaw: Math.atan2(dx, dz), pitch: Math.atan2(dy, Math.hypot(dx, dz)) };
};

let seq = 1000;
/** Step the match `n` ticks, `me` holding `myButtons` (the raise), the foe firing once at `target` on the first. */
function shootAt(match: Match, me: Combatant, foe: Combatant, target: Vec3 | null, myButtons = 0, n = 30): number {
  const before = me.health;
  for (let t = 0; t < n; t++) {
    match.queueInputs(me.slot, [{ seq: ++seq, forward: 0, right: 0, yaw: me.yaw, pitch: 0, buttons: myButtons }]);
    const aim = target ? aimAt(inner(match).eyeOf(foe), target) : { yaw: foe.yaw, pitch: 0 };
    match.queueInputs(foe.slot, [{ seq: ++seq, forward: 0, right: 0, ...aim, buttons: target && t === 0 ? BUTTON_FIRE : 0 }]);
    match.step();
  }
  return before - me.health;
}

/** Where `c`'s shield's centre is in the world now (its hit shape), or null. */
function shieldCentre(match: Match, c: Combatant): Vec3 | null {
  const b = inner(match).shotBody(c);
  return b.shield ? bodyToWorld({ ...b, yaw: b.yaw ?? 0, scale: b.scale ?? 1, stance: b.stance ?? 0 }, b.shield.x, b.shield.y, b.shield.z, true) : null;
}

describe('the shield as a hit shape (sim/hitbox.ts, sim/shieldShape.ts)', () => {
  const { box } = lookHitbox(undefined);
  const stand = shapesFor(box, 0);
  const body = (shield: ShieldShape | null): ShotTarget => ({ slot: 1, feet: { x: 0, y: 0, z: 0 }, box, yaw: 0, stance: 0, scale: 1, shield });
  const gladiator = getWeapon('core.gladiator_shield');
  const rest = shieldShape(gladiator, false, stand)!;
  const up = shieldShape(gladiator, true, stand)!;
  // The body faces +z; its left is -x.
  const centre = { x: rest.x, y: rest.y, z: rest.z };

  it('a round from the front meets the shield face before the body (zone 4); without a shield it meets the body', () => {
    const o = { x: centre.x, y: centre.y, z: 8 };
    const d = { x: 0, y: 0, z: -1 };
    const t = rayTarget(o, d, body(rest));
    expect(t).not.toBeNull();
    expect(lastHit.zone).toBe(SHIELD_ZONE);
    expect(t!).toBeCloseTo(8 - rest.z - Math.tan(rest.turn) * 0, 0);
    const bare = rayTarget(o, d, body(null));
    expect(lastHit.zone).not.toBe(SHIELD_ZONE);
    expect(bare === null || bare > t!).toBe(true);
  });

  it('a round from the side or behind passes the shield by and strikes the body', () => {
    // From the left side, level, at the shield's height: edge-on to its face, so it isn't met there.
    for (const [o, d] of [
      [{ x: -8, y: centre.y, z: 0 }, { x: 1, y: 0, z: 0 }],
      [{ x: 8, y: centre.y, z: 0 }, { x: -1, y: 0, z: 0 }],
      [{ x: centre.x, y: centre.y, z: -8 }, { x: 0, y: 0, z: 1 }],
    ] as const) {
      const t = rayTarget(o, d, body(rest));
      expect(t).not.toBeNull();
      expect(lastHit.zone).not.toBe(SHIELD_ZONE);
    }
  });

  it('carried at the side it covers the left of the body; raised it covers the middle and the face', () => {
    const front = (x: number, y: number, s: ShieldShape) => {
      rayTarget({ x, y, z: 8 }, { x: 0, y: 0, z: -1 }, body(s));
      return lastHit.zone === SHIELD_ZONE;
    };
    const chest = 1.25;
    const head = stand.head!;
    expect(front(-0.3, chest, rest)).toBe(true);
    expect(front(0.15, chest, rest)).toBe(false);
    expect(front(head.x, head.y, rest)).toBe(false);
    expect(front(0.1, chest, up)).toBe(true);
    expect(front(head.x, head.y - 0.05, up)).toBe(true);
  });

  it('each shield is its own size; the riot shield blocks the most, the wooden ones less', () => {
    const block = (id: string) => getWeapon(id).guard!.block;
    expect(block('core.riot_shield')).toBeGreaterThan(block('core.gladiator_shield'));
    expect(block('core.riot_shield')).toBeGreaterThan(block('core.zulu_shield'));
    expect(block('core.gladiator_shield')).toBeGreaterThan(block('core.zulu_shield'));
    const riot = shieldShape(getWeapon('core.riot_shield'), false, stand)!;
    const zulu = shieldShape(getWeapon('core.zulu_shield'), false, stand)!;
    expect(riot.hh * 2).toBeCloseTo(getWeapon('core.riot_shield').guard!.size[1], 6);
    expect(zulu.hw).toBeLessThan(riot.hw);
    for (const id of ['core.riot_shield', 'core.gladiator_shield', 'core.zulu_shield', 'core.space_shield']) {
      const g = getWeapon(id).guard!;
      expect(g.block, id).toBeGreaterThan(0.5);
      expect(g.block, id).toBeLessThan(1);
      expect(g.size[0] * g.size[1], id).toBeGreaterThan(0.1);
    }
  });

  it('the second trigger raises a shield in hand, or beside a blade without a second trigger of its own', () => {
    const shield = getWeapon('core.gladiator_shield');
    expect(raisableShield(shield, [])).toBe(shield);
    expect(raisableShield(getWeapon('core.gladius'), [shield])).toBe(shield);
    expect(raisableShield(getWeapon('core.knife'), [shield])).toBe(shield);
    // The Spear keeps its throw: its shield stays at the side.
    expect(raisableShield(getWeapon('core.spear'), [shield])).toBeNull();
    expect(raisableShield(getWeapon('core.gladius'), [])).toBeNull();
    expect(raisableShield(getWeapon('core.rifle'), [shield])).toBeNull();
  });
});

describe('blocking in a match (server-authoritative: sim/match.ts)', () => {
  it('a round at the shield face from the front loses its block share; from behind and the side it does not', () => {
    const { match, me, foe } = duel();
    give(me, 'core.gladiator_shield');
    give(me, 'core.gladius');
    give(foe, 'core.pistol');
    at(me, 4, 8);
    at(foe, 12, 8);
    // Facing the foe (+x).
    me.yaw = Math.PI / 2;
    me.health = 1000;
    const front = shootAt(match, me, foe, shieldCentre(match, me));
    // Back to the foe: the same round at the middle of the back.
    me.yaw = -Math.PI / 2;
    const back = shootAt(match, me, foe, { x: 4, y: 1.2, z: 8 });
    expect(back).toBeGreaterThan(0);
    expect(front).toBeCloseTo(back * (1 - getWeapon('core.gladiator_shield').guard!.block), 1);
    // Side on (the shield arm toward the foe, its face square ahead): the round strikes the arm or body, in full.
    me.yaw = 0;
    const side = shootAt(match, me, foe, { x: 4, y: 1.2, z: 8 });
    expect(side).toBeGreaterThan(front * 2);
    match.destroy();
  });

  it('the riot shield stops more of the same round than the wooden ones', () => {
    const loss = (id: string) => {
      const { match, me, foe } = duel();
      give(me, id);
      give(foe, 'core.pistol');
      at(me, 4, 8);
      at(foe, 12, 8);
      me.yaw = Math.PI / 2;
      me.health = 1000;
      const n = shootAt(match, me, foe, shieldCentre(match, me));
      match.destroy();
      return n;
    };
    const riot = loss('core.riot_shield');
    const gladiator = loss('core.gladiator_shield');
    const zulu = loss('core.zulu_shield');
    expect(riot).toBeGreaterThan(0);
    expect(riot).toBeLessThan(gladiator);
    expect(gladiator).toBeLessThan(zulu);
    expect(riot / gladiator).toBeCloseTo((1 - 0.9) / (1 - 0.75), 1);
  });

  it('pellets that meet the face are blocked each', () => {
    const { match, me, foe } = duel();
    give(me, 'core.riot_shield');
    give(foe, 'core.shotgun');
    at(me, 4, 8);
    at(foe, 9, 8);
    me.health = 1000;
    me.yaw = Math.PI / 2;
    const front = shootAt(match, me, foe, shieldCentre(match, me), 0, 120);
    me.yaw = -Math.PI / 2;
    const back = shootAt(match, me, foe, { x: 4, y: 1.2, z: 8 }, 0, 120);
    expect(back).toBeGreaterThan(0);
    expect(front).toBeLessThan(back * 0.25);
    match.destroy();
  });

  it('a blast in front of the face loses the block share (shields wear down and break); one behind hurts in full', () => {
    const blast = (withShield: boolean, x: number) => {
      const { match, me, foe } = duel();
      give(me, withShield ? 'core.riot_shield' : 'core.rifle');
      at(me, 4, 8);
      at(foe, 14, 8);
      me.yaw = Math.PI / 2;
      me.health = 1000;
      inner(match).splash({ x, y: 1, z: 8 }, 4, 100, 10, foe, 'core.rocket_launcher', 1);
      const n = 1000 - me.health;
      match.destroy();
      return n;
    };
    const bare = blast(false, 5.6);
    expect(bare).toBeGreaterThan(0);
    expect(blast(true, 5.6)).toBeCloseTo(bare * (1 - getWeapon('core.riot_shield').guard!.block), 5);
    // Behind them (the shield faces the other way): in full.
    expect(blast(true, 2.4)).toBeCloseTo(blast(false, 2.4), 5);
  });

  it('a melee strike that meets the shield face is blocked; one from behind is not', () => {
    const { match, me, foe } = duel();
    give(me, 'core.gladiator_shield');
    give(me, 'core.gladius');
    give(foe, 'core.gladius');
    at(me, 4, 8);
    at(foe, 5.4, 8);
    me.health = 1000;
    me.yaw = Math.PI / 2;
    const front = shootAt(match, me, foe, shieldCentre(match, me), 0, 90);
    // Behind them: the swing at their back.
    at(foe, 2.6, 8);
    const back = shootAt(match, me, foe, { x: 4, y: 1.2, z: 8 }, 0, 90);
    expect(back).toBeGreaterThan(0);
    expect(front).toBeCloseTo(back * (1 - getWeapon('core.gladiator_shield').guard!.block), 1);
    match.destroy();
  });

  it('raised on the second trigger it covers the chest; it shows (`sb`), slows you a little and stops a sprint', () => {
    const { match, me, foe } = duel();
    give(me, 'core.gladiator_shield');
    give(me, 'core.gladius');
    give(foe, 'core.pistol');
    at(me, 4, 8);
    at(foe, 12, 8);
    me.yaw = Math.PI / 2;
    me.health = 1000;
    // The right of the chest, from the front: open at the side, covered raised.
    const chest = (c: Combatant) => bodyToWorld({ feet: c.move.pos, yaw: c.yaw, scale: inner(match).shotBody(c).scale ?? 1 }, 0.12, 1.25, 0.1, true);
    const open = shootAt(match, me, foe, chest(me), 0);
    const raised = shootAt(match, me, foe, chest(me), BUTTON_ALT);
    expect(me.shieldUp).toBe(true);
    expect(match.playerSnapshots().find((p) => p.s === me.slot)!.sb).toBe(1);
    expect(open).toBeGreaterThan(0);
    expect(raised).toBeLessThan(open * 0.5);
    shootAt(match, me, foe, null, 0, 1);
    expect(me.shieldUp).toBe(false);
    expect(match.playerSnapshots().find((p) => p.s === me.slot)!.sb).toBeUndefined();
    match.destroy();

    // Running forward: raised is SHIELD_RAISE_MOVE of the speed, and a sprint held doesn't happen.
    const run = (buttons: number) => {
      const s = duel();
      give(s.me, 'core.gladiator_shield');
      give(s.me, 'core.gladius');
      at(s.me, 4, 8);
      at(s.foe, 30, 14);
      for (let t = 0; t < 40; t++) {
        s.match.queueInputs(s.me.slot, [{ seq: ++seq, forward: 1, right: 0, yaw: Math.PI / 2, pitch: 0, buttons }]);
        s.match.step();
      }
      const out = { x: s.me.move.pos.x - 4, sprint: !!s.me.move.sprint };
      s.match.destroy();
      return out;
    };
    const walk = run(0);
    const up = run(BUTTON_ALT);
    const upSprint = run(BUTTON_ALT | BUTTON_SPRINT);
    expect(up.x / walk.x).toBeCloseTo(SHIELD_RAISE_MOVE, 1);
    expect(upSprint.sprint).toBe(false);
    expect(upSprint.x).toBeCloseTo(up.x, 3);
  });

  it('a gun in hand leaves the shield on the back: no shape, no block', () => {
    const { match, me, foe } = duel();
    give(me, 'core.gladiator_shield');
    give(me, 'core.rifle');
    expect(inner(match).shotBody(me).shield).toBeNull();
    drop(me, 'core.gladiator_shield');
    give(me, 'core.gladius');
    expect(inner(match).shotBody(me).shield).toBeNull();
    void foe;
    match.destroy();
  });

  it('a bot with a blade and a shield raises it at a target close by', () => {
    const match = new Match(yard(), { ...rules, friendlyFire: 'off' });
    const me = match.addHuman('me')!;
    const bot = match.addBot('B', CORE_BOT_PROFILES[0]!, BOT_DIFFICULTIES.normal)!;
    for (let i = 0; i < 3; i++) match.step();
    if (!match.hostile(me, bot)) {
      match.destroy();
      throw new Error('the bot should be on the other team');
    }
    // (Its spawn guns taken away: it fights with what it has.)
    bot.weapons.clear();
    give(bot, 'core.gladiator_shield');
    give(bot, 'core.gladius');
    at(me, 6, 8);
    at(bot, 14, 8);
    me.health = 100_000;
    let raised = 0;
    for (let t = 0; t < 240; t++) {
      match.queueInputs(me.slot, [{ seq: ++seq, forward: 0, right: 0, yaw: Math.PI / 2, pitch: 0, buttons: 0 }]);
      match.step();
      if (bot.shieldUp) raised++;
    }
    expect(raised).toBeGreaterThan(60);
    match.destroy();
  });
});
