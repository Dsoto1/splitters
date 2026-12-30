import { beforeAll, describe, expect, it } from 'vitest';
import { DEFAULT_DEATHMATCH_RULES, getWeapon, initPhysics, weaponCode } from '../src/index.ts';
import { CHARACTER_LOADOUTS, thematicLoadout, withThematic } from '../src/sim/characterLoadouts.ts';
import { Match, initNavigation, type Combatant } from '../src/match.ts';
import { makeMap } from './helpers.ts';

beforeAll(() => Promise.all([initPhysics(), initNavigation()]));

/** Thematic default loadouts (owner, 2026-11-28; docs/CHARACTERS.md, "Thematic loadouts"): a manifest's `loadout`. */
describe('thematic loadouts (sim/characterLoadouts.ts)', () => {
  const yard = () => {
    const tiles = [];
    for (let x = 0; x < 3; x++) for (let y = 0; y < 3; y++) tiles.push({ id: `y${x}_${y}`, tile: 'core.yard', x, y, z: 0, rotation: 0 as const });
    return makeMap(tiles, [[0, 0, 0]]);
  };

  it('every loadout names 1 to 4 hand-held weapons, each once', () => {
    expect(Object.keys(CHARACTER_LOADOUTS).length).toBeGreaterThan(10);
    for (const [look, ids] of Object.entries(CHARACTER_LOADOUTS)) {
      expect(ids.length, look).toBeGreaterThan(0);
      expect(ids.length, look).toBeLessThanOrEqual(4);
      expect(new Set(ids).size, look).toBe(ids.length);
      for (const id of ids) expect(getWeapon(id).slot, `${look} ${id}`).toBeGreaterThanOrEqual(1);
    }
    expect(CHARACTER_LOADOUTS['core.gladiator']).toEqual(['core.gladiator_shield', 'core.gladius']);
    expect(CHARACTER_LOADOUTS['core.zuluwarrior']).toEqual(['core.zulu_shield', 'core.spear']);
  });

  it('nobody starts with a weapon that kills at one hit anywhere (the Gilded Pistol: it is a prize, not a start)', () => {
    for (const [look, ids] of Object.entries(CHARACTER_LOADOUTS)) for (const id of ids) expect(getWeapon(id).damage, `${look}: ${id}`).toBeLessThan(500);
  });

  it('takes the place of the kit\'s weapons in its slots, the rest stays, the last one at the end', () => {
    const kit = ['core.knife', 'core.pistol', 'core.rifle'];
    expect(withThematic(kit, null)).toBe(kit);
    expect(withThematic(kit, 'core.nobody')).toBe(kit);
    expect(thematicLoadout('toString')).toBeNull();
    const out = withThematic(kit, 'core.gladiator');
    const slots = new Set(['core.gladiator_shield', 'core.gladius'].map((id) => getWeapon(id).slot));
    expect(out.slice(-2)).toEqual(['core.gladiator_shield', 'core.gladius']);
    for (const id of kit) expect(out.includes(id)).toBe(!slots.has(getWeapon(id).slot));
  });

  it('a gladiator spawns with the gladius in hand; a player\'s Try it still wins', () => {
    const match = new Match(yard(), DEFAULT_DEATHMATCH_RULES);
    const me = match.addHuman('me', 'core.gladiator')!;
    match.step();
    const spawn = (match as unknown as { spawn(c: Combatant): void }).spawn.bind(match);
    spawn(me);
    expect(me.current).toBe(weaponCode(getWeapon('core.gladius')));
    expect(me.weapons.has(weaponCode(getWeapon('core.gladiator_shield')))).toBe(true);
    match.holdOnSpawn(me, 'core.sniper');
    spawn(me);
    expect(me.current).toBe(weaponCode(getWeapon('core.sniper')));
  });

  it('a character without one keeps the spawn kit', () => {
    const match = new Match(yard(), DEFAULT_DEATHMATCH_RULES);
    const me = match.addHuman('me')!;
    match.step();
    expect(thematicLoadout(me.look)).toBeNull();
    expect(me.weapons.has(weaponCode(getWeapon('core.gladius')))).toBe(false);
  });
});
