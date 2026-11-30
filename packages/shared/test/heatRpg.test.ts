// The Heat-Seeker (owner, 2026-11-28; docs/ARSENAL.md, "Heat-Seeker"): the RPG firing one rocket with the Swarm
// Launcher's homing. Aimed past an enemy, it turns onto them; the Rocket Launcher's rocket, aimed the same, flies on.
import { beforeAll, describe, expect, it } from 'vitest';
import { BUTTON_FIRE, DEFAULT_TDM_RULES, getWeapon, initPhysics, weaponCode } from '../src/index.ts';
import { Match, initNavigation, type Combatant } from '../src/match.ts';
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

/** Fire `weapon` straight along +x from (4, 8) with an enemy at (26, 10.5), 2.5 m off the line (the Rocket Launcher's blast at the far wall is 14 m from them): the enemy's health after. */
function shot(weapon: string): number {
  const match = new Match(yard(), rules);
  const me = match.addHuman('me')!;
  const others = [match.addHuman('b')!, match.addHuman('c')!];
  for (let i = 0; i < 3; i++) match.step();
  const foe = others.find((c) => match.hostile(me, c))!;
  const mate = others.find((c) => c !== foe)!;
  give(me, weapon);
  foe.health = 100;
  let seq = 0;
  const hold = () => {
    at(me, 4, 8);
    at(foe, 26, 10.5);
    at(mate, 2, 2);
  };
  const step = (buttons: number) => {
    hold();
    match.queueInputs(me.slot, [{ seq: ++seq, forward: 0, right: 0, yaw: Math.PI / 2, pitch: 0, buttons }]);
    match.step();
  };
  for (let t = 0; t < 10; t++) step(0);
  step(BUTTON_FIRE);
  for (let t = 0; t < 150; t++) step(0);
  const left = foe.health;
  match.destroy();
  return left;
}

describe('Heat-Seeker (core.heat_rpg)', () => {
  it('is the RPG with the homing of the Swarm Launcher, one rocket at a time', () => {
    const d = getWeapon('core.heat_rpg');
    expect(d.view.model).toBe(getWeapon('core.blast_rockets').view.model);
    expect(d.projectile?.homing).toBeDefined();
    expect(d.projectile!.homing!.turnRate).toBeLessThan(getWeapon('core.swarm').projectile!.homing!.turnRate);
    expect(d.pellets ?? 1).toBeLessThanOrEqual(1);
    expect(d.magazine).toBe(1);
  });

  it('turns onto an enemy it was fired past; a Rocket Launcher fired the same way misses', () => {
    expect(shot('core.heat_rpg')).toBeLessThan(100);
    expect(shot('core.rockets')).toBe(100);
  });
});
