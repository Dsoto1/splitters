// The shield arm (docs/ARSENAL.md, "The shield arm"): a shield worn on the left arm beside a one-handed blade guards
// as if it were in hand, and others are told which shield to draw there (the snapshot's `oh`).
import { beforeAll, describe, expect, it } from 'vitest';
import { CORE_WEAPONS, DEFAULT_TDM_RULES, getWeapon, initPhysics, weaponCode } from '../src/index.ts';
import { shieldGuard, offhandShield, sideShield } from '../src/sim/offhand.ts';
import { Match, initNavigation, type Combatant } from '../src/match.ts';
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
    const hit = (n: number) => (match as unknown as { damage(v: Combatant, a: number, k: Combatant, w: string): void }).damage(me, n, foe, 'core.rifle');
    const pub = () => match.playerSnapshots().find((p) => p.s === me.slot)!;
    give(me, 'core.rifle');
    give(me, 'core.gladiator_shield');
    give(me, 'core.gladius');
    at(me, 4, 8);
    at(foe, 10, 8);
    me.yaw = Math.PI / 2;
    me.health = 100;
    hit(50);
    expect(me.health).toBeCloseTo(100 - 50 * (1 - getWeapon('core.gladiator_shield').guard!.block), 5);
    expect(pub().oh).toBe(weaponCode(getWeapon('core.gladiator_shield')));
    me.yaw = -Math.PI / 2;
    me.health = 100;
    hit(50);
    expect(me.health).toBeCloseTo(50, 5);
    hold(me, 'core.rifle');
    me.yaw = Math.PI / 2;
    me.health = 100;
    hit(50);
    expect(me.health).toBeCloseTo(50, 5);
    expect(pub().oh).toBeUndefined();
    // The shield in hand by itself: its own guard, and no `oh` (it is `w`).
    hold(me, 'core.gladiator_shield');
    expect(pub().oh).toBeUndefined();
    expect(pub().w).toBe(weaponCode(getWeapon('core.gladiator_shield')));
    match.destroy();
  });
});
