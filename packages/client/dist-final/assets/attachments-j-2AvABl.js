import { T as TransformNode, b as StandardMaterial, c as Color3 } from "./babylon-ovio-Tqh.js";
import { C as CreateCylinder } from "./cylinderBuilder-BaS2IXRK.js";
import { at as reduceFlashing } from "./index-ooCRoUEi.js";
import { a as attachmentKeyOf, A as ATTACHMENT_KINDS, b as attachmentMods, W as WEAPON_ATTACHMENTS, c as attachmentsOn } from "./attachments-CZjijV6L.js";
import { p as picksFor } from "./optics-eTLoF_66.js";
import "./vendor-BdnktCrm.js";
import "./optics.generated-CP5pKkmC.js";
const attachmentsFor = (def, slot) => attachmentsOn(def.id, picksFor(slot));
const attachmentModsFor = (def, slot) => attachmentMods(def.id, picksFor(slot));
function pickedAttachmentModels() {
  const out = /* @__PURE__ */ new Set();
  for (const [key, kind] of Object.entries(picksFor())) if (attachmentKeyOf(key) && ATTACHMENT_KINDS[kind]) out.add(ATTACHMENT_KINDS[kind].model);
  return [...out];
}
function attachmentSig(def, slot) {
  const a = attachmentsFor(def, slot);
  return `${a.muzzle?.id ?? ""}/${a.underbarrel?.id ?? ""}/${a.side?.id ?? ""}/${a.magazine?.id ?? ""}`;
}
function muzzleReach(def, slot) {
  const m = attachmentsFor(def, slot).muzzle;
  const g = WEAPON_ATTACHMENTS[def.id]?.muzzle;
  return m && g ? m.half[2] * 2 * g.scale : 0;
}
function holdWith(def, hold, slot) {
  const u = attachmentsFor(def, slot).underbarrel;
  const g = WEAPON_ATTACHMENTS[def.id]?.underbarrel;
  if (!u || !g || hold.style !== "long" || u.deployed) return hold;
  const h = u.hand ?? [0, -u.half[1], 0];
  return { ...hold, support: [g.at[0] + h[0] * g.scale, g.at[1] + h[1] * g.scale, g.at[2] + h[2] * g.scale] };
}
function attachAttachments(gun, def, own, carried, load) {
  const slots = WEAPON_ATTACHMENTS[def.id];
  if (!slots || !Object.values(carried).some(Boolean)) return null;
  const scene = gun.getScene();
  const root = new TransformNode(`attachments_${def.id}`, scene);
  root.parent = gun;
  const put = (holder, path) => void load(path).then(
    (node) => {
      if (holder.isDisposed()) return node.dispose();
      node.parent = holder;
      for (const m of node.getChildMeshes()) {
        m.isPickable = false;
        if (own) m.renderingGroupId = 1;
      }
    },
    () => void 0
  );
  for (const slot of ["muzzle", "underbarrel", "side", "magazine"]) {
    const k = carried[slot];
    const g = slots[slot];
    if (!k || !g) continue;
    const holder = new TransformNode(`attachment_${slot}`, scene);
    holder.parent = root;
    const s = g.scale;
    holder.position.set(g.at[0] - (slot === "side" ? k.half[0] * s : 0), g.at[1] - (slot === "underbarrel" || slot === "magazine" ? k.half[1] * s : 0), g.at[2] + (slot === "muzzle" ? k.half[2] * s : 0));
    holder.scaling.setAll(s);
    if (k.turn) holder.rotation.y = k.turn * Math.PI / 180;
    put(holder, k.model);
    if (k.deployed && k.deployedHalf) {
      const legs = new TransformNode("attachment_deployed", scene);
      legs.parent = root;
      legs.position.set(g.at[0], g.at[1] - k.deployedHalf[1] * s, g.at[2] + k.half[2] * s * 0.6);
      legs.scaling.setAll(s);
      legs.setEnabled(false);
      put(legs, k.deployed);
    }
    if (k.beam) beamOn(holder, k, own, scene);
  }
  return root;
}
function setBraced(root, braced) {
  if (!root) return;
  const legs = root.getChildTransformNodes(true).find((n) => n.name === "attachment_deployed");
  if (!legs || legs.isEnabled(false) === braced) return;
  legs.setEnabled(braced);
  const folded = root.getChildTransformNodes(true).find((n) => n.name === "attachment_underbarrel");
  folded?.setEnabled(!braced);
}
const LASER_LENGTH = 40;
const LIGHT_LENGTH = 6;
function beamOn(holder, k, own, scene) {
  const laser = k.beam === "laser";
  if (!laser && own) return;
  const calm = reduceFlashing();
  const length = laser ? LASER_LENGTH : LIGHT_LENGTH;
  const mesh = CreateCylinder(`beam_${k.beam}`, laser ? { height: length, diameter: 4e-3, tessellation: 6 } : { height: length, diameterTop: 1.6, diameterBottom: 0.04, tessellation: 16, cap: 0 }, scene);
  const m = new StandardMaterial(`beamMat_${k.beam}`, scene);
  m.disableLighting = true;
  m.emissiveColor = laser ? new Color3(1, 0.12, 0.08) : new Color3(1, 0.96, 0.85);
  m.alpha = laser ? calm ? 0.35 : 0.6 : calm ? 0.05 : 0.09;
  m.disableDepthWrite = true;
  m.backFaceCulling = false;
  mesh.material = m;
  mesh.isPickable = false;
  mesh.metadata = { effect: true };
  mesh.parent = holder;
  mesh.rotation.x = Math.PI / 2;
  mesh.position.z = k.half[2] + length / 2 / (holder.scaling.z || 1);
  mesh.scaling.setAll(1 / (holder.scaling.x || 1));
}
export {
  attachAttachments,
  attachmentModsFor,
  attachmentSig,
  attachmentsFor,
  holdWith,
  muzzleReach,
  pickedAttachmentModels,
  setBraced
};
