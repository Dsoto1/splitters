import { g as getWeapon } from "./weaponTable-qFRFmUA6.js";
import { C, M } from "./weaponTable-qFRFmUA6.js";
import { g } from "./weaponSets-DlpLUWFG.js";
import { fJ as thematicLoadout } from "./index-ooCRoUEi.js";
import "./items-BHjsZU41.js";
import "./pickupRoll-BsaaKE3V.js";
import "./babylon-ovio-Tqh.js";
import "./vendor-BdnktCrm.js";
function withThematic(kit, look) {
  const own = thematicLoadout(look);
  if (!own) return kit;
  const slots = new Set(own.map((id) => getWeapon(id).slot));
  return [...kit.filter((id) => !slots.has(getWeapon(id).slot) && !own.includes(id)), ...own];
}
export {
  C as CORE_WEAPONS,
  M as MODEL_FALLBACKS,
  getWeapon,
  g as setThrowables,
  withThematic
};
