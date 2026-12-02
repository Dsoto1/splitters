import type { WeaponDefinition } from '@tiletrigger/shared';
import { HIP_FOV } from './optics.ts';

/**
 * The first-person gun's own lens (docs/GUNPLAY_SPEC.md, "The gun in your hands: its own lens"; owner, 2026-11-29:
 * the Blast Rockets "small and short in the hands", the Gilded Pistol "tiny between two huge gloved hands").
 *
 * Every gun model is its real length (content/guns.json `length`) and held at a real arm's length (`view.viewOffset`),
 * but it was drawn through the world's lens: 77° up and down, about 107° across a 16:9 screen, the wide view a fast
 * shooter needs. A wide lens draws what is near the eye small, so every gun read shrunken in your hands, and your
 * hands, close to the eye, large against it. Shooters draw the gun in your hands through a narrower lens of its own;
 * here the gun is drawn larger about the view axis (the node it hangs under is scaled across the axis, as a sight's
 * picture already is), which is the same picture a narrower lens gives: the same shape, `GUN_LENS` times the size.
 * The hands keep their own size and hold the gun where it is drawn (CharacterAnimator.gripExternal), so the gun
 * grows against them. Aiming down the sights it eases back to the world's lens, so every sight and optic lines up
 * as it was built; third person and everyone else's guns are untouched.
 */

/** The first-person gun's field of view at the hip (vertical, radians): about 61°, against the world's 77°. */
export const GUN_FOV = 1.07;

/** How much larger the gun is drawn at the hip than through the world's lens: tan of the half angles, about 1.35. */
export const GUN_LENS = Math.tan(HIP_FOV / 2) / Math.tan(GUN_FOV / 2);

/**
 * Whether a weapon is drawn through the gun's lens: the guns (a hitscan or projectile weapon held in the hands). A
 * melee weapon (blades, the Medkit, the Builder, the Grapple Hook), a shield and a mounted or vehicle gun (centred
 * under the view, `viewOffset` x 0) keep the world's lens: their placements are made for it (meleeView.ts).
 */
export function hasGunLens(def: WeaponDefinition): boolean {
  return def.kind !== 'melee' && !def.offhand && def.view.viewOffset[0] !== 0;
}

/**
 * How much larger `def` is drawn about the view axis, `ads` (0..1) of the way to the sights: GUN_LENS at the hip,
 * easing to 1 at full aim (at 0.9, where an optic's eyepiece starts to take the eye, under 1 % is left).
 */
export function gunLens(def: WeaponDefinition, ads: number): number {
  if (!hasGunLens(def)) return 1;
  const a = Math.max(0, Math.min(1, ads));
  return 1 + (GUN_LENS - 1) * (1 - a) * (1 - a);
}
