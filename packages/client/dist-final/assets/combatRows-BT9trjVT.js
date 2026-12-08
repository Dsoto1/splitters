import { J as settingRow, K as choice, O as ruleSwitch } from "./index-ooCRoUEi.js";
import { c as combatRulesOf, H as HEADSHOT_RULES, a as HEADSHOT_LABELS, A as AMMO_RULES, b as AMMO_RULE_LABELS, C as COMBAT_SCALES, s as scaleLabel } from "./combatRules-HCrTSLE7.js";
import "./babylon-ovio-Tqh.js";
import "./vendor-BdnktCrm.js";
function combatRows(s, map, set) {
  const own = combatRulesOf({}, map);
  const play = combatRulesOf(s, map);
  const pick = (k) => (v) => set(k, v === own[k] ? void 0 : v);
  const mapSays = (what) => `

This map: ${what} (its maker's choice).`;
  const onOff = (on) => on ? "on" : "off";
  const scales = COMBAT_SCALES.map((v) => [String(v), scaleLabel(v)]);
  return [
    settingRow("Headshots", `Off: a head hit counts as the body. Normal: each weapon's own head multiple. High: double the head bonus.${mapSays(HEADSHOT_LABELS[own.headshots])}`, choice(HEADSHOT_RULES.map((v) => [v, HEADSHOT_LABELS[v]]), play.headshots, (v) => pick("headshots")(v), "arcade-headshots")),
    settingRow("Ammo", `Unlimited: reserves never run down. Scarce: half the ammo at spawn and from pickups.${mapSays(AMMO_RULE_LABELS[own.ammo])}`, choice(AMMO_RULES.map((v) => [v, AMMO_RULE_LABELS[v]]), play.ammo, (v) => pick("ammo")(v), "arcade-ammo")),
    settingRow("Reloads", `Off: the magazine feeds straight from the reserve, so nobody reloads.${mapSays(onOff(own.reloads))}`, ruleSwitch("arcade-reloads", "Reloads", play.reloads, pick("reloads"))),
    settingRow("Bullets through walls", `On: strong rounds pass thin cover, weakened. Off: cover stops every round (glass still breaks).${mapSays(onOff(own.wallPenetration))}`, ruleSwitch("arcade-walls", "Bullets through walls", play.wallPenetration, pick("wallPenetration"))),
    settingRow("Damage", `Everything players, bots and enemies deal, for every weapon alike (falls and hazards unchanged).${mapSays(scaleLabel(own.damageScale))}`, choice(scales, String(play.damageScale), (v) => pick("damageScale")(Number(v)), "arcade-damage")),
    settingRow("Health", `Players' and bots' effective health: damage they take is divided by it.${mapSays(scaleLabel(own.healthScale))}`, choice(scales, String(play.healthScale), (v) => pick("healthScale")(Number(v)), "arcade-health"))
  ];
}
export {
  combatRows
};
