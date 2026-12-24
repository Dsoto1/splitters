// PICKUP-VARIETY (the owner's yes, 24 December 2026): weapon pickups that roll spread their guns out at the opening, and later
// favour what nobody near holds and no spot near shows. docs/weapons/2026-12-24-pickup-variety.md.
import { readFileSync } from 'node:fs';
import { beforeAll, describe, expect, it } from 'vitest';
import { BOT_DIFFICULTIES, DEFAULT_TDM_RULES, ProfileDealer, getItem, initPhysics, loadMap, rollPickup, setPickupPool, weaponCode, type ItemDefinition, type MapDocument } from '../src/index.ts';
import { Match, initNavigation } from '../src/match.ts';
import { makeMap } from './helpers.ts';

beforeAll(() => Promise.all([initPhysics(), initNavigation()]));

const mapOf = (id: string): MapDocument => (loadMap(readFileSync(new URL(`../../../maps/${id}.json`, import.meta.url), 'utf8')) as { map: MapDocument }).map;
const rolling = (m: any): any[] => m.pickups.filter((p: any) => p.pool && p.pool[0].effect.kind === 'weapon');

/** The most different guns these spots could show (each spot matched with a gun of its own). */
function most(pools: (readonly ItemDefinition[])[]): number {
  const own = new Map<ItemDefinition, number>();
  const take = (i: number, seen: Set<ItemDefinition>): boolean => {
    for (const g of pools[i]!) {
      if (seen.has(g)) continue;
      seen.add(g);
      if (!own.has(g) || take(own.get(g)!, seen)) return !!own.set(g, i);
    }
    return false;
  };
  return pools.filter((_, i) => take(i, new Set())).length;
}

/** A yard with `n` rifle pickups 3 m apart, mixed up or not. */
function row(n: number, rules: object = {}, item = 'core.weapon_rifle', extra: object = {}): any {
  const tiles = [];
  for (let x = 0; x < 6; x++) for (let y = 0; y < 3; y++) tiles.push({ id: `y${x}_${y}`, tile: 'core.yard', x, y, z: 0, rotation: 0 });
  const map = makeMap(tiles as any, [[0, 0, 0]]) as MapDocument;
  for (let i = 0; i < n; i++) map.entities.push({ id: `p${i}`, kind: 'pickup', position: [6 + 3 * i, 0, 8], item, respawnSeconds: 1, ...extra } as any);
  return (seed: number) => new Match(map, { ...DEFAULT_TDM_RULES, respawnDelayTicks: 100000, scoreLimit: 0, timeLimitSeconds: 0, ...rules } as any, seed) as any;
}

describe('the opening', () => {
  it('shows as many different guns as its spots allow, on maps of every set', () => {
    for (const id of ['bunker_cross', 'express_lobby', 'cinder_foundry', 'grand_marquee', 'market_town']) {
      for (const seed of [1, 2, 3]) {
        const m = new Match(mapOf(id), { ...DEFAULT_TDM_RULES }, seed) as any;
        const spots = rolling(m);
        const pools = spots.map((p) => p.pool.filter((i: ItemDefinition) => i !== p.placed || p.pool.length === 1));
        expect(new Set(spots.map((p) => p.item)).size, `${id}, seed ${seed}`).toBe(most(pools));
        // Every gun is of the spot's own pool, and never the one placed there.
        for (const [i, p] of spots.entries()) expect(pools[i]).toContain(p.item);
        m.destroy();
      }
    }
  }, 60_000);

  it('is the same in every match of a seed and another in the next', () => {
    const at = (seed: number) => { const m = new Match(mapOf('runway_nine'), { ...DEFAULT_TDM_RULES }, seed) as any; const out = m.pickups.map((p: any) => p.item.id).join(); m.destroy(); return out; };
    expect(at(7)).toBe(at(7));
    expect(new Set([1, 2, 3, 4, 5].map(at)).size).toBe(5);
  });
});

