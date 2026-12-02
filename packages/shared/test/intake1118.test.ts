// The weapons intake of 2026-11-18 (docs/ARSENAL.md): the Heart Taser's healing slime and the Space Shield's guard.
import { beforeAll, describe, expect, it } from 'vitest';
import { BUTTON_FIRE, DEFAULT_TDM_RULES, getWeapon, initPhysics, weaponCode } from '../src/index.ts';
import { Match, initNavigation, type Combatant } from '../src/match.ts';
import { bodyToWorld } from '../src/sim/hitbox.ts';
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
  c.weapons.set(weaponCode(def), { def, mag: def.magazine, reserve: def.reserveMax, alt: 0 });
  c.current = weaponCode(def);
  c.raiseTicks = 0;
};

function three() {
  const match = new Match(yard(), rules);
  const me = match.addHuman('me')!;
  const others = [match.addHuman('b')!, match.addHuman('c')!];
  for (let i = 0; i < 3; i++) match.step();
  const mate = others.find((c) => !match.hostile(me, c))!;
  const foe = others.find((c) => match.hostile(me, c))!;
  return { match, me, mate, foe };
}

describe('Heart Taser', () => {
  it('its slime finds a hurt teammate and heals them 25; it passes through an enemy unharmed', () => {
    const { match, me, mate, foe } = three();
    expect(mate).toBeDefined();
    give(me, 'core.heart_taser');
    mate.health = 50;
    foe.health = 100;
    let seq = 0;
    const hold = () => {
      at(me, 4, 8);
      // The teammate a little off the line of fire (the slime turns to them); the enemy straight ahead, nearer.
      at(foe, 7, 8);
      at(mate, 12, 9.5);
    };
    for (let t = 0; t < 10; t++) {
      hold();
      match.queueInputs(me.slot, [{ seq: ++seq, forward: 0, right: 0, yaw: Math.PI / 2, pitch: 0.05, buttons: 0 }]);
      match.step();
    }
    hold();
    match.queueInputs(me.slot, [{ seq: ++seq, forward: 0, right: 0, yaw: Math.PI / 2, pitch: 0.05, buttons: BUTTON_FIRE }]);
    match.step();
    for (let t = 0; t < 120; t++) {
      hold();
      match.queueInputs(me.slot, [{ seq: ++seq, forward: 0, right: 0, yaw: Math.PI / 2, pitch: 0.05, buttons: 0 }]);
      match.step();
    }
    expect(foe.health).toBe(100);
    expect(mate.health).toBe(75);
  });
});

describe('Space Shield', () => {
  it('in hand, a round at its face from the front loses 80 %; from behind, or with a gun in hand, nothing is blocked', () => {
    const { match, me, mate, foe } = three();
    at(mate, 30, 2);
    const m = match as unknown as { spreadDir(d: Vec3): Vec3; eyeOf(c: Combatant): Vec3; shotBody(c: Combatant): { feet: Vec3; yaw: number; scale: number; shield: { x: number; y: number; z: number } | null } };
    m.spreadDir = (d) => d;
    let seq = 0;
    const shoot = (to: Vec3) => {
      const before = me.health;
      for (let t = 0; t < 30; t++) {
        const e = m.eyeOf(foe);
        match.queueInputs(foe.slot, [{ seq: ++seq, forward: 0, right: 0, yaw: Math.atan2(to.x - e.x, to.z - e.z), pitch: Math.atan2(to.y - e.y, Math.hypot(to.x - e.x, to.z - e.z)), buttons: t === 0 ? BUTTON_FIRE : 0 }]);
        match.step();
      }
      return before - me.health;
    };
    give(foe, 'core.pistol');
    give(me, 'core.space_shield');
    at(me, 4, 8);
    at(foe, 10, 8);
    me.yaw = Math.PI / 2; // facing +x, the foe
    me.health = 1000;
    const b = m.shotBody(me);
    const front = shoot(bodyToWorld(b, b.shield!.x, b.shield!.y, b.shield!.z, true));
    me.yaw = -Math.PI / 2; // back to the foe
    const back = shoot({ x: 4, y: 1.2, z: 8 });
    expect(back).toBeGreaterThan(0);
    expect(getWeapon('core.space_shield').guard!.block).toBe(0.8);
    expect(front).toBeCloseTo(back * 0.2, 1);
    give(me, 'core.rifle');
    expect(m.shotBody(me).shield).toBeNull();
  });
});
