/**
 * Random weapon pickups (docs/ARSENAL.md, "Random weapon pickups"). A pickup
 * placed as "Random from category" (PickupEntity.random), or any weapon
 * pickup while the host mixes them up (MatchRules.mixPickups) and the pickup
 * isn't marked "keep fixed", rolls a weapon of its category each time it
 * comes back. Rolls are a pure function of the match seed, the pickup's ID and
 * how many times it has rolled, so a match replays the same and every peer
 * that runs the sim agrees; clients that don't are told what lies there in
 * the snapshot (`pw`).
 */
import type { PickupEntity } from '../map/schema.ts';
import { CORE_ITEMS, getItem, type ItemDefinition } from './items.ts';
import { CORE_WEAPONS, isWeaponHidden, type WeaponCategory } from './weapons.ts';

/** The weapon category of an item (a weapon pickup of a weapon that has one), else null. */
export function itemCategory(item: ItemDefinition | undefined): WeaponCategory | null {
  return item?.effect.kind === 'weapon' ? (CORE_WEAPONS[item.effect.weapon]?.category ?? null) : null;
}

/**
 * Whether random pickups, the host's mix-up and weapon sets may roll an item: not one marked `rolls: false` (the
 * Pistol), nor a weapon the owner hid (the Weapon Manager; placed on a map it still lies there as placed).
 */
export const rollable = (item: ItemDefinition): boolean => item.rolls !== false && !(item.effect.kind === 'weapon' && isWeaponHidden(item.effect.weapon));

/** The pickup items MapMaker's palette offers: all but weapons the owner hid (a map that places one keeps it). */
export const paletteItems = (): ItemDefinition[] => CORE_ITEMS.filter((i) => !(i.effect.kind === 'weapon' && isWeaponHidden(i.effect.weapon)));

const pools = new Map<WeaponCategory, readonly ItemDefinition[]>();

/**
 * Every weapon pickup item of a category that random pickups roll, in item order (the pool a random pickup rolls
 * from); a pickup marked `rolls: false` (the Pistol), or of a weapon the owner hid (`hidden`), is never in one.
 */
export function categoryItems(category: WeaponCategory): readonly ItemDefinition[] {
  let pool = pools.get(category);
  if (!pool) pools.set(category, (pool = CORE_ITEMS.filter((i) => rollable(i) && itemCategory(i) === category)));
  return pool;
}

/**
 * What a placed pickup rolls from, or null when it stays as placed: its own
 * `random` category; else, with `mix` (the host's "Mix up weapon pickups"),
 * the category of the weapon placed there unless it is kept fixed.
 */
export function pickupPool(entity: Pick<PickupEntity, 'item' | 'random' | 'keepFixed'>, mix: boolean): readonly ItemDefinition[] | null {
  const category = entity.random ?? (mix && !entity.keepFixed ? itemCategory(getItem(entity.item)) : null);
  if (!category) return null;
  const pool = categoryItems(category);
  return pool.length ? pool : null;
}

/** 32-bit FNV-1a of a string, mixed with a number (also the weapon sets' random spawn guns: sim/weaponSets.ts). */
export function rollHash(text: string, salt: number): number {
  let h = 0x811c9dc5 ^ salt;
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 0x01000193);
  // Final avalanche (murmur3 fmix32).
  h ^= h >>> 16;
  h = Math.imul(h, 0x85ebca6b);
  h ^= h >>> 13;
  h = Math.imul(h, 0xc2b2ae35);
  return (h ^ (h >>> 16)) >>> 0;
}

/**
 * A seeded deck of `n` for a round (0, 1, 2…) of deals, keyed by `key`: a shuffle whose first is never the round
 * before's last, so every one comes up once before any comes up again and never the same twice running (two take
 * turns). The weapon sets' random spawn guns and grenades, and grenade pickups, are dealt from these.
 */
export function seededDeck(n: number, key: string, seed: number, round: number): number[] {
  if (n <= 2) return shuffled(n, key, seed, 0);
  const deck = shuffled(n, key, seed, round);
  // The round before's last is its shuffle's own: trading its first two places never moves the last of three or more.
  if (round > 0 && deck[0] === shuffled(n, key, seed, round - 1)[n - 1]) [deck[0], deck[1]] = [deck[1]!, deck[0]!];
  return deck;
}

function shuffled(n: number, key: string, seed: number, round: number): number[] {
  const deck = Array.from({ length: n }, (_, k) => k);
  for (let k = n - 1; k > 0; k--) {
    const j = rollHash(`${key}_${round}_${k}`, seed >>> 0) % (k + 1);
    [deck[k], deck[j]] = [deck[j]!, deck[k]!];
  }
  return deck;
}

/** Deal `n` (0, 1, 2…) of a list of `count` from the deck keyed `key`: its index. */
export function dealFrom(count: number, key: string, seed: number, n: number): number {
  return seededDeck(count, key, seed, Math.floor(n / count))[n % count]!;
}

/**
 * Deal `n` of a list of `count` whose entry `rare` comes up once in every `every` deals (seeded, never twice running)
 * and whose others share the rest, dealt from a deck of their own: its index. Without a rare one: dealFrom.
 */
export function dealRare(count: number, key: string, seed: number, n: number, rare: number, every: number): number {
  if (rare < 0 || count < 2) return dealFrom(count, key, seed, n);
  const round = Math.floor(n / every);
  const place = seededDeck(every, `${key}_rare`, seed, round).indexOf(0);
  if (n % every === place) return rare;
  // (Each round before this one dealt it once.)
  const k = dealFrom(count - 1, key, seed, n - round - (n % every > place ? 1 : 0));
  return k < rare ? k : k + 1;
}

