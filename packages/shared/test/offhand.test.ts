// The shield arm (docs/ARSENAL.md, "The shield arm"): a shield worn on the left arm beside a one-handed blade guards
// as if it were in hand, and others are told which shield to draw there (the snapshot's `oh`).
import { beforeAll, describe, expect, it } from 'vitest';
import { BUTTON_FIRE, CORE_WEAPONS, DEFAULT_TDM_RULES, getWeapon, initPhysics, weaponCode } from '../src/index.ts';
import { shieldGuard, offhandShield, sideShield } from '../src/sim/offhand.ts';
import { Match, initNavigation, type Combatant } from '../src/match.ts';
import { bodyToWorld } from '../src/sim/hitbox.ts';
import type { Vec3 } from '../src/math.ts';
import { makeMap } from './helpers.ts';

beforeAll(() => Promise.all([initPhysics(), initNavigation()]));

const rules = { ...DEFAULT_TDM_RULES, respawnDelayTicks: 100_000, scoreLimit: 0, timeLimit: 0 };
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
const hold = (c: Combatant, id: string) => (c.current = weaponCode(getWeapon(id)));

describe('the shield arm (sim/offhand.ts)', () => {
  it('shields are worn on the arm and guard; blades take one beside them; nothing else does', () => {
    for (const d of Object.values(CORE_WEAPONS)) {
      if (d.offhand) expect(d.guard, d.id).toBeDefined();
      if (d.offhand) expect(d.withShield, d.id).toBeUndefined();
      if (d.withShield) expect(d.kind, d.id).toBe('melee');
    }
    const shield = getWeapon('core.gladiator_shield');
    const gladius = getWeapon('core.gladius');
    const rifle = getWeapon('core.rifle');
    expect(offhandShield(shield, [])).toBe(shield);
    expect(sideShield(shield, [shield])).toBeNull();
    expect(offhandShield(gladius, [rifle, shield, gladius])).toBe(shield);
    expect(sideShield(gladius, [rifle, shield, gladius])).toBe(shield);
    expect(offhandShield(gladius, [rifle, gladius])).toBeNull();
    expect(offhandShield(rifle, [rifle, shield])).toBeNull();
    expect(shieldGuard(gladius, [shield, gladius])).toEqual(shield.guard);
    expect(shieldGuard(rifle, [shield, rifle])).toBeUndefined();
  });

  it('a gladius with a shield carried guards from in front and shows the shield to others; a rifle does not', () => {
    const match = new Match(yard(), rules);
    const me = match.addHuman('me')!;
    const others = [match.addHuman('b')!, match.addHuman('c')!];
    for (let i = 0; i < 3; i++) match.step();
    const foe = others.find((c) => match.hostile(me, c))!;
    const mate = others.find((c) => !match.hostile(me, c))!;
    at(mate, 30, 2);
    // No spread: the foe's round goes where it is aimed (docs/GUNPLAY_SPEC.md "Shields that block": the shield is a hit shape).
    const m = match as unknown as { spreadDir(d: Vec3): Vec3; eyeOf(c: Combatant): Vec3; shotBody(c: Combatant): { feet: Vec3; yaw: number; scale: number; shield: { x: number; y: number; z: number } | null } };
    m.spreadDir = (d) => d;
    let seq = 0;
    /** The foe fires its pistol once at `to` (world); what it took off me. */
    const shoot = (to: Vec3) => {
      const before = me.health;
      for (let t = 0; t < 30; t++) {
        const e = m.eyeOf(foe);
        const yaw = Math.atan2(to.x - e.x, to.z - e.z);
        const pitch = Math.atan2(to.y - e.y, Math.hypot(to.x - e.x, to.z - e.z));
        match.queueInputs(foe.slot, [{ seq: ++seq, forward: 0, right: 0, yaw, pitch, buttons: t === 0 ? BUTTON_FIRE : 0 }]);
        match.step();
      }
      return before - me.health;
    };
    const shieldAt = () => {
      const b = m.shotBody(me);
      return b.shield ? bodyToWorld(b, b.shield.x, b.shield.y, b.shield.z, true) : null;
    };
    const pub = () => match.playerSnapshots().find((p) => p.s === me.slot)!;
    give(foe, 'core.pistol');
    give(me, 'core.rifle');
    give(me, 'core.gladiator_shield');
    give(me, 'core.gladius');
    at(me, 4, 8);
    at(foe, 10, 8);
    me.yaw = Math.PI / 2;
    me.health = 1000;
    const front = shoot(shieldAt()!);
    expect(pub().oh).toBe(weaponCode(getWeapon('core.gladiator_shield')));
    me.yaw = -Math.PI / 2;
    const back = shoot({ x: 4, y: 1.2, z: 8 });
    expect(back).toBeGreaterThan(0);
    expect(front).toBeCloseTo(back * (1 - getWeapon('core.gladiator_shield').guard!.block), 1);
    // A rifle in hand: the shield is carried, not worn (no shape, nothing for others to draw).
    hold(me, 'core.rifle');
    me.yaw = Math.PI / 2;
    expect(shieldAt()).toBeNull();
    expect(pub().oh).toBeUndefined();
    // The shield in hand by itself: its own guard, and no `oh` (it is `w`).
    hold(me, 'core.gladiator_shield');
    expect(pub().oh).toBeUndefined();
    expect(pub().w).toBe(weaponCode(getWeapon('core.gladiator_shield')));
    match.destroy();
  });
});
