import { describe, expect, it } from 'vitest';
import { categoryItems, dealPickup, getItem, rollPickup, setThrowablePool, setThrowables, weaponSetList } from '../src/index.ts';

/**
 * The group 1 weapons join random spawns (owner, 2026-12-18; HANDOFF "group-1 weapons join random spawns"): the
 * Stormvolt, the Hyper Lumen and the Repulsion Cannon roll wherever a special weapon rolls (a random special pickup,
 * the host's mix-up, the Mixed set), and the Gravity Inverters wherever a set deals every grenade (Mixed) and in the
 * Sci-fi and Chaos sets' grenades (pickups and a life's spawn grenade alike). Standard matches deal no grenade pickups
 * (as placed), unchanged.
 */

const GROUP1 = ['core.weapon_stormvolt', 'core.weapon_lumen', 'core.weapon_repulsion'];
const set = (id: string) => weaponSetList().find((s) => s.id === id)!;

describe('group 1 in random spawns', () => {
  it('a random special pickup rolls each of the three in a seeded match', () => {
    const pool = categoryItems('special');
    for (const id of GROUP1) expect(pool.map((i) => i.id), id).toContain(id);
    const seen = new Set<string>();
    let last = pool[0]!;
    for (let n = 0; n < 200; n++) {
      last = rollPickup(1, 'pickup_special', n, pool, last);
      seen.add(last.id);
    }
    for (const id of GROUP1) expect(seen.has(id), id).toBe(true);
  });

  it('the Gravity Inverters are dealt in the Mixed, Sci-fi and Chaos sets, and in no other', () => {
    const inverter = getItem('core.inverter_mines')!;
    for (const id of ['mixed', 'scifi', 'chaos']) {
      const pool = setThrowablePool(set(id))!;
      expect(pool, id).toContain(inverter);
      // Every kind once a round of deals: the Inverters come up in the first.
      const dealt = Array.from({ length: pool.length }, (_, n) => dealPickup(5, 'pickup_grenade', n, pool));
      expect(dealt, id).toContain(inverter);
    }
    // (And, like every grenade of those sets, a life's spawn grenade now and then: dealt from the same list.)
    for (const id of ['scifi', 'chaos', 'mixed']) expect(setThrowables(set(id)), id).toContain('inverter');
    for (const id of ['military', 'medieval']) expect(setThrowablePool(set(id))!, id).not.toContain(inverter);
    expect(setThrowablePool(set('standard'))).toBeNull();
  });
});
