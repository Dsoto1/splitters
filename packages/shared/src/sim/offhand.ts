import type { WeaponDefinition } from './weapons.ts';

/**
 * The shield arm (docs/ARSENAL.md, "The shield arm"; owner, 2026-11-29): a shield (`offhand`) is worn on the left arm,
 * out to the side. In hand by itself, the right hand is free; with a one-handed blade in hand (`withShield`: the
 * Gladius, the Spear …), a shield you carry is on the left arm at the same time and guards as if it were in hand.
 */

/**
 * How a shield on the left arm is turned in first person (rad, worked out as a right-hand item under the view's
 * mirror: client game/shieldView.ts shieldPlace). The shield models face +z as built (content/guns.json `forward`:
 * their boss and face bulge that way, as third person draws them), so no half turn: the face goes to the front and the
 * inside and grip come toward you (owner, 2026-12-04: it read backwards; the half turn of 2026-12-02 put the face toward
 * the eye). Then 0.45 rad about its upright, so its inner rim is edge-on toward the middle of the view and a strip of
 * its inside shows at the edge, tipped back a little and rolled outward.
 */
export const SHIELD_FACE_YAW = 0;
export const SHIELD_ARM_TURN = { yaw: SHIELD_FACE_YAW - 0.45, pitch: -0.08, roll: 0.12 } as const;

/** The shield on the left arm while `current` is in hand, of the weapons `carried` (in their order), or null. */
export function offhandShield(current: WeaponDefinition | undefined, carried: Iterable<WeaponDefinition>): WeaponDefinition | null {
  if (!current) return null;
  if (current.offhand) return current;
  if (!current.withShield) return null;
  for (const d of carried) if (d.offhand && d.guard) return d;
  return null;
}

/** A shield worn beside a blade (not the weapon in hand): the snapshot's `oh`, drawn on the left arm. */
export function sideShield(current: WeaponDefinition | undefined, carried: Iterable<WeaponDefinition>): WeaponDefinition | null {
  const s = offhandShield(current, carried);
  return s && s !== current ? s : null;
}

/** What guards a hit from in front: the weapon in hand's own `guard`, else the shield on the left arm's. */
export function shieldGuard(current: WeaponDefinition | undefined, carried: Iterable<WeaponDefinition>): WeaponDefinition['guard'] {
  return current?.guard ?? offhandShield(current, carried)?.guard;
}

/**
 * Raising the shield (docs/GUNPLAY_SPEC.md, "Shields that block"): the second trigger, held, with a shield in hand by
 * itself or beside a one-handed blade that has no second trigger of its own (the Spear keeps its throw). Raised, it
 * covers the middle of the body and the head; you run at this share of your speed and can't sprint. You can still swing.
 */
export const SHIELD_RAISE_MOVE = 0.8;

/** The shield the second trigger raises while `current` is in hand (sim/offhand.ts offhandShield), or null. */
export function raisableShield(current: WeaponDefinition | undefined, carried: Iterable<WeaponDefinition>): WeaponDefinition | null {
  if (!current || (current.withShield && current.alt)) return null;
  return offhandShield(current, carried);
}
