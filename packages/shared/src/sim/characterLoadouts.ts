import { CHARACTER_LOADOUTS } from '../content/characterLoadouts.generated.ts';
import { getWeapon } from './weapons.ts';

/**
 * Thematic default loadouts (owner, 2026-11-28; docs/CHARACTERS.md, "Thematic loadouts"): a character may name the
 * weapons that suit it (`loadout` in its manifest, content/characters/*.json): a gladiator's gladius and shield, a
 * cowboy's revolver and lever-action. At each spawn they take the place of the spawn kit's weapons in the same slots
 * (the rest of the kit stays), the last one in hand. A player's own choice always wins: a class's loadout, the
 * Armory's Try it, a Roulette signature are all given after (Match.respawn). Bots use their character's too. Matches
 * with fixed weapons (Disc Arena, spears or discs only) keep theirs.
 */

/** The character `look`'s thematic loadout (weapon ids, the last held), or null: it has none. */
export function thematicLoadout(look: string | null | undefined): readonly string[] | null {
  return (look && Object.prototype.hasOwnProperty.call(CHARACTER_LOADOUTS, look) && CHARACTER_LOADOUTS[look]) || null;
}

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

export { CHARACTER_LOADOUTS };
