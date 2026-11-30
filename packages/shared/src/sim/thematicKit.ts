// A spawn kit with a character's thematic loadout in it (characterLoadouts.ts re-exports it). Apart from
// characterLoadouts.ts because it reads the weapon table, which the menu doesn't load (docs/LOADING.md, "The weapon table").
import { thematicLoadout } from './characterLoadouts.ts';
import { getWeapon } from './weaponTable.ts';

/**
 * A spawn kit with a thematic loadout in it: the kit's weapons in slots the loadout doesn't use, then the loadout's
 * (the last of them held: the list's end). The kit as it was when there is none.
 */
export function withThematic(kit: readonly string[], look: string | null | undefined): readonly string[] {
  const own = thematicLoadout(look);
  if (!own) return kit;
  const slots = new Set(own.map((id) => getWeapon(id).slot));
  return [...kit.filter((id) => !slots.has(getWeapon(id).slot) && !own.includes(id)), ...own];
}
