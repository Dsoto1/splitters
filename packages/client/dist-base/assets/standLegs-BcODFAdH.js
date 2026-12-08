import { Q as Quaternion, V as Vector3 } from "./babylon-ovio-Tqh.js";
const STANCE_LEAN = 3;
const STANCE_TAKE = 0.85;
const KNEE_OUT = 6;
const TOE_OUT = 7;
const rad = (d) => d * Math.PI / 180;
function turn(from, to) {
  const q = new Quaternion();
  Quaternion.FromUnitVectorsToRef(from.normalizeToNew(), to.normalizeToNew(), q);
  return q;
}
function standTargets(hip, knee, ankle, up, out, forward) {
  const thigh = Vector3.Distance(hip, knee);
  const shin = Vector3.Distance(knee, ankle);
  const leg = ankle.subtract(hip);
  const drop = -Vector3.Dot(leg, up);
  const side = Vector3.Dot(leg, out);
  const most = Math.max(0, drop) * Math.tan(rad(STANCE_LEAN));
  const inBy = side > most ? (side - most) * STANCE_TAKE : 0;
  const target = ankle.subtract(out.scale(inBy));
  const ahead = forward.scale(Math.cos(rad(KNEE_OUT))).add(out.scale(Math.sin(rad(KNEE_OUT))));
  const mid = hip.add(target).scale(0.5);
  return { ankle: target, pole: mid.add(ahead.scale(thigh + shin)) };
}
function standLeg(space, leg, up, out, forward, weight) {
  if (weight <= 0) return;
  const footRot = space.rot(leg.foot);
  const a = space.pos(leg.thigh);
  const b = space.pos(leg.calf);
  const c = space.pos(leg.foot);
  const toes = space.pos(leg.ball).subtract(c);
  const { ankle, pole } = standTargets(a, b, c, up, out, forward);
  const l1 = Vector3.Distance(a, b);
  const l2 = Vector3.Distance(b, c);
  const toTarget = ankle.subtract(a);
  const d = Math.min(Math.max(toTarget.length(), Math.abs(l1 - l2) + 1e-4), (l1 + l2) * 0.999);
  const dir = toTarget.normalize();
  const toPole = pole.subtract(a);
  const bend = toPole.subtract(dir.scale(Vector3.Dot(toPole, dir))).normalize();
  const cosA = (l1 * l1 + d * d - l2 * l2) / (2 * l1 * d);
  const knee = a.add(dir.scale(l1 * cosA)).add(bend.scale(l1 * Math.sqrt(Math.max(0, 1 - cosA * cosA))));
  space.setRot(leg.thigh, turn(b.subtract(a), knee.subtract(a)).multiply(space.rot(leg.thigh)), weight);
  const b2 = space.pos(leg.calf);
  const c2 = space.pos(leg.foot);
  space.setRot(leg.calf, turn(c2.subtract(b2), a.add(dir.scale(d)).subtract(b2)).multiply(space.rot(leg.calf)), weight);
  const flat = toes.subtract(up.scale(Vector3.Dot(toes, up)));
  let yaw = 0;
  if (flat.lengthSquared() > 1e-10) {
    flat.normalize();
    const want = forward.scale(Math.cos(rad(TOE_OUT))).add(out.scale(Math.sin(rad(TOE_OUT))));
    yaw = Math.atan2(Vector3.Dot(Vector3.Cross(flat, want), up), Vector3.Dot(flat, want));
  }
  space.setRot(leg.foot, Quaternion.RotationAxis(up, yaw).multiply(footRot), weight);
  shareWristTwist(leg.calf, leg.foot, leg.footRest, weight);
  shareWristTwist(leg.thigh, leg.calf, leg.calfRest, weight);
}
function standLegs(space, legs, upWorld, forwardWorld, weight) {
  if (weight <= 1e-3) return;
  const o = space.point(Vector3.Zero());
  const up = space.point(upWorld).subtract(o).normalize();
  const hl = space.pos(legs.l.thigh);
  const hr = space.pos(legs.r.thigh);
  const across = hr.subtract(hl);
  across.subtractInPlace(up.scale(Vector3.Dot(across, up)));
  if (across.lengthSquared() < 1e-10) return;
  across.normalize();
  const fw = space.point(forwardWorld).subtract(o);
  fw.subtractInPlace(up.scale(Vector3.Dot(fw, up))).subtractInPlace(across.scale(Vector3.Dot(fw, across)));
  if (fw.lengthSquared() < 1e-10) return;
  fw.normalize();
  const toes = space.pos(legs.l.ball).subtract(space.pos(legs.l.foot)).add(space.pos(legs.r.ball).subtract(space.pos(legs.r.foot)));
  if (Vector3.Dot(toes, fw) < 0) fw.negateInPlace();
  standLeg(space, legs.l, up, across.negate(), fw, weight);
  standLeg(space, legs.r, up, across, fw, weight);
}
function wristTwist(lower, hand, rest) {
  const q = hand.rotationQuaternion;
  if (!q || !rest || hand.parent !== lower || hand.position.lengthSquared() < 1e-10) return null;
  const d = q.multiply(Quaternion.Inverse(rest));
  if (d.w < 0) d.scaleInPlace(-1);
  const u = hand.position.normalizeToNew();
  return 2 * Math.atan2(d.x * u.x + d.y * u.y + d.z * u.z, d.w);
}
function shareWristTwist(lower, hand, rest, share) {
  const t = wristTwist(lower, hand, rest);
  const lq = lower.rotationQuaternion;
  const hq = hand.rotationQuaternion;
  if (t === null || !lq || !hq) return;
  const by = share * t;
  if (Math.abs(by) < 1e-3) return;
  const u = hand.position.normalizeToNew();
  lq.multiplyInPlace(Quaternion.RotationAxis(u, by));
  Quaternion.RotationAxis(u, -by).multiplyToRef(hq, hq);
}
export {
  KNEE_OUT,
  STANCE_LEAN,
  STANCE_TAKE,
  TOE_OUT,
  shareWristTwist,
  standLeg,
  standLegs,
  standTargets,
  wristTwist
};
