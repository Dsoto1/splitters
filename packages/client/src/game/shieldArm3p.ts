import { Quaternion, Vector3 } from '@babylonjs/core/Maths/math.vector';
import { SHIELD_HOLD_3P, palmOnGrip, solveArm, type ShieldArm3p } from './characterAnimator.ts';
import { armReach } from './torsoSurface.ts';

// The shield arm's third-person parts only a match draws (characterAnimator ShieldArm3p; the match's view installs
// them), kept out of the menu's first load (docs/LOADING.md, "The budget").

/** The shield held raised in front, third person (the second trigger: shared sim/shieldShape.ts SHIELD_PLACE.raised is its hit shape). */
export const SHIELD_RAISED_3P = { ahead: 0.72, down: 0.12, out: -0.32, turn: -0.05 } as const;
/**
 * A one-handed blade beside a shield, third person (owner's lead, 2026-11-30: not held at face height like an aimed
 * gun): the right hand low at the side and a little forward (from the right shoulder, in the arm's reaches: ahead,
 * down, out to the right), the blade tipped up from level (rad) and turned a little in across the body (rad).
 */
export const BLADE_GUARD_3P = { ahead: 0.42, down: 0.7, out: 0.1, tip: 0.85, inward: 0.25 } as const;

export const SHIELD_ARM_3P: ShieldArm3p = {
  raised(r) {
    const lo = SHIELD_HOLD_3P;
    const hi = SHIELD_RAISED_3P;
    return { ahead: lo.ahead + (hi.ahead - lo.ahead) * r, down: lo.down + (hi.down - lo.down) * r, out: lo.out + (hi.out - lo.out) * r, turn: lo.turn + (hi.turn - lo.turn) * r };
  },
  guard(space, arm, shoulder, grip, facing, scale, ik) {
    // Low at the side, the blade up and a little across, the right arm bent. Swings let go of the hold (the ik) and
    // play their clip.
    const reach = armReach(arm.upper, arm.lower, arm.hand, arm.palm);
    const ahead = new Vector3(0, 0, 1).applyRotationQuaternion(facing);
    const up = new Vector3(0, 1, 0).applyRotationQuaternion(facing);
    const right = new Vector3(1, 0, 0).applyRotationQuaternion(facing);
    const g = BLADE_GUARD_3P;
    const hand = shoulder.add(ahead.scale(g.ahead * reach)).add(up.scale(-g.down * reach)).add(right.scale(g.out * reach));
    const rot = facing.multiply(Quaternion.RotationAxis(Vector3.Up(), -g.inward)).multiply(Quaternion.RotationAxis(Vector3.Right(), -g.tip));
    if (ik > 0) {
      const pole = shoulder.add(right.scale(0.35 * scale)).add(new Vector3(0, -0.45 * scale, 0)).add(ahead.scale(-0.25 * scale));
      solveArm(space, arm, palmOnGrip(arm, hand, scale), pole, ik);
    }
    return { rot, pos: hand.subtract(new Vector3(grip[0], grip[1], grip[2]).scale(scale).applyRotationQuaternion(rot)) };
  },
};
