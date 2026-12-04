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
 * the eye). At rest its face points forward and a little out from the body (0.1 rad about its upright), as a forearm
 * through its straps holds it, tipped back a little and rolled outward; the middle of the view is kept clear by where
 * it sits (each shield's `viewOffset`: further out to the left and lower), not by turning it in. (Owner, 2026-12-04:
 * the Roman shield read as turned in; from 2026-11-29 it was turned 0.45 rad the other way, its face toward the middle,
 * its inner rim edge-on.)
 */
export const SHIELD_FACE_YAW = 0;
export const SHIELD_ARM_TURN = { yaw: SHIELD_FACE_YAW + 0.1, pitch: -0.08, roll: 0.12 } as const;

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

/**
 * Shields wear down and break (docs/GUNPLAY_SPEC.md, "Shields wear down and break"; owner, 2026-12-04): what a shield
 * stops comes off its `guard.health`; a blast's share counts this many times over unless the shield sets its own
 * `guard.blast` (explosives hit a shield hardest).
 */
export const SHIELD_BLAST_WEAR = 2;
/** Under this share of its health a shield is dented and cracked (a crack sounds as it passes). */
export const SHIELD_CRACKED = 0.5;
/** Under this share it is splintered, near the end. */
export const SHIELD_SPLINTERED = 0.2;
/** What comes up when a broken shield was all someone had. */
export const SHIELD_FALLBACK = 'core.knife';

/** How worn a shield looks at a share of its health left (1 whole): 0 whole, 1 dented and cracked, 2 splintered. */
export function shieldWearStage(left: number): 0 | 1 | 2 {
  return left < SHIELD_SPLINTERED ? 2 : left < SHIELD_CRACKED ? 1 : 0;
}
