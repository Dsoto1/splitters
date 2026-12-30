import type { Vector3 } from '@babylonjs/core/Maths/math.vector';
import type { WeaponHold } from '@tiletrigger/shared';

// The first-person fist on a one-handed melee handle (characterAnimator's gripPlaced turns the hand to it, handProbe's
// gripReport checks the drawn hand against it).

/**
 * A fist round a one-handed melee handle, first person (owner, 2026-12-04: the right hand on the sword showed its
 * fingers straight along the handle, mangled; his reference, a hand drawn as a box with the four fingers stacked round
 * the handle and the thumb closed over them): the hand beside the handle with its palm toward it, the fingers set off
 * across it (a little up it: MELEE_DIAGONAL) so closeHand folds them round it, the knuckles running down it, the wrist
 * in line with the forearm, the thumb laid across the front over the first two fingers. A blade's handle runs along the model's length
 * (z): the hand on its +y side (outward as meleeView turns a blade), the fingers toward its edge (+x), so from behind
 * you see the back of the hand and the knuckles round the handle, the blade rising from the top of the fist. A
 * shield's grip bar (`handle: 'y'`) stands upright behind the face: the palm toward the middle (-x as a right-hand
 * item), the fingers toward the face (+z). Directions in the world, from the weapon's axes (gunAxes).
 */
export function meleeFist(gun: { up: Vector3; ahead: Vector3; right: Vector3 }, grip: Pick<WeaponHold, 'handle' | 'edge'>): { fingers: Vector3; palm: Vector3; thumb: Vector3 } {
  const upright = grip.handle === 'y';
  const along = upright ? gun.up : gun.ahead;
  // (Across the handle and a little up it, MELEE_DIAGONAL: the handle lies across the palm from the index's root to the
  // heel of the hand, so the forearm comes up from below instead of straight back at the eye.)
  // (A blade whose edge runs along its y is turned a quarter about its length, meleeView's edgeOnY: its y stands where
  // another blade's x does, its x where the other's -y does, so the fist is the same in the view.)
  const edgeY = !upright && grip.edge === 'y';
  const across = upright ? gun.ahead : edgeY ? gun.up : gun.right;
  const fingers = across.scale(Math.cos(MELEE_DIAGONAL)).add(along.scale(Math.sin(MELEE_DIAGONAL))).normalize();
  const palm = upright ? gun.right.scale(-1) : edgeY ? gun.right : gun.up.scale(-1);
  // The thumb over the front of the fingers: on round past the handle from the palm, toward the fingertips' side, a
  // little down the handle (over the index and middle fingers).
  const thumb = across.scale(MELEE_THUMB[0]).add(palm.scale(MELEE_THUMB[1])).add(along.scale(MELEE_THUMB[2])).normalize();
  return { fingers, palm, thumb };
}

/** How far (rad) each fist is turned round an axe's haft from pointing the blade's way, toward pointing across to the other side. */
const HAFT_ROLL = { r: 0.4, l: 1.1 };

/**
 * A fist round a two-handed haft (WeaponHold.haft: the Battle Axe), first and third person: the right hand on the haft's
 * right, the left on its left, both palms in, the fingers round its front, the way its blade hangs (-y), the thumb over
 * them. (Held as a gun until 2026-12-30: the hands lay along the haft, open.)
 */
export function haftFist(gun: { up: Vector3; ahead: Vector3; right: Vector3 }, side: 'l' | 'r'): { fingers: Vector3; palm: Vector3; thumb: Vector3 } {
  // Turned round the haft toward its own elbow: straight across the blade's way both wrists stood behind the haft, the
  // left one bent back at a right angle and its elbow at the chin in the chop.
  const [c, d] = [Math.cos(HAFT_ROLL[side]), Math.sin(HAFT_ROLL[side])];
  const inward = side === 'r' ? gun.right.scale(-1) : gun.right;
  // (meleeFist's, `up` toward the fingers and `right` the way the palm faces.)
  return meleeFist({ up: gun.up.scale(-c).add(inward.scale(d)), ahead: gun.ahead, right: inward.scale(c).add(gun.up.scale(d)) }, { edge: 'y' });
}

/** How far (rad) a fist's fingers point up the handle from square across it (a sword's diagonal grip). */
export const MELEE_DIAGONAL = 0.6;
/** meleeFist's thumb: how much toward the fingertips' side, how far on past the handle from the palm, how far along the handle. */
export const MELEE_THUMB = [0.8, 0.45, -0.25] as const;

