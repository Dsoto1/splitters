import { _ as __vite_glob_0_81, a as __vite_glob_0_80, b as __vite_glob_0_79, c as __vite_glob_0_78, d as __vite_glob_0_77, e as __vite_glob_0_76, f as __vite_glob_0_75, g as __vite_glob_0_74, h as __vite_glob_0_73, i as __vite_glob_0_72, j as __vite_glob_0_71, k as __vite_glob_0_70, l as __vite_glob_0_69, m as __vite_glob_0_68, n as __vite_glob_0_67, o as __vite_glob_0_66, p as __vite_glob_0_65, q as __vite_glob_0_64, r as __vite_glob_0_63, s as __vite_glob_0_62, t as __vite_glob_0_61, u as __vite_glob_0_60, v as __vite_glob_0_59, w as __vite_glob_0_58, x as __vite_glob_0_57, y as __vite_glob_0_56, z as __vite_glob_0_55, A as __vite_glob_0_54, B as __vite_glob_0_53, C as __vite_glob_0_52, D as __vite_glob_0_51, E as __vite_glob_0_50, F as __vite_glob_0_49, G as __vite_glob_0_48, H as __vite_glob_0_47, I as __vite_glob_0_46, J as __vite_glob_0_45, K as __vite_glob_0_44, L as __vite_glob_0_43, M as __vite_glob_0_42, N as __vite_glob_0_41, O as __vite_glob_0_40, P as __vite_glob_0_39, Q as __vite_glob_0_38, R as __vite_glob_0_37, S as __vite_glob_0_36, T as __vite_glob_0_35, U as __vite_glob_0_34, V as __vite_glob_0_33, W as __vite_glob_0_32, X as __vite_glob_0_31, Y as __vite_glob_0_30, Z as __vite_glob_0_29, $ as __vite_glob_0_28, a0 as __vite_glob_0_27, a1 as __vite_glob_0_26, a2 as __vite_glob_0_25, a3 as __vite_glob_0_24, a4 as __vite_glob_0_23, a5 as __vite_glob_0_22, a6 as __vite_glob_0_21, a7 as __vite_glob_0_20, a8 as __vite_glob_0_19, a9 as __vite_glob_0_18, aa as __vite_glob_0_17, ab as __vite_glob_0_16, ac as __vite_glob_0_15, ad as __vite_glob_0_14, ae as __vite_glob_0_13, af as __vite_glob_0_12, ag as __vite_glob_0_11, ah as __vite_glob_0_10, ai as __vite_glob_0_9, aj as __vite_glob_0_8, ak as __vite_glob_0_7, al as __vite_glob_0_6, am as __vite_glob_0_5, an as __vite_glob_0_4, ao as __vite_glob_0_3, ap as __vite_glob_0_2, aq as __vite_glob_0_1, ar as __vite_glob_0_0 } from "./zulu_shield-BnmU57iT.js";
import { f as fittedWeapon } from "./attachments-CZjijV6L.js";
import { W as WHEEL_CATEGORIES, a as WHEEL_CATEGORY_LABELS, w as wheelCategoryOf } from "./wheelCategories-Dyqfisne.js";
import { a as arsenalMax, w as weaponStats } from "./weaponCompare-I6JYIwAh.js";
import { C as CORE_WEAPONS } from "./weaponTable-qFRFmUA6.js";
import { a as gunplayWith, g as gunplayOf } from "./gunplay-BPBINJUg.js";
import { aH as TICK_RATE } from "./index-ooCRoUEi.js";
const FILES = /* @__PURE__ */ Object.assign({ "../../../../content/weapons/amarillo.json": __vite_glob_0_0, "../../../../content/weapons/apc9.json": __vite_glob_0_1, "../../../../content/weapons/arc_caster.json": __vite_glob_0_2, "../../../../content/weapons/arena_disc.json": __vite_glob_0_3, "../../../../content/weapons/auto_shotgun.json": __vite_glob_0_4, "../../../../content/weapons/baseball_bat.json": __vite_glob_0_5, "../../../../content/weapons/battle_axe.json": __vite_glob_0_6, "../../../../content/weapons/battle_rifle.json": __vite_glob_0_7, "../../../../content/weapons/blast_rockets.json": __vite_glob_0_8, "../../../../content/weapons/blaster_x42.json": __vite_glob_0_9, "../../../../content/weapons/bubble_blaster.json": __vite_glob_0_10, "../../../../content/weapons/builder.json": __vite_glob_0_11, "../../../../content/weapons/burst_rifle.json": __vite_glob_0_12, "../../../../content/weapons/compact_carbine.json": __vite_glob_0_13, "../../../../content/weapons/covert_pistol.json": __vite_glob_0_14, "../../../../content/weapons/crossbow.json": __vite_glob_0_15, "../../../../content/weapons/desert_carbine.json": __vite_glob_0_16, "../../../../content/weapons/disc_launcher.json": __vite_glob_0_17, "../../../../content/weapons/duty_pistol.json": __vite_glob_0_18, "../../../../content/weapons/families.json": __vite_glob_0_19, "../../../../content/weapons/flak.json": __vite_glob_0_20, "../../../../content/weapons/flamethrower.json": __vite_glob_0_21, "../../../../content/weapons/flare_gun.json": __vite_glob_0_22, "../../../../content/weapons/flintlock_pistol.json": __vite_glob_0_23, "../../../../content/weapons/freeze_ray.json": __vite_glob_0_24, "../../../../content/weapons/gilded_pistol.json": __vite_glob_0_25, "../../../../content/weapons/gladiator_shield.json": __vite_glob_0_26, "../../../../content/weapons/gladius.json": __vite_glob_0_27, "../../../../content/weapons/goo_gun.json": __vite_glob_0_28, "../../../../content/weapons/grapple.json": __vite_glob_0_29, "../../../../content/weapons/guided.json": __vite_glob_0_30, "../../../../content/weapons/hand_cannon.json": __vite_glob_0_31, "../../../../content/weapons/heart_taser.json": __vite_glob_0_32, "../../../../content/weapons/heat_rpg.json": __vite_glob_0_33, "../../../../content/weapons/hornet.json": __vite_glob_0_34, "../../../../content/weapons/jungle_carbine.json": __vite_glob_0_35, "../../../../content/weapons/katana.json": __vite_glob_0_36, "../../../../content/weapons/knife.json": __vite_glob_0_37, "../../../../content/weapons/laser_blaster.json": __vite_glob_0_38, "../../../../content/weapons/laser_rifle.json": __vite_glob_0_39, "../../../../content/weapons/launcher.json": __vite_glob_0_40, "../../../../content/weapons/lever_action.json": __vite_glob_0_41, "../../../../content/weapons/lmg.json": __vite_glob_0_42, "../../../../content/weapons/m1_garand.json": __vite_glob_0_43, "../../../../content/weapons/machine_pistol.json": __vite_glob_0_44, "../../../../content/weapons/marksman.json": __vite_glob_0_45, "../../../../content/weapons/medi_beam.json": __vite_glob_0_46, "../../../../content/weapons/medkit.json": __vite_glob_0_47, "../../../../content/weapons/micro_uzi.json": __vite_glob_0_48, "../../../../content/weapons/mount_mg.json": __vite_glob_0_49, "../../../../content/weapons/mount_rockets.json": __vite_glob_0_50, "../../../../content/weapons/nailgun.json": __vite_glob_0_51, "../../../../content/weapons/nova6.json": __vite_glob_0_52, "../../../../content/weapons/oil_slicker.json": __vite_glob_0_53, "../../../../content/weapons/p90.json": __vite_glob_0_54, "../../../../content/weapons/pistol.json": __vite_glob_0_55, "../../../../content/weapons/plasma.json": __vite_glob_0_56, "../../../../content/weapons/pulse_pistol.json": __vite_glob_0_57, "../../../../content/weapons/railgun.json": __vite_glob_0_58, "../../../../content/weapons/revolver.json": __vite_glob_0_59, "../../../../content/weapons/rifle.json": __vite_glob_0_60, "../../../../content/weapons/riot_shield.json": __vite_glob_0_61, "../../../../content/weapons/rockets.json": __vite_glob_0_62, "../../../../content/weapons/runebreaker.json": __vite_glob_0_63, "../../../../content/weapons/sawed_off.json": __vite_glob_0_64, "../../../../content/weapons/scimitar.json": __vite_glob_0_65, "../../../../content/weapons/scorpion_evo.json": __vite_glob_0_66, "../../../../content/weapons/sentry_arc.json": __vite_glob_0_67, "../../../../content/weapons/sentry_gun.json": __vite_glob_0_68, "../../../../content/weapons/shotgun.json": __vite_glob_0_69, "../../../../content/weapons/singularity.json": __vite_glob_0_70, "../../../../content/weapons/smg.json": __vite_glob_0_71, "../../../../content/weapons/sniper.json": __vite_glob_0_72, "../../../../content/weapons/space_shield.json": __vite_glob_0_73, "../../../../content/weapons/spear.json": __vite_glob_0_74, "../../../../content/weapons/speeder_guns.json": __vite_glob_0_75, "../../../../content/weapons/squad_rifle.json": __vite_glob_0_76, "../../../../content/weapons/swarm.json": __vite_glob_0_77, "../../../../content/weapons/tank_cannon.json": __vite_glob_0_78, "../../../../content/weapons/twin_rifle.json": __vite_glob_0_79, "../../../../content/weapons/woodland_smg.json": __vite_glob_0_80, "../../../../content/weapons/zulu_shield.json": __vite_glob_0_81 });
const NOTE_OF = /* @__PURE__ */ new Map();
for (const [path, file] of Object.entries(FILES)) if (file.notes) NOTE_OF.set(`core.${path.replace(/^.*\//, "").replace(/\.json$/, "")}`, file.notes);
function inArmory(def) {
  return def.slot > 0 && !def.hidden && (!!def.category || def.kind === "melee");
}
function armorySections(defs = Object.values(CORE_WEAPONS)) {
  const out = WHEEL_CATEGORIES.map((id) => ({ id, label: WHEEL_CATEGORY_LABELS[id], weapons: [] }));
  for (const d of defs) if (inArmory(d)) out[WHEEL_CATEGORIES.indexOf(wheelCategoryOf(d))].weapons.push(d);
  for (const s of out) s.weapons.sort((a, b) => a.displayName.localeCompare(b.displayName));
  return out.filter((s) => s.weapons.length);
}
const FAMILY_ROLES = {
  pistol: "Sidearm: quick to draw, steady at close range",
  revolver: "Heavy sidearm: few rounds, each one counts",
  machine_pistol: "Spray sidearm: a fast burst up close",
  smg: "Close range: a high rate of light rounds on the move",
  rifle: "All-rounder: full auto, good to the middle distance",
  battle_rifle: "Mid range: heavy rounds, harder to hold on target",
  marksman: "Marksman: precise single shots at range",
  precision: "Long range: one well-placed round",
  lmg: "Suppression: a big magazine and a long spray",
  shotgun: "Close quarters: a spread of pellets that hits hard"
};
function armoryRole(def) {
  if (def.family && FAMILY_ROLES[def.family]) return FAMILY_ROLES[def.family];
  const cat = wheelCategoryOf(def);
  if (cat === "melee") return def.category === "melee" ? "Melee: up close, no ammo to run out of" : "Gadget: a tool rather than a gun";
  if (def.category === "explosive") return "Explosive: splash damage, keep your distance";
  if (cat === "energy") return def.heat ? "Energy: no reloads, mind the heat" : "Energy: runs on cells";
  if (def.category === "sniper") return "Long range: one well-placed shot";
  if (def.category === "shotgun") return "Close quarters: a spread that hits hard";
  if (def.category === "special") return "Special: does something no other gun does";
  return `${WHEEL_CATEGORY_LABELS[cat]}`;
}
function armoryText(def) {
  const n = NOTE_OF.get(def.id);
  return { description: n?.description ?? "", range: n?.range ?? "" };
}
let maxes = null;
const clamp = (v) => Math.max(0, Math.min(1, v));
function statsOf(def) {
  try {
    return weaponStats(def);
  } catch {
    return null;
  }
}
function armoryStats(def, mods) {
  maxes ??= arsenalMax();
  const m = maxes;
  const fit = mods ? fittedWeapon(def, mods) : def;
  const base = statsOf(fit);
  const gp = (() => {
    try {
      return mods ? gunplayWith(def, mods) : gunplayOf(def);
    } catch {
      return null;
    }
  })();
  const s = base && gp && mods ? { ...base, ads: (gp.accuracy?.adsTicks ?? 0) / TICK_RATE } : base;
  const out = [];
  const melee = def.kind === "melee";
  const pull = s ? s.damage : def.damage * Math.max(1, def.pellets);
  out.push({ key: "damage", label: "Damage", share: clamp(pull / Math.max(1, m.damage)), text: String(Math.round(pull)), help: def.pellets > 1 ? `Damage a pull: ${def.pellets} pellets of ${def.damage}` : "Damage a hit, before distance and where it lands" });
  if (s && s.rpm > 0) out.push({ key: "rate", label: melee ? "Swing rate" : "Fire rate", share: clamp(s.rpm / Math.max(1, m.rpm)), text: `${Math.round(s.rpm)}`, help: melee ? "Swings a minute" : "Rounds a minute" });
  if (!melee) {
    const far = gp?.falloff ? gp.falloff.end : Math.min(def.range, 150);
    out.push({ key: "range", label: "Range", share: clamp(far / 150), text: `${Math.round(far)} m`, help: gp?.falloff ? `Full damage to ${Math.round(gp.falloff.start)} m, falling to ${Math.round(gp.falloff.min * 100)} % by ${Math.round(gp.falloff.end)} m` : `Reaches ${Math.round(def.range)} m` });
    const climb = kickClimb(gp);
    if (climb > 0) out.push({ key: "recoil", label: "Stability", share: clamp(1 - climb / (maxClimb() * 1.1)), text: `${climb.toFixed(2)}°`, help: "How far each shot climbs (less is steadier)" });
    if (s && m.ads > 0) out.push({ key: "handling", label: "Handling", share: clamp(1 - s.ads / (m.ads * 1.15)), text: `${Math.round(s.ads * 1e3)} ms`, help: "How quickly the sights come up (shorter is better)" });
  }
  if (s && m.move > 0.8) out.push({ key: "mobility", label: "Mobility", share: clamp((s.move - 0.8) / (m.move - 0.8)), text: `${Math.round(s.move * 100)} %`, help: "Your movement speed holding it" });
  if (!melee && def.magazine > 0) {
    out.push({ key: "magazine", label: "Magazine", share: clamp(fit.magazine / Math.max(1, m.capacity)), text: String(fit.magazine), help: `${fit.magazine} in the magazine, up to ${def.reserveMax} carried` });
    if (s && s.reload > 0 && m.reload > 0) out.push({ key: "reload", label: "Reload", share: clamp(1 - s.reload / (m.reload * 1.1)), text: `${s.reload.toFixed(1)} s`, help: "A reload from empty (shorter is better)" });
  }
  return out;
}
function kickClimb(gp) {
  const p = gp?.kick?.pitch;
  return p && p.length ? p.reduce((a, b) => a + Math.abs(b), 0) / p.length : 0;
}
let climbMax = null;
function maxClimb() {
  if (climbMax === null) {
    climbMax = 0.01;
    for (const d of Object.values(CORE_WEAPONS)) {
      try {
        climbMax = Math.max(climbMax, kickClimb(gunplayOf(d)));
      } catch {
      }
    }
  }
  return climbMax;
}
function flightTag(def) {
  if (def.kind !== "hitscan") return "Projectile";
  if (def.view.beam) return "Beam";
  if (gunplayOf(def).ballistic) return "Bullet";
  return (def.pellets ?? 1) > 1 ? "Pellets" : "Instant";
}
function armoryTags(def) {
  const tags = [WHEEL_CATEGORY_LABELS[wheelCategoryOf(def)]];
  if (def.alt?.first) tags.push(def.alt.label);
  if (def.kind === "melee") tags.push(def.category === "melee" ? "Melee" : "Tool");
  else tags.push(flightTag(def));
  if ((def.kind !== "melee" || def.alt?.first) && (def.heat || def.ammo)) tags.push(def.heat ? "Heat" : `${def.ammo[0].toUpperCase()}${def.ammo.slice(1)} ammo`);
  return tags;
}
const armoryModel = (def) => def.view.held?.high ?? def.view.held?.medium ?? def.view.model;
const FAVS_KEY = "tiletrigger.armoryFavs";
function loadArmoryFavs(store = safe()) {
  try {
    const v = JSON.parse(store?.getItem(FAVS_KEY) ?? "[]");
    return Array.isArray(v) ? v.filter((x) => typeof x === "string").slice(0, 200) : [];
  } catch {
    return [];
  }
}
function toggleArmoryFav(id, store = safe()) {
  const favs = loadArmoryFavs(store);
  const now = !favs.includes(id);
  try {
    store?.setItem(FAVS_KEY, JSON.stringify(now ? [...favs, id] : favs.filter((x) => x !== id)));
  } catch {
  }
  return now;
}
function safe() {
  try {
    return localStorage;
  } catch {
    return null;
  }
}
export {
  armoryStats as a,
  armoryRole as b,
  armorySections as c,
  armoryText as d,
  armoryTags as e,
  armoryModel as f,
  loadArmoryFavs as l,
  toggleArmoryFav as t
};