describe('a gun that comes back', () => {
  /** What p0 rolls over `n` returns, with `held` in the hands of so many players beside it. */
  function returns(n: number, holders: number, far = false): { of: string; share: number } {
    const m = row(1, { mixPickups: true, weaponSet: 'standard' })(5);
    const p = m.pickups.find((q: any) => q.id === 'p0');
    const gun = p.pool.find((i: ItemDefinition) => i !== p.placed);
    const def = (getItem(gun.id) as any).effect.weapon;
    for (let i = 0; i < 3; i++) {
      const c = m.addHuman(`h${i}`);
      c.move = { pos: { x: far ? 40 : 6, y: 0, z: far ? 20 : 12 }, velY: 0, grounded: true };
      c.weapons.clear();
      if (i < holders) m.giveWeapon ? m.giveWeapon(c, def) : c.weapons.set(weaponCode(m.weaponDef?.(def) ?? def), { def: { id: def }, mag: 1, reserve: 0, alt: 0 });
    }
    let hits = 0;
    for (let i = 0; i < n; i++) {
      p.item = p.placed;
      m.reroll(p);
      if (p.item === gun) hits++;
    }
    m.destroy();
    return { of: gun.id, share: hits / n };
  }

  it('is less often one that somebody near holds, and less still with two or more', () => {
    const [none, one, two, away] = [returns(3000, 0), returns(3000, 1), returns(3000, 2), returns(3000, 2, true)];
    expect(one.share).toBeLessThan(none.share * 0.5);
    expect(two.share).toBeLessThan(one.share * 0.5);
    // Never ruled out altogether, and nobody far off counts.
    expect(two.share).toBeGreaterThan(0);
    expect(away.share).toBeCloseTo(none.share, 2);
  });

  it('is rarely what a spot beside it shows', () => {
    const m = row(2, { mixPickups: true, weaponSet: 'standard' })(5);
    const [a, b] = [m.pickups.find((q: any) => q.id === 'p0'), m.pickups.find((q: any) => q.id === 'p1')];
    let same = 0;
    for (let i = 0; i < 2000; i++) {
      m.reroll(a);
      if (a.item === b.item) same++;
    }
    expect(same / 2000).toBeLessThan(0.5 / a.pool.length);
    m.destroy();
  });

  it('is never the one that lay there, nor one of another kind', () => {
    const m = new Match(mapOf('bunker_cross'), { ...DEFAULT_TDM_RULES }, 3) as any;
    const deal = new ProfileDealer();
    for (let i = 0; i < 8; i++) m.addBot(`b${i}`, deal.deal(m.nextBotTeam()), BOT_DIFFICULTIES.normal, true);
    for (const p of rolling(m)) for (let i = 0; i < 50; i++) {
      const was = p.item;
      m.reroll(p);
      expect(p.pool).toContain(p.item);
      if (p.pool.length > 1) expect(p.item).not.toBe(was);
    }
    m.destroy();
  });
});

describe('what stays as it was', () => {
  it('Standard without the mix-up: guns as placed, and a random pickup rolls just as before', () => {
    const placed = row(3)(5);
    expect(rolling(placed)).toHaveLength(0);
    placed.destroy();
    const m = row(3, {}, 'core.weapon_rifle', { random: 'rifle' })(5);
    for (const p of rolling(m)) {
      let item = rollPickup(5, p.id, 0, setPickupPool(m.weaponSet, p.entity, false)!, p.placed);
      expect(p.item, p.id).toBe(item);
      for (let n = 1; n < 12; n++) {
        m.reroll(p);
        item = rollPickup(5, p.id, n, p.pool, item);
        expect(p.item).toBe(item);
      }
    }
    m.destroy();
  });

  it('a gun kept fixed stays, and counts as shown', () => {
    const m = new Match(mapOf('practice_range'), { ...DEFAULT_TDM_RULES, mixPickups: true }, 1) as any;
    const fixed = m.pickups.filter((p: any) => p.entity.keepFixed && p.placed.effect.kind === 'weapon');
    expect(fixed.length).toBeGreaterThan(20);
    for (const p of fixed) expect(p.item).toBe(p.placed);
    m.destroy();
  });
});
