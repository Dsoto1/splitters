import { VertexBuffer } from '@babylonjs/core/Buffers/buffer';
import { Matrix, Quaternion, Vector3 } from '@babylonjs/core/Maths/math.vector';
import type { TransformNode } from '@babylonjs/core/Meshes/transformNode';
import { palmOnGrip, palmWorld, refreshArm, solveArm, turnHand, type Arm, type SkeletonSpace } from './characterAnimator.ts';
import { FOOT_BACK, RUNG_OUT, RUNG_THICK, SHOULDER_ALONG, limbAt, type ClimbPlace, type ClimbReach, type Limb } from './ladderClips.ts';
import type { Leg } from './standLegs.ts';
import { lookHitbox } from '@tiletrigger/shared';
import type { AnimationGroup } from '@babylonjs/core/Animations/animationGroup';
import type { CharacterInstance } from '../content/characters.ts';
import { freshWorld } from './freshWorld.ts';

/**
 * A climbing body's hands and feet on the rungs, after its clips (ladderClips.ts says which rung; docs/CHARACTERS.md, "Ladder clips").
 * The body stays where the host has it, so a shot meets what one sees: only the limbs reach, and the hips keep the height they stand
 * at (the clips bob and crouch by up to 40 cm). The gun is on the back meanwhile. Installed by the match's view (useClimbPose), out of the
 * menu's first load.
 */
export interface ClimbPoseInput {
  space: SkeletonSpace;
  ladder: ClimbPlace;
  arms: { r: Arm; l: Arm } | null;
  legs: { r: Leg; l: Leg } | null;
  /** The body's size against a 1.8 m one, and its reach. */
  scale: number;
  reach: ClimbReach;
  /** How far the hands and the feet are the ladder's (0..1). */
  hands: number;
  steps: number;
  /** The ankle joint's height over the sole (model m). */
  ankle: number;
}

/** A hand is so far to its side of the body's middle, a foot so far (m at a 1.8 m body); on a narrow ladder they keep this far in from its rails. */
const HAND_SIDE = 0.2;
const FOOT_SIDE = 0.13;
const RAIL_IN = 0.1;

const turnTo = (from: Vector3, to: Vector3): Quaternion => {
  const q = new Quaternion();
  Quaternion.FromUnitVectorsToRef(from.normalizeToNew(), to.normalizeToNew(), q);
  return q;
};

/** A leg as two bones: the ankle to `target`, the knee toward `pole` (world), the foot kept as it was, blended by `weight`. */
function solveLeg(space: SkeletonSpace, leg: Leg, target: Vector3, pole: Vector3, weight: number): void {
  const footRot = space.rot(leg.foot);
  const a = space.pos(leg.thigh);
  const b = space.pos(leg.calf);
  const c = space.pos(leg.foot);
  const l1 = Vector3.Distance(a, b);
  const l2 = Vector3.Distance(b, c);
  const to = space.point(target).subtract(a);
  const d = Math.min(Math.max(to.length(), Math.abs(l1 - l2) + 1e-4), (l1 + l2) * 0.999);
  const dir = to.normalize();
  const side = space.point(pole).subtract(a);
  const bend = side.subtract(dir.scale(Vector3.Dot(side, dir))).normalize();
  const cos = (l1 * l1 + d * d - l2 * l2) / (2 * l1 * d);
  const knee = a.add(dir.scale(l1 * cos)).add(bend.scale(l1 * Math.sqrt(Math.max(0, 1 - cos * cos))));
  space.setRot(leg.thigh, turnTo(b.subtract(a), knee.subtract(a)).multiply(space.rot(leg.thigh)), weight);
  const b2 = space.pos(leg.calf);
  const c2 = space.pos(leg.foot);
  space.setRot(leg.calf, turnTo(c2.subtract(b2), a.add(dir.scale(d)).subtract(b2)).multiply(space.rot(leg.calf)), weight);
  space.setRot(leg.foot, footRot, weight);
}

