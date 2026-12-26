import type { WeaponDefinition } from '@tiletrigger/shared';
import { SHIPPED_WEAPON_ICONS } from './weaponIconIndex.ts';
import { weaponPicture } from './weaponIcons.ts';
import { WEAPON_PICTURES } from './weaponPictureIndex.ts';

/**
 * The Armory's own pictures of its weapons (public/weapon-pictures/, tools/content/capture-weapon-icons.mjs): side on as the kill feed's small ones are, but
 * three times as large, fitted to the weapon's outline and lit from the camera's side. Their list comes with the Armory, never with the menu's first download.
 */
/** Whether a weapon's picture ships. One that doesn't is drawn from its model here, which takes a while. */
export const hasPicture = (d: WeaponDefinition): boolean => d.view.model in WEAPON_PICTURES || d.view.model in SHIPPED_WEAPON_ICONS;

/**
 * Puts a weapon's picture into `img`; done once it can be drawn, with how much of the picture's width the weapon's longest side and its height take. Where the
 * large one doesn't come, the small one (null: nobody measured those).
 */
export async function showPicture(d: WeaponDefinition, img: HTMLImageElement): Promise<{ long: number; tall: number } | null> {
  const large = WEAPON_PICTURES[d.view.model];
  if (large) {
    const [file, long, tall] = large;
    img.src = `${import.meta.env.BASE_URL}weapon-pictures/${file}`;
    try {
      await img.decode();
      return { long, tall };
    } catch {
      // It did not come.
    }
  }
  img.src = await weaponPicture(d.id);
  await img.decode();
  return null;
}
