import { CHARACTER_LOADOUTS } from '../content/characterLoadouts.generated.ts';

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

// withThematic reads the weapon table (slots), which the menu doesn't load: it lives in thematicKit.ts
// (docs/LOADING.md, "The weapon table").
export { withThematic } from './thematicKit.ts';

export { CHARACTER_LOADOUTS };
