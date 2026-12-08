import { g as getWeapon } from "./weaponTable-4Tb3UNEu.js";
import { C, M } from "./weaponTable-4Tb3UNEu.js";
import { g } from "./weaponSets-8FqcOgO6.js";
import { fJ as thematicLoadout } from "./index-BeUfPjlg.js";
import "./items-DoGm0VSS.js";
import "./pickupRoll-nXTMZGPL.js";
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
