import { V as Vector3, T as TransformNode } from "./babylon-ovio-Tqh.js";
function weaponModelScale(def, firstPerson) {
  const a = def.view.modelScale;
  const b = firstPerson ? void 0 : def.view.modelScale3p;
  if (!a && !b) return null;
  return [(a?.[0] ?? 1) * (b?.[0] ?? 1), (a?.[1] ?? 1) * (b?.[1] ?? 1), (a?.[2] ?? 1) * (b?.[2] ?? 1)];
}
const FACE_FLIP_NODE = "faceFlip";
function faceFlipModel(node, def) {
  if (!def.view.faceFlip || node.metadata?.faceFlipped) return;
  const turn = new TransformNode(`${node.name}_${FACE_FLIP_NODE}`, node.getScene());
  turn.parent = node;
  turn.rotation.y = Math.PI;
  for (const c of node.getChildren().slice()) if (c !== turn) c.parent = turn;
  node.metadata = { ...node.metadata ?? {}, faceFlipped: true };
}
function scaleWeaponModel(node, def, firstPerson = false) {
  faceFlipModel(node, def);
  const k = weaponModelScale(def, firstPerson);
  if (!k || node.metadata?.weaponScaled) return;
  node.scaling.multiplyInPlace(new Vector3(k[0], k[1], k[2]));
  node.metadata = { ...node.metadata ?? {}, weaponScaled: true };
}
export {
  scaleWeaponModel as s
};
