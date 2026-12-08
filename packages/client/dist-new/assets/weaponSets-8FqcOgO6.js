import { C as CORE_ITEMS, g as getItem } from "./items-DoGm0VSS.js";
import { p as pickupPool, i as itemCategory, d as dealFrom, r as rollable, c as categoryItems } from "./pickupRoll-nXTMZGPL.js";
import { am as THROWABLES, an as WEAPON_CATEGORIES, ao as THROWABLE_DEFS } from "./index-BeUfPjlg.js";
import { i as isWeaponHidden, C as CORE_WEAPONS, g as getWeapon } from "./weaponTable-4Tb3UNEu.js";
function weaponItem(id) {
  const item = getItem(`core.weapon_${id.replace(/^core\./, "")}`);
  return item?.effect.kind === "weapon" && item.effect.weapon === id ? item : void 0;
}
let anyPickup;
function pickupWeapons() {
  return anyPickup ??= Object.values(CORE_WEAPONS).filter((w) => !!w.category && w.slot >= 1 && !w.hidden && !!weaponItem(w.id));
}
const members = /* @__PURE__ */ new Map();
function setWeaponIds(set) {
  if (set.weapons === void 0) return null;
  let ids = members.get(set.id);
  if (!ids) {
    const list = set.weapons === "all" ? pickupWeapons().map((w) => w.id) : set.weapons.filter((id) => !isWeaponHidden(id));
    members.set(set.id, ids = /* @__PURE__ */ new Set([...list, ...set.spawn ?? [], ...set.sniper ? [set.sniper] : []]));
  }
  return ids;
}
function setHas(set, weapon) {
  const ids = setWeaponIds(set);
  return !ids || ids.has(weapon);
}
const mains = /* @__PURE__ */ new Map();
function setMainGuns(set) {
  let guns = mains.get(set.id);
  if (!guns) {
    const ids = setWeaponIds(set);
    mains.set(set.id, guns = ids ? pickupWeapons().filter((w) => w.slot >= 3 && ids.has(w.id)) : []);
  }
  return guns;
}
const NEAR = {
  pistol: { smg: 1, special: 1, rifle: 2, shotgun: 2, melee: 3, sniper: 3, explosive: 3 },
  smg: { rifle: 1, pistol: 1, shotgun: 1, special: 2, explosive: 3, sniper: 3, melee: 3 },
  rifle: { smg: 1, sniper: 1, special: 1, pistol: 2, shotgun: 2, explosive: 2, melee: 4 },
  shotgun: { smg: 1, melee: 2, pistol: 2, rifle: 2, special: 2, explosive: 3, sniper: 4 },
  sniper: { rifle: 1, explosive: 2, special: 2, smg: 3, pistol: 3, shotgun: 4, melee: 5 },
  explosive: { special: 1, rifle: 2, sniper: 2, smg: 3, shotgun: 3, pistol: 3, melee: 5 },
  melee: { shotgun: 1, pistol: 2, smg: 2, special: 3, rifle: 3, explosive: 4, sniper: 5 },
  special: { explosive: 1, pistol: 1, rifle: 1, smg: 2, shotgun: 2, sniper: 2, melee: 3 }
};
function nearCategories(category, has) {
  if (has(category)) return [category];
  let best = Infinity;
  let out = [];
  for (const c of WEAPON_CATEGORIES) {
    if (c === category || !has(c)) continue;
    const d = NEAR[category][c] ?? 9;
    if (d < best) [best, out] = [d, [c]];
    else if (d === best) out.push(c);
  }
  return out;
}
const pools = /* @__PURE__ */ new Map();
function setCategoryPool(set, category) {
  const key = `${set.id}|${category}`;
  let pool = pools.get(key);
  if (!pool) {
    const ids = setWeaponIds(set);
    const inSet = (i) => i.effect.kind === "weapon" && rollable(i) && (!ids || ids.has(i.effect.weapon));
    const has = (c) => categoryItems(c).some(inSet);
    const cats = new Set(nearCategories(category, has));
    pools.set(key, pool = CORE_ITEMS.filter((i) => inSet(i) && cats.has(itemCategory(i))));
  }
  return pool;
}
function throwableItem(kind) {
  return CORE_ITEMS.find((i) => i.effect.kind === "throwable" && i.effect.throwable === kind);
}
function setThrowables(set) {
  if (set.throwables === void 0) return null;
  return set.throwables === "all" ? THROWABLES.filter((k) => !!throwableItem(k)) : set.throwables;
}
const grenadePools = /* @__PURE__ */ new Map();
function setThrowablePool(set) {
  const kinds = setThrowables(set);
  if (!kinds) return null;
  let pool = grenadePools.get(set.id);
  if (!pool) grenadePools.set(set.id, pool = kinds.map(throwableItem).filter((i) => !!i));
  return pool.length ? pool : null;
}
function setPickupPool(set, entity, mix) {
  if (!set) return pickupPool(entity, mix);
  const item = getItem(entity.item);
  if (item?.effect.kind === "throwable") {
    const pool2 = setThrowablePool(set);
    if (!pool2 || entity.keepFixed && pool2.includes(item)) return null;
    return pool2;
  }
  if (set.weapons === void 0) return pickupPool(entity, mix);
  const category = entity.random ?? itemCategory(item);
  if (!category) return null;
  if (!entity.random && entity.keepFixed && item?.effect.kind === "weapon" && setHas(set, item.effect.weapon)) return null;
  const pool = setCategoryPool(set, category);
  return pool.length ? pool : null;
}
const setAllowsDrop = (set, weapon) => !set || setHas(set, weapon);
const setSpawnWeapons = (set, rules) => set.spawn ?? rules.startingWeapons;
function randomGunFor(set, seed, slot, life) {
  if (!set.randomGun) return null;
  const guns = setMainGuns(set);
  if (!guns.length) return null;
  return guns[dealFrom(guns.length, `spawn_gun_${slot}`, seed, Math.max(0, life - 1))].id;
}
function throwableFor(set, seed, slot, life) {
  const kinds = setThrowables(set);
  if (!kinds?.length) return "frag";
  return kinds[dealFrom(kinds.length, `spawn_grenade_${slot}`, seed, Math.max(0, life - 1))];
}
function setLoadout(set, rules, o) {
  const weapons = [...setSpawnWeapons(set, rules)];
  const gun = randomGunFor(set, o.seed, o.slot, o.life);
  if (gun) weapons.push(gun);
  if (o.sniper && set.sniper && !weapons.includes(set.sniper)) {
    const last = weapons.length - 1;
    if (last >= 0 && getWeapon(weapons[last]).slot >= 3) weapons[last] = set.sniper;
    else weapons.push(set.sniper);
  }
  const kind = throwableFor(set, o.seed, o.slot, o.life);
  const count = Math.min(rules.startingGrenades, THROWABLE_DEFS[kind].max);
  return { weapons, throwable: count > 0 ? { kind, count } : null };
}
function setMainGun(set) {
  const held = set.spawn?.[set.spawn.length - 1];
  if (held && getWeapon(held).slot >= 3) return held;
  return setMainGuns(set)[0]?.id ?? null;
}
function inSetOr(set, weapon) {
  if (!set || setHas(set, weapon)) return weapon;
  return setMainGun(set) ?? weapon;
}
function setWeaponsInPlay(set, rules) {
  const ids = setWeaponIds(set);
  return ids ? [.../* @__PURE__ */ new Set([...setSpawnWeapons(set, rules), ...ids])] : null;
}
export {
  setSpawnWeapons as a,
  setPickupPool as b,
  setAllowsDrop as c,
  setHas as d,
  setMainGuns as e,
  setWeaponsInPlay as f,
  setThrowables as g,
  inSetOr as i,
  randomGunFor as r,
  setLoadout as s
};