/** The shoulder brought toward a palm's place out of the arm's reach, by its collarbone: as far as it needs, `most` metres at most. */
function reachOut(space: SkeletonSpace, arm: Arm, palm: Vector3, most: number, weight: number): void {
  const clav = arm.upper.parent as TransformNode | null;
  if (!clav?.rotationQuaternion) return;
  const at = (n: TransformNode) => (freshWorld(n), n.getAbsolutePosition().clone());
  const [from, shoulder, elbow, wrist] = [at(clav), at(arm.upper), at(arm.lower), at(arm.hand)];
  const reach = (Vector3.Distance(shoulder, elbow) + Vector3.Distance(elbow, wrist)) * 0.97;
  const to = palm.subtract(palmWorld(arm).subtract(wrist)).subtract(shoulder);
  const short = Math.min(most, to.length() - reach);
  if (short <= 0) return;
  const [a, b, c] = [from, shoulder, shoulder.add(to.normalize().scale(short))].map((v) => space.point(v)) as [Vector3, Vector3, Vector3];
  space.setRot(clav, turnTo(b.subtract(a), c.subtract(a)).multiply(space.rot(clav)), weight);
  refreshArm(arm);
}

/** The ladder's way out from the wall, and the climber's right. */
const axes = (l: Pick<ClimbPlace, 'yaw'>) => {
  const out = new Vector3(Math.sin(l.yaw), 0, Math.cos(l.yaw));
  return { out, right: new Vector3(-out.z, 0, out.x) };
};

/** Where a body's hand or foot belongs in the world: the middle of its rung for a hand, the top of it for a sole (or between two). */
export function rungPlace(limb: Limb, l: ClimbPlace, reach: ClimbReach, scale: number): { at: Vector3; holds: boolean } {
  const { out, right } = axes(l);
  const foot = new Vector3(l.pos.x, l.pos.y, l.pos.z);
  const middle = Vector3.Dot(new Vector3(l.feet.x, l.feet.y, l.feet.z).subtract(foot), right);
  const within = Math.max(0.02, l.width / 2 - RAIL_IN);
  const w = limbAt(limb, l.feet.y - l.pos.y, l.height, reach, scale);
  const side = (limb.endsWith('_r') ? 1 : -1) * (limb.startsWith('hand') ? HAND_SIDE : FOOT_SIDE) * scale;
  const x = Math.max(-within, Math.min(within, middle + side));
  return { at: foot.add(right.scale(x)).add(out.scale(RUNG_OUT + w.away)).addInPlaceFromFloats(0, w.y, 0), holds: w.holds };
}

export function climbPose(o: ClimbPoseInput): void {
  const { space, ladder: l, scale: k } = o;
  const { out, right } = axes(l);
  const up = Vector3.Up();
  if (o.legs && o.steps > 0) {
    for (const side of ['r', 'l'] as const) {
      const leg = o.legs[side];
      const sign = side === 'r' ? 1 : -1;
      const { at } = rungPlace(`foot_${side}`, l, o.reach, k);
      const ankle = at.add(up.scale(o.ankle * k)).add(out.scale(FOOT_BACK * k));
      const hip = leg.thigh.getAbsolutePosition();
      // The knee out to its side and up: against the wall it has no room ahead.
      const pole = hip.add(right.scale(sign * 0.8 * k)).subtract(out.scale(0.7 * k)).add(up.scale(0.3 * k));
      // The sole all but level over the rung, the toes a little out (the ankle stands over the ball of the foot).
      const toes = space.pos(leg.ball).subtract(space.pos(leg.foot));
      const o0 = space.point(Vector3.Zero());
      const want = space.point(out.scale(-1).add(right.scale(sign * 0.25)).add(up.scale(-0.5))).subtract(o0);
      if (toes.lengthSquared() > 1e-10) space.setRot(leg.foot, turnTo(toes, want).multiply(space.rot(leg.foot)), o.steps);
      solveLeg(space, leg, ankle, pole, o.steps);
    }
  }
  if (o.arms && o.hands > 0) {
    for (const side of ['r', 'l'] as const) {
      const arm = o.arms[side];
      const sign = side === 'r' ? 1 : -1;
      const { at } = rungPlace(`hand_${side}`, l, o.reach, k);
      const shoulder = arm.upper.getAbsolutePosition();
      // The fist round the rung from the climber's side, the fingers over its top.
      const ahead = out.scale(-1);
      turnHand(space, arm, up.scale(0.75).add(ahead.scale(0.66)), ahead.scale(0.75).subtract(up.scale(0.66)), o.hands);
      const pole = shoulder.add(right.scale(sign * 0.5 * k)).subtract(up.scale(0.45 * k)).add(out.scale(0.15 * k));
      const palm = palmOnGrip(arm, at.add(out.scale(RUNG_THICK / 2)), k);
      reachOut(space, arm, palm, SHOULDER_ALONG * k, o.hands);
      solveArm(space, arm, palm, pole, o.hands);
    }
  }
}