/**
 * Deal `n` (0, 1, 2…) of a grenade pickup `id` from `pool` (a weapon set's grenades): every kind once before any
 * again, never the same twice running (weapon pickups roll: rollPickup). `rare`: the kind dealt once in so many (the
 * set's `rare`: dealRare).
 */
export function dealPickup(seed: number, id: string, n: number, pool: readonly ItemDefinition[], rare?: { kind: string; every: number } | undefined): ItemDefinition {
  const at = rare ? pool.findIndex((i) => i.effect.kind === 'throwable' && i.effect.throwable === rare.kind) : -1;
  return pool[dealRare(pool.length, `pickup_${id}`, seed, n, at, rare?.every ?? 1)]!;
}

/**
 * Roll `n` (0, 1, 2…) of pickup `id` in a match seeded `seed`: an item of
 * `pool`. With more than one to choose from it never repeats `current` (the
 * weapon that lay there before), so a respawn always brings something new.
 */
export function rollPickup(seed: number, id: string, n: number, pool: readonly ItemDefinition[], current?: ItemDefinition): ItemDefinition {
  const choices = pool.length > 1 && current ? pool.filter((i) => i !== current) : pool;
  return choices[rollHash(id, (seed ^ Math.imul(n + 1, 0x9e3779b1)) >>> 0) % choices.length]!;
}

// ---------------------------------------------------------------- variety (docs/weapons/2026-12-24-pickup-variety.md)

/** Spots and players this near one another (m, over the ground; and up or down) count as together. */
const VARIETY_NEAR = 25;
const VARIETY_NEAR_Y = 6;
/** How likely a gun stays, against one nobody near has: one near holds it, two or more do, a spot near shows it. */
const HELD_ONCE = 1 / 4;
const HELD_MORE = 1 / 16;
const SHOWN_NEAR = 1 / 8;

type At = Readonly<{ x: number; y: number; z: number }>;
export const pickupsNear = (a: At, b: At): boolean => Math.abs(a.y - b.y) < VARIETY_NEAR_Y && (a.x - b.x) ** 2 + (a.z - b.z) ** 2 <= VARIETY_NEAR ** 2;

/** A weapon pickup that rolls, at the opening: its choices are its pool without `placed` (as rollPickup's). */
export interface OpeningSpot {
  id: string;
  pos: At;
  pool: readonly ItemDefinition[];
  placed: ItemDefinition;
}

/**
 * The opening's guns, one for each of `spots`, spread out: as many different ones as the pools allow (a spot gives its
 * gun up to one that has no other choice), then the ones shown least near by and least of all. `lying`: guns that
 * don't roll (kept fixed), counted as shown. Seeded: the same in every match of a seed.
 */
export function dealOpening(seed: number, spots: readonly OpeningSpot[], lying: readonly { pos: At; item: ItemDefinition }[]): ItemDefinition[] {
  const shown = new Set(lying.map((l) => l.item));
  // Each spot's choices in an order of its own, guns lying there anyway last; the spots take turns in a seeded order.
  const choices = spots.map((s) => {
    const own = s.pool.length > 1 ? s.pool.filter((i) => i !== s.placed) : s.pool;
    return own.map((item) => ({ item, k: (shown.has(item) ? 2 ** 32 : 0) + rollHash(`${s.id}|${item.id}`, seed >>> 0) })).sort((a, b) => a.k - b.k).map((c) => c.item);
  });
  const turns = spots.map((s, i) => ({ i, k: rollHash(`opening_${s.id}`, seed >>> 0) })).sort((a, b) => a.k - b.k || a.i - b.i).map((t) => t.i);
  const taker = new Map<ItemDefinition, number>();
  const take = (i: number, asked: Set<ItemDefinition>): boolean => {
    for (const item of choices[i]!) {
      if (asked.has(item)) continue;
      asked.add(item);
      const other = taker.get(item);
      if (other !== undefined && !take(other, asked)) continue;
      taker.set(item, i);
      return true;
    }
    return false;
  };
  const over = turns.filter((i) => !take(i, new Set()));
  const out: ItemDefinition[] = [];
  for (const [item, i] of taker) out[i] = item;
  for (const i of over) {
    const count = (item: ItemDefinition): number => {
      let n = 0;
      spots.forEach((s, j) => { if (out[j] === item) n += pickupsNear(s.pos, spots[i]!.pos) ? 1000 : 1; });
      for (const l of lying) if (l.item === item) n += pickupsNear(l.pos, spots[i]!.pos) ? 1000 : 1;
      return n;
    };
    out[i] = choices[i]!.map((item) => ({ item, n: count(item) })).reduce((a, b) => (b.n < a.n ? b : a)).item;
  }
  return out;
}

/**
 * Roll `n` of pickup `id` as rollPickup does (never `current` with others to choose from), but less often a gun that
 * players near it hold (`held`: how many) or a spot near it shows (`shown`). None is ever ruled out.
 */
export function rollVaried(seed: number, id: string, n: number, pool: readonly ItemDefinition[], current: ItemDefinition | undefined, held: (item: ItemDefinition) => number, shown: (item: ItemDefinition) => boolean): ItemDefinition {
  const choices = pool.length > 1 && current ? pool.filter((i) => i !== current) : pool;
  const weights = choices.map((i) => {
    const h = held(i);
    return (h > 1 ? HELD_MORE : h ? HELD_ONCE : 1) * (shown(i) ? SHOWN_NEAR : 1);
  });
  let left = (rollHash(id, (seed ^ Math.imul(n + 1, 0x9e3779b1)) >>> 0) / 2 ** 32) * weights.reduce((a, b) => a + b, 0);
  for (let i = 0; i < choices.length; i++) if ((left -= weights[i]!) < 0) return choices[i]!;
  return choices[choices.length - 1]!;
}
