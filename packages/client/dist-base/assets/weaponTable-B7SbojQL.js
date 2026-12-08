import { g as getWeapon } from "./weaponTable-BN90-wto.js";
import { C, M } from "./weaponTable-BN90-wto.js";
import { g } from "./weaponSets-9gA7IZmD.js";
import { fJ as thematicLoadout } from "./index-C8O3weNP.js";
import "./items-zjTK-y8B.js";
import "./pickupRoll-LMCaMdjM.js";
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
