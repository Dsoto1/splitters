import { Quaternion, Vector3 } from '@babylonjs/core/Maths/math.vector';
import { SHIELD_HOLD_3P, palmOnGrip, solveArm, type Arm, type ShieldArm3p, type SkeletonSpace } from './characterAnimator.ts';
import { armReach } from './torsoSurface.ts';

// The shield arm's and the melee holds' third-person parts (characterAnimator ShieldArm3p): the match's view installs
// them, and Character Select loads them when its hero holds a melee weapon or wears a shield, so they stay out of the
// menu's first load (docs/LOADING.md, "The budget").

/** The shield held raised in front, third person (the second trigger: shared sim/shieldShape.ts SHIELD_PLACE.raised is its hit shape). */
export const SHIELD_RAISED_3P = { ahead: 0.72, down: 0.12, out: -0.32, turn: -0.05 } as const;

/**
 * Where a melee weapon's grip goes from the right shoulder, in the arm's reaches (ahead, down, out to the right), and
 * the weapon's turn there (rad): `tip` up from level, `inward` across the body, `roll` about its own length.
 */
export interface MeleeGuard {
  ahead: number;
  down: number;
  out: number;
  tip: number;
  inward: number;
  roll?: number;
}

/**
 * A one-handed blade or axe beside a shield, third person (owner's lead, 2026-11-30: not held at face height like an
 * aimed gun): the right hand low at the side and a little forward, the blade tipped up from level and turned a little
 * in across the body.
 */
export const BLADE_GUARD_3P: MeleeGuard = { ahead: 0.42, down: 0.7, out: 0.1, tip: 0.85, inward: 0.25 };
/**
 * A one-handed blade or axe on its own (owner, 2026-11-30, "Melee weapons held like guns"): a ready guard in the right
 * hand, the arm bent at the side, the hand at the waist a little forward, the blade up and angled in across the body
 * (never both hands on it, never pointed along the aim like a pistol).
 */
export const BLADE_READY_3P: MeleeGuard = { ahead: 0.4, down: 0.62, out: 0.12, tip: 1.0, inward: 0.35 };
/**
 * A spear held two-handed and low (owner, 2026-11-30: a spear guard, not shouldered like a rifle): the rear (right) hand
 * by the hip, the shaft forward across the body and a little up, the front (left) hand forward on it (the hold's
 * `support`), the point ahead.
 */
export const SPEAR_GUARD_3P: MeleeGuard = { ahead: 0.3, down: 0.72, out: 0.05, tip: 0.2, inward: 0.32 };
/**
 * A spear beside a shield: in the right hand alone at the side, the shaft standing nearly upright and a little forward,
 * the point above the head and the butt by the shin (owner, 2026-12-04: held level at the hip it read as a huge spear
 * floating across the shield, and seen from the front as a short dark stub in the hand).
 */
export const SPEAR_SHIELD_3P: MeleeGuard = { ahead: 0.24, down: 0.64, out: 0.2, tip: 1.3, inward: 0 };
/**
 * The free left arm beside a one-handed blade with no shield: the hand relaxed by the left thigh, a little forward
 * (from the left shoulder, in the arm's reach: ahead, down, out to the left).
 */
export const FREE_ARM_3P = { ahead: 0.16, down: 0.9, out: 0.14 } as const;

/** The hand's place (world) for `g` from `shoulder`, and the weapon's turn there, about the body's `facing`. */
export function guardPlace(g: MeleeGuard, shoulder: Vector3, facing: Quaternion, reach: number): { hand: Vector3; rot: Quaternion } {
  const ahead = new Vector3(0, 0, 1).applyRotationQuaternion(facing);
  const up = new Vector3(0, 1, 0).applyRotationQuaternion(facing);
  const right = new Vector3(1, 0, 0).applyRotationQuaternion(facing);
  const hand = shoulder.add(ahead.scale(g.ahead * reach)).add(up.scale(-g.down * reach)).add(right.scale(g.out * reach));
  let rot = facing.multiply(Quaternion.RotationAxis(Vector3.Up(), -g.inward)).multiply(Quaternion.RotationAxis(Vector3.Right(), -g.tip));
  if (g.roll) rot = rot.multiply(Quaternion.RotationAxis(Vector3.Forward(), g.roll));
  return { hand, rot };
}

export const SHIELD_ARM_3P: ShieldArm3p = {
  raised(r) {
    const lo = SHIELD_HOLD_3P;
    const hi = SHIELD_RAISED_3P;
    return { ahead: lo.ahead + (hi.ahead - lo.ahead) * r, down: lo.down + (hi.down - lo.down) * r, out: lo.out + (hi.out - lo.out) * r, turn: lo.turn + (hi.turn - lo.turn) * r };
  },
  guard(space, arm, shoulder, grip, facing, scale, ik, kind) {
    // The right arm bent at the side, the weapon held from there. Swings let go of the hold (the ik) and play their clip.
    const reach = armReach(arm.upper, arm.lower, arm.hand, arm.palm);
    const g = kind === 'spear' ? SPEAR_GUARD_3P : kind === 'spearShield' ? SPEAR_SHIELD_3P : kind === 'bladeShield' ? BLADE_GUARD_3P : BLADE_READY_3P;
    const { hand, rot } = guardPlace(g, shoulder, facing, reach);
    if (ik > 0) {
      const ahead = new Vector3(0, 0, 1).applyRotationQuaternion(facing);
      const right = new Vector3(1, 0, 0).applyRotationQuaternion(facing);
      const pole = shoulder.add(right.scale(0.35 * scale)).add(new Vector3(0, -0.45 * scale, 0)).add(ahead.scale(-0.25 * scale));
      solveArm(space, arm, palmOnGrip(arm, hand, scale), pole, ik);
    }
    return { rot, pos: hand.subtract(new Vector3(grip[0], grip[1], grip[2]).scale(scale).applyRotationQuaternion(rot)) };
  },
  rest(space: SkeletonSpace, arm: Arm, shoulder, facing, scale, ik) {
    // The free left hand down by the thigh, the elbow a little bent and back.
    if (ik <= 0) return;
    const reach = armReach(arm.upper, arm.lower, arm.hand, arm.palm);
    const ahead = new Vector3(0, 0, 1).applyRotationQuaternion(facing);
    const right = new Vector3(1, 0, 0).applyRotationQuaternion(facing);
    const f = FREE_ARM_3P;
    const hand = shoulder.add(ahead.scale(f.ahead * reach)).add(new Vector3(0, -f.down * reach, 0)).add(right.scale(-f.out * reach));
    const pole = shoulder.add(right.scale(-0.2 * scale)).add(new Vector3(0, -0.3 * scale, 0)).add(ahead.scale(-0.4 * scale));
    solveArm(space, arm, hand, pole, ik);
  },
};
