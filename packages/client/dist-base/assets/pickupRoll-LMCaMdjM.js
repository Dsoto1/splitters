import { C as CORE_ITEMS, g as getItem } from "./items-zjTK-y8B.js";
import { i as isWeaponHidden, C as CORE_WEAPONS } from "./weaponTable-BN90-wto.js";
function itemCategory(item) {
  return item?.effect.kind === "weapon" ? CORE_WEAPONS[item.effect.weapon]?.category ?? null : null;
}
const rollable = (item) => item.rolls !== false && !(item.effect.kind === "weapon" && isWeaponHidden(item.effect.weapon));
const paletteItems = () => CORE_ITEMS.filter((i) => !(i.effect.kind === "weapon" && isWeaponHidden(i.effect.weapon)));
const pools = /* @__PURE__ */ new Map();
function categoryItems(category) {
  let pool = pools.get(category);
  if (!pool) pools.set(category, pool = CORE_ITEMS.filter((i) => rollable(i) && itemCategory(i) === category));
  return pool;
}
function pickupPool(entity, mix) {
  const category = entity.random ?? (mix && !entity.keepFixed ? itemCategory(getItem(entity.item)) : null);
  if (!category) return null;
  const pool = categoryItems(category);
  return pool.length ? pool : null;
}
function rollHash(text, salt) {
  let h = 2166136261 ^ salt;
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 16777619);
  h ^= h >>> 16;
  h = Math.imul(h, 2246822507);
  h ^= h >>> 13;
  h = Math.imul(h, 3266489909);
  return (h ^ h >>> 16) >>> 0;
}
function seededDeck(n, key, seed, round) {
  if (n <= 2) return shuffled(n, key, seed, 0);
  const deck = shuffled(n, key, seed, round);
  if (round > 0 && deck[0] === shuffled(n, key, seed, round - 1)[n - 1]) [deck[0], deck[1]] = [deck[1], deck[0]];
  return deck;
}
function shuffled(n, key, seed, round) {
  const deck = Array.from({ length: n }, (_, k) => k);
  for (let k = n - 1; k > 0; k--) {
    const j = rollHash(`${key}_${round}_${k}`, seed >>> 0) % (k + 1);
    [deck[k], deck[j]] = [deck[j], deck[k]];
  }
  return deck;
}
function dealFrom(count, key, seed, n) {
  return seededDeck(count, key, seed, Math.floor(n / count))[n % count];
}
function dealPickup(seed, id, n, pool) {
  return pool[dealFrom(pool.length, `pickup_${id}`, seed, n)];
}
function rollPickup(seed, id, n, pool, current) {
  const choices = pool.length > 1 && current ? pool.filter((i) => i !== current) : pool;
  return choices[rollHash(id, (seed ^ Math.imul(n + 1, 2654435761)) >>> 0) % choices.length];
}
export {
  rollPickup as a,
  dealPickup as b,
  categoryItems as c,
  dealFrom as d,
  paletteItems as e,
  itemCategory as i,
  pickupPool as p,
  rollable as r
};
