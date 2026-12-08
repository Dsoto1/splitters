import { V as Vector3, M as Matrix, Q as Quaternion } from "./babylon-ovio-Tqh.js";
import { a2 as armReach, a3 as solveArm, a4 as palmOnGrip, a5 as meleeFist, a6 as gunAxes, a7 as gripHand, a8 as turnHand, a9 as palmWorld, aa as knuckleLine, ab as SHIELD_HOLD_3P } from "./index-BeUfPjlg.js";
import { s } from "./weaponScale-CgVsQ0oJ.js";
import "./vendor-BdnktCrm.js";
const SHIELD_RAISED_3P = { ahead: 0.72, down: 0.12, out: -0.32, turn: -0.05 };
const BLADE_GUARD_3P = { ahead: 0.46, down: 0.58, out: 0.16, tip: 1.25, inward: 0 };
const BLADE_READY_3P = { ahead: 0.4, down: 0.62, out: 0.12, tip: 1, inward: 0.35 };
const SPEAR_GUARD_3P = { ahead: 0.3, down: 0.72, out: 0.05, tip: 0.2, inward: 0.32 };
const SPEAR_SHIELD_3P = { ahead: 0.24, down: 0.64, out: 0.2, tip: 1.3, inward: 0 };
const FREE_ARM_3P = { ahead: 0.16, down: 0.9, out: 0.14 };
function guardPlace(g, shoulder, facing, reach, edge) {
  const ahead = new Vector3(0, 0, 1).applyRotationQuaternion(facing);
  const up = new Vector3(0, 1, 0).applyRotationQuaternion(facing);
  const right = new Vector3(1, 0, 0).applyRotationQuaternion(facing);
  const hand = shoulder.add(ahead.scale(g.ahead * reach)).add(up.scale(-g.down * reach)).add(right.scale(g.out * reach));
  let rot = facing.multiply(Quaternion.RotationAxis(Vector3.Up(), -g.inward)).multiply(Quaternion.RotationAxis(Vector3.Right(), -g.tip));
  if (g.roll) rot = rot.multiply(Quaternion.RotationAxis(Vector3.Forward(), g.roll));
  if (edge) rot = edgeForward(rot, ahead, right, edge.y);
  return { hand, rot };
}
function edgeForward(rot, ahead, right, edgeY) {
  let best = rot;
  let score = -Infinity;
  for (let k = 0; k < 4; k++) {
    const q = rot.multiply(Quaternion.RotationAxis(Vector3.Forward(), k * Math.PI / 2));
    const edgeAxis = (edgeY ? new Vector3(0, 1, 0) : new Vector3(1, 0, 0)).applyRotationQuaternion(q);
    const handSide = (edgeY ? new Vector3(-1, 0, 0) : new Vector3(0, 1, 0)).applyRotationQuaternion(q);
    const s2 = Math.abs(Vector3.Dot(edgeAxis, ahead)) + Vector3.Dot(handSide, right);
    if (s2 > score) [best, score] = [q, s2];
  }
  return best;
}
const edgeYOf = /* @__PURE__ */ new WeakMap();
const SHIELD_ARM_3P = {
  raised(r) {
    const lo = SHIELD_HOLD_3P;
    const hi = SHIELD_RAISED_3P;
    return { ahead: lo.ahead + (hi.ahead - lo.ahead) * r, down: lo.down + (hi.down - lo.down) * r, out: lo.out + (hi.out - lo.out) * r, turn: lo.turn + (hi.turn - lo.turn) * r };
  },
  melee(space, r, l, rAt, lAt, grip, facing, scale, ik, shield, weapon) {
    const spear = !!grip.support;
    const kind = spear ? shield ? "spearShield" : "spear" : shield ? "bladeShield" : "blade";
    let edgeY = false;
    if (weapon) {
      edgeY = edgeYOf.get(weapon) ?? this.edgeY(weapon);
      edgeYOf.set(weapon, edgeY);
    }
    if (ik > 0) {
      const at = this.guard(space, r, rAt, grip.grip, facing, scale, 0, kind, edgeY);
      const m = Matrix.FromQuaternionToRef(at.rot, new Matrix());
      gripHand(space, r, m, "grip", ik);
      if (!spear) {
        const f = this.fist(m, edgeY);
        turnHand(space, r, f.fingers, f.palm, ik);
      }
    }
    const gripped = this.guard(space, r, rAt, grip.grip, facing, scale, ik, kind, edgeY);
    if (ik > 0) gripped.pos = palmWorld(r).add(knuckleLine(r)).subtract(new Vector3(grip.grip[0], grip.grip[1], grip.grip[2]).scale(scale).applyRotationQuaternion(gripped.rot));
    if (!spear && !shield) this.rest(space, l, lAt, facing, scale, ik);
    return { gripped, support: spear && !shield, ...spear ? {} : { thumb: this.fist(Matrix.FromQuaternionToRef(gripped.rot, new Matrix()), edgeY).thumb } };
  },
  edgeY(weapon) {
    const into = weapon.computeWorldMatrix(true).clone().invert().multiply(Matrix.Scaling(weapon.scaling.x, weapon.scaling.y, weapon.scaling.z));
    const min = new Vector3(Infinity, Infinity, Infinity);
    const max = min.scale(-1);
    for (const m of weapon.getChildMeshes()) {
      const to = m.computeWorldMatrix(true).multiply(into);
      for (const v of m.getBoundingInfo().boundingBox.vectors) {
        const p = Vector3.TransformCoordinates(v, to);
        min.minimizeInPlace(p);
        max.maximizeInPlace(p);
      }
    }
    return max.y - min.y > max.x - min.x;
  },
  fist(weapon, edgeY) {
    return meleeFist(gunAxes(weapon), edgeY ? { edge: "y" } : {});
  },
  guard(space, arm, shoulder, grip, facing, scale, ik, kind, edgeY = false) {
    const reach = armReach(arm.upper, arm.lower, arm.hand, arm.palm);
    const blade = (kind === "blade" || kind === "bladeShield") && !edgeY;
    const g = kind === "spear" ? SPEAR_GUARD_3P : kind === "spearShield" ? SPEAR_SHIELD_3P : kind === "bladeShield" ? BLADE_GUARD_3P : BLADE_READY_3P;
    const { hand, rot } = guardPlace(g, shoulder, facing, reach, blade ? { y: edgeY } : void 0);
    if (ik > 0) {
      const ahead = new Vector3(0, 0, 1).applyRotationQuaternion(facing);
      const right = new Vector3(1, 0, 0).applyRotationQuaternion(facing);
      const pole = shoulder.add(right.scale(0.35 * scale)).add(new Vector3(0, -0.45 * scale, 0)).add(ahead.scale(-0.25 * scale));
      solveArm(space, arm, palmOnGrip(arm, hand, scale), pole, ik);
    }
    return { rot, pos: hand.subtract(new Vector3(grip[0], grip[1], grip[2]).scale(scale).applyRotationQuaternion(rot)) };
  },
  rest(space, arm, shoulder, facing, scale, ik) {
    if (ik <= 0) return;
    const reach = armReach(arm.upper, arm.lower, arm.hand, arm.palm);
    const ahead = new Vector3(0, 0, 1).applyRotationQuaternion(facing);
    const right = new Vector3(1, 0, 0).applyRotationQuaternion(facing);
    const f = FREE_ARM_3P;
    const hand = shoulder.add(ahead.scale(f.ahead * reach)).add(new Vector3(0, -f.down * reach, 0)).add(right.scale(-f.out * reach));
    const pole = shoulder.add(right.scale(-0.2 * scale)).add(new Vector3(0, -0.3 * scale, 0)).add(ahead.scale(-0.4 * scale));
    solveArm(space, arm, hand, pole, ik);
  }
};
export {
  BLADE_GUARD_3P,
  BLADE_READY_3P,
  FREE_ARM_3P,
  SHIELD_ARM_3P,
  SHIELD_RAISED_3P,
  SPEAR_GUARD_3P,
  SPEAR_SHIELD_3P,
  guardPlace,
  s as scaleWeaponModel
};
