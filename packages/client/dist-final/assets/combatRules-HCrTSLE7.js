const HEADSHOT_RULES = ["off", "normal", "high"];
const AMMO_RULES = ["normal", "unlimited", "scarce"];
const COMBAT_SCALES = [0.5, 1, 1.5, 2];
const STANDARD_COMBAT = Object.freeze({ headshots: "normal", ammo: "normal", reloads: true, wallPenetration: true, damageScale: 1, healthScale: 1 });
const isScale = (v) => typeof v === "number" && COMBAT_SCALES.includes(v);
const isHead = (v) => typeof v === "string" && HEADSHOT_RULES.includes(v);
const isAmmo = (v) => typeof v === "string" && AMMO_RULES.includes(v);
function cleanCombatRules(o) {
  const out = {};
  if (!o || typeof o !== "object") return out;
  const r = o;
  if (isHead(r.headshots)) out.headshots = r.headshots;
  if (isAmmo(r.ammo)) out.ammo = r.ammo;
  if (typeof r.reloads === "boolean") out.reloads = r.reloads;
  if (typeof r.wallPenetration === "boolean") out.wallPenetration = r.wallPenetration;
  if (isScale(r.damageScale)) out.damageScale = r.damageScale;
  if (isScale(r.healthScale)) out.healthScale = r.healthScale;
  return out;
}
const mapCombatRules = (map) => cleanCombatRules(map?.combatRules);
function combatRulesOf(rules, map) {
  const host = cleanCombatRules(rules);
  const own = mapCombatRules(map);
  return {
    headshots: host.headshots ?? own.headshots ?? STANDARD_COMBAT.headshots,
    ammo: host.ammo ?? own.ammo ?? STANDARD_COMBAT.ammo,
    reloads: host.reloads ?? own.reloads ?? STANDARD_COMBAT.reloads,
    wallPenetration: host.wallPenetration ?? own.wallPenetration ?? STANDARD_COMBAT.wallPenetration,
    damageScale: host.damageScale ?? own.damageScale ?? STANDARD_COMBAT.damageScale,
    healthScale: host.healthScale ?? own.healthScale ?? STANDARD_COMBAT.healthScale
  };
}
function headMultiple(head, rule) {
  if (rule === "off") return Math.min(1, head);
  if (rule === "high" && head > 1) return 1 + (head - 1) * 2;
  return head;
}
const headshotsCount = (p) => p.headshots !== "off";
function ammoGiven(n, rule) {
  if (rule !== "scarce" || n <= 0) return n;
  return Math.max(1, Math.ceil(n / 2));
}
function feedMagazine(w, p) {
  let changed = false;
  if (p.ammo === "unlimited" && w.def.reserveMax > 0 && w.reserve < w.def.reserveMax) {
    w.reserve = w.def.reserveMax;
    changed = true;
  }
  if (p.reloads || w.def.magazine <= 0) return changed;
  const fill = (box) => {
    const take = Math.min(w.def.magazine - box.mag, w.reserve);
    if (take > 0) {
      box.mag += take;
      w.reserve -= take;
      changed = true;
    }
    if (box.unchambered && box.mag > 0) {
      box.unchambered = void 0;
      changed = true;
    }
  };
  fill(w);
  if (w.off) fill(w.off);
  return changed;
}
const HEADSHOT_LABELS = { off: "Off", normal: "Normal", high: "High" };
const AMMO_RULE_LABELS = { normal: "Normal", unlimited: "Unlimited", scarce: "Scarce" };
const scaleLabel = (v) => `${v}×`;
function combatSummary(p) {
  const out = [];
  if (p.headshots !== "normal") out.push(p.headshots === "off" ? "Headshots off" : "High headshots");
  if (p.ammo !== "normal") out.push(p.ammo === "unlimited" ? "Unlimited ammo" : "Scarce ammo");
  if (!p.reloads) out.push("No reloads");
  if (!p.wallPenetration) out.push("No wallbangs");
  if (p.damageScale !== 1) out.push(`Damage ${scaleLabel(p.damageScale)}`);
  if (p.healthScale !== 1) out.push(`Health ${scaleLabel(p.healthScale)}`);
  return out;
}
export {
  AMMO_RULES as A,
  COMBAT_SCALES as C,
  HEADSHOT_RULES as H,
  STANDARD_COMBAT as S,
  HEADSHOT_LABELS as a,
  AMMO_RULE_LABELS as b,
  combatRulesOf as c,
  headshotsCount as d,
  ammoGiven as e,
  feedMagazine as f,
  combatSummary as g,
  headMultiple as h,
  mapCombatRules as m,
  scaleLabel as s
};
