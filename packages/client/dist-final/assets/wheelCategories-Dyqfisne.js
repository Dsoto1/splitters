import { w as weaponByCode } from "./weaponTable-qFRFmUA6.js";
const WHEEL_CATEGORIES = ["pistol", "smg", "rifle", "shotgun", "sniper", "heavy", "energy", "melee"];
const WHEEL_CATEGORY_LABELS = {
  pistol: "Pistols",
  smg: "SMGs",
  rifle: "Rifles",
  shotgun: "Shotguns",
  sniper: "Snipers",
  heavy: "Heavy",
  energy: "Energy",
  melee: "Melee & gadgets"
};
function wheelCategoryOf(def) {
  if (def.category === "melee" || !def.category && def.kind === "melee") return "melee";
  if (def.ammo === "cells" || def.heat) return def.category === "explosive" ? "heavy" : "energy";
  if (def.category === "explosive" || def.family === "lmg") return "heavy";
  if (def.category === "special") return def.slot === 2 ? "pistol" : "heavy";
  if (def.category && WHEEL_CATEGORIES.includes(def.category)) return def.category;
  return "heavy";
}
function byCategory(codes) {
  const out = new Map(WHEEL_CATEGORIES.map((c) => [c, []]));
  for (const code of codes) {
    const def = weaponByCode(code);
    if (def) out.get(wheelCategoryOf(def)).push(code);
  }
  return out;
}
class CategoryPicks {
  last = /* @__PURE__ */ new Map();
  note(code) {
    const def = weaponByCode(code);
    if (def) this.last.set(wheelCategoryOf(def), code);
  }
  /** The slice's pick among `held` (its weapons you hold): the last one used if you still have it, else the first. */
  pick(cat, held) {
    const l = this.last.get(cat);
    return l !== void 0 && held.includes(l) ? l : held[0] ?? null;
  }
  clear() {
    this.last.clear();
  }
}
function categoryKeyPick(n, owned, current, picks) {
  const cat = WHEEL_CATEGORIES[n - 1];
  if (!cat) return null;
  const held = byCategory(owned).get(cat);
  if (!held.length) return null;
  const i = held.indexOf(current);
  if (i < 0) return picks.pick(cat, held);
  const next = held[(i + 1) % held.length];
  return next === current ? null : next;
}
function categoryOrder(codes) {
  return [...byCategory(codes).values()].flat();
}
export {
  CategoryPicks as C,
  WHEEL_CATEGORIES as W,
  WHEEL_CATEGORY_LABELS as a,
  byCategory as b,
  categoryKeyPick as c,
  categoryOrder as d,
  wheelCategoryOf as w
};
