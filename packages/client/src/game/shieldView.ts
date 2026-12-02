import { SHIELD_ARM_TURN, SHIELD_FACE_YAW } from '@tiletrigger/shared';
import { PAIR_AWAY_DROP } from './pairView.ts';

// The first-person shield's place, raise and bash: only a match draws them, so they stay out of the menu's first load
// (docs/LOADING.md, "The budget": pairView.ts is on the menu's path through the character animator).

/**
 * The shield arm (docs/ARSENAL.md, "The shield arm"): where a shield worn on the left arm sits, worked out as a
 * right-hand item under the mirror (x out to the side): at the shield's `viewOffset`, its face to the front as a held
 * shield's is, its inner rim edge-on toward the middle of the view (SHIELD_ARM_TURN), the middle clear; `up` (0..1)
 * brings it from below. `raise` (0..1: the second trigger, docs/GUNPLAY_SPEC.md "Shields that block") brings it up and
 * across in front, square to the front (SHIELD_RAISED_VIEW); `bash` (shieldBash) drives it out and in toward the middle.
 */
export function shieldPlace(offset: readonly [number, number, number], up: number, raise = 0, bash: ShieldBash = NO_BASH): { x: number; y: number; z: number; yaw: number; pitch: number; roll: number } {
  const r = raise;
  const v = SHIELD_RAISED_VIEW;
  const x = offset[0] + (v.offset[0] - offset[0]) * r - bash.across;
  const y = offset[1] + (v.offset[1] - offset[1]) * r - (1 - up) * PAIR_AWAY_DROP;
  const z = offset[2] + (v.offset[2] - offset[2]) * r + bash.out;
  const yaw = SHIELD_ARM_TURN.yaw + (v.yaw - SHIELD_ARM_TURN.yaw) * r;
  const pitch = SHIELD_ARM_TURN.pitch + (v.pitch - SHIELD_ARM_TURN.pitch) * r;
  const roll = SHIELD_ARM_TURN.roll + (v.roll - SHIELD_ARM_TURN.roll) * r;
  // The bash squares the face to the front (SHIELD_FACE_YAW); coming up from below, the top tipped back toward you.
  return { x, y, z, yaw: SHIELD_FACE_YAW + (yaw - SHIELD_FACE_YAW) * (1 - bash.face), pitch: pitch * (1 - bash.face) - (1 - up) * 0.5, roll: roll * (1 - bash.face) };
}

/** The shield raised in front, first person (as a right-hand item under the mirror): low across the middle, square on. */
export const SHIELD_RAISED_VIEW = { offset: [0.2, -0.34, 0.6] as const, yaw: SHIELD_FACE_YAW, pitch: 0.05, roll: 0 };

/** A shield bash's motion at a moment of it: out along the view (m), in toward the middle (m), squared to the front (0..1). */
export interface ShieldBash {
  out: number;
  across: number;
  face: number;
}
const NO_BASH: ShieldBash = { out: 0, across: 0, face: 0 };
/** How long a shield bash's motion takes in first person (s): a short wind back, the drive out, the hold and the return. */
export const SHIELD_BASH_SECONDS = 0.5;

/**
 * A shield bash (the shield in hand's melee: owner's lead 2026-11-30, it barely moved): `t` 0..1 through
 * SHIELD_BASH_SECONDS. Pulled back a little (to 0.12), driven out 0.36 m and 0.14 m in toward the middle, squared to the
 * front (to 0.32, when the blow lands), held a moment, then back by the end. Zero outside 0..1.
 */
export function shieldBash(t: number): ShieldBash {
  if (!(t > 0 && t < 1)) return NO_BASH;
  const smooth = (k: number) => k * k * (3 - 2 * k);
  if (t < 0.12) return { out: -0.05 * smooth(t / 0.12), across: 0, face: 0 };
  if (t < 0.32) {
    const k = smooth((t - 0.12) / 0.2);
    return { out: -0.05 + 0.41 * k, across: 0.14 * k, face: k };
  }
  if (t < 0.45) return { out: 0.36, across: 0.14, face: 1 };
  const k = smooth((t - 0.45) / 0.55);
  return { out: 0.36 * (1 - k), across: 0.14 * (1 - k), face: 1 - k };
}