/** Where a gun lies on a body's back, in its chest joint's space: a point on the skin (or the cape), the way out from it, and up the spine. */
interface Back {
  at: Vector3;
  out: Vector3;
  up: Vector3;
}
/** Kept by look: every body of one has the same back. */
const backs = new Map<string, Back>();
/** The strip of the back a gun lies on (m): so far to either side of the spine, from so far under the chest's joint to so far over it. */
const STRIP = { side: 0.1, under: 0.24, over: 0.06 };

/** The skin furthest back along the spine, read off the bind pose (no skinning: a fraction of a millisecond, once a look). */
function backOf(ch: CharacterInstance): Back {
  const kept = ch.look ? backs.get(ch.look) : undefined;
  if (kept) return kept;
  let found: Back | null = null;
  let deep = 0;
  for (const mesh of ch.meshes) {
    const pos = mesh.isDisposed() || /_lod/.test(mesh.name) ? null : mesh.getVerticesData(VertexBuffer.PositionKind);
    const bones = mesh.skeleton?.bones;
    if (!pos || !bones) continue;
    const bind = (name: string) => bones.find((b) => b.name === name || b.getTransformNode()?.name === name)?.getAbsoluteInverseBindMatrix();
    const [chest, neck, foot, ball] = ['spine_03', 'neck_01', 'foot_r', 'ball_r'].map(bind);
    if (!chest || !neck || !foot || !ball) continue;
    const from = (m: Matrix) => Vector3.TransformCoordinates(Matrix.Invert(m).getTranslation(), chest);
    const spine = from(neck);
    const metre = spine.length() / Math.max(1e-6, Vector3.Distance(ch.joints.get('spine_03')!.getAbsolutePosition(), ch.joints.get('neck_01')!.getAbsolutePosition()) / (ch.root.absoluteScaling.y || 1));
    const toes = from(ball).subtract(from(foot));
    const up = spine.normalizeToNew();
    const out = toes.subtract(up.scale(Vector3.Dot(toes, up))).normalize().scaleInPlace(-1);
    const side = Vector3.Cross(up, out);
    const p = new Vector3();
    for (let i = 0; i < pos.length; i += 3) {
      Vector3.TransformCoordinatesFromFloatsToRef(pos[i]!, pos[i + 1]!, pos[i + 2]!, chest, p);
      const h = Vector3.Dot(p, up);
      if (Math.abs(Vector3.Dot(p, side)) > STRIP.side * metre || h < -STRIP.under * metre || h > STRIP.over * metre) continue;
      deep = Math.max(deep, Vector3.Dot(p, out));
    }
    found = { at: out.scale(deep), out, up };
  }
  const back = found ?? { at: Vector3.Zero(), out: new Vector3(0, 0, -1), up: Vector3.Up() };
  if (ch.look && found) backs.set(ch.look, back);
  return back;
}

/** Half a gun's thickness and the sling's slack (m), and how far down the back from the chest's joint its grip lies (m at a 1.8 m body). */
const GUN_HALF = 0.025;
const GRIP_DOWN = 0.2;

/**
 * Where a gun goes on the back, in the world: flat against it, the barrel up over the left shoulder (`side` 1; a pair's second one over
 * the right, -1), the grip at the waist. `grip`: its grip in the model, `gun` its drawn size.
 */
export function backSling(ch: CharacterInstance, grip: readonly [number, number, number], gun: number, scale: number, side: 1 | -1): { pos: Vector3; rot: Quaternion } {
  const back = backOf(ch);
  const chest = ch.joints.get('spine_03')!;
  freshWorld(chest);
  const m = chest.getWorldMatrix();
  const out = Vector3.TransformNormal(back.out, m).normalize();
  const up = Vector3.TransformNormal(back.up, m).normalize();
  // (The body's own right, seen from behind it.)
  const right = Vector3.Cross(out, up).normalize();
  const barrel = up.scale(0.9).subtract(right.scale(0.42 * side)).normalize();
  // The gun's side against the back.
  const rot = Quaternion.RotationQuaternionFromAxis(out, Vector3.Cross(barrel, out), barrel);
  const at = Vector3.TransformCoordinates(back.at, m)
    .add(out.scale(GUN_HALF * scale))
    .subtract(up.scale(GRIP_DOWN * scale))
    .add(right.scale(0.09 * scale * side));
  return { rot, pos: at.subtract(new Vector3(grip[0], grip[1], grip[2]).scale(gun).applyRotationQuaternion(rot)) };
}

/** Where the host tests a shot at a look's head (sim/lookHitbox.ts), in the body's own frame (m at a 1.8 m body), and that point in its head joint. */
export interface HeadShape {
  place: Vector3;
  inJoint: Vector3;
}
/** Kept by look. */
const heads = new Map<string, HeadShape | null>();
/** From the hips to the head: what a head's place in the aim clip hangs on. */
const TO_HEAD = ['Head', 'neck_01', 'spine_03', 'spine_02', 'spine_01', 'pelvis', 'root'];

/**
 * A look's head as the host has it. Its shapes were measured in the aim clip's first frame (tools/content/hitboxes.mjs), so the body is put
 * into that for a moment, here and once for each look. `base`: where its root stands. Null: no such look, or no head shape.
 */
export function headShape(ch: CharacterInstance, aim: AnimationGroup | undefined, base: Vector3): HeadShape | null {
  if (!ch.look || !aim) return null;
  const kept = heads.get(ch.look);
  if (kept !== undefined) return kept;
  const at = lookHitbox(ch.look).box.stand.head;
  const holder = ch.root.parent as TransformNode | null;
  const joints = TO_HEAD.flatMap((n) => ch.joints.get(n) ?? []);
  const head = ch.joints.get('Head');
  if (!at || !holder || !head) {
    heads.set(ch.look, null);
    return null;
  }
  const were = joints.map((j) => ({ j, pos: j.position.clone(), rot: j.rotationQuaternion?.clone() ?? null }));
  const root = { pos: ch.root.position.clone(), y: ch.root.rotation.y };
  for (const t of aim.targetedAnimations) {
    if (!joints.includes(t.target as TransformNode)) continue;
    const key = t.animation.getKeys()[0]?.value as Vector3 | Quaternion | undefined;
    if (t.animation.targetProperty === 'rotationQuaternion' && key) (t.target as TransformNode).rotationQuaternion?.copyFrom(key as Quaternion);
    else if (t.animation.targetProperty === 'position' && key) (t.target as TransformNode).position.copyFrom(key as Vector3);
  }
  ch.root.position.copyFrom(base);
  ch.root.rotation.y = 0;
  freshWorld(holder);
  freshWorld(ch.root);
  freshWorld(head);
  const place = new Vector3(at.x, at.y, at.z);
  const inJoint = Vector3.TransformCoordinates(Vector3.TransformCoordinates(place, holder.getWorldMatrix()), Matrix.Invert(head.getWorldMatrix()));
  for (const { j, pos, rot } of were) {
    j.position.copyFrom(pos);
    if (rot) j.rotationQuaternion?.copyFrom(rot);
  }
  ch.root.position.copyFrom(root.pos);
  ch.root.rotation.y = root.y;
  const found = { place, inJoint };
  heads.set(ch.look, found);
  return found;
}

/** What the match's view gives the animator (useClimbPose). */
export const CLIMB_PARTS = { pose: climbPose, sling: backSling, head: headShape };
export type ClimbParts = typeof CLIMB_PARTS;
