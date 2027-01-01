/**
 * Maps whose place another of ours took (owner, 2027-01-01: one entry in the map picker, not two), old id to new: one
 * line each. The old map leaves every list as a retired one does (RETIRED_MAPS has it from here), and what names it
 * plays the new one: a browser's favourites, recent maps, setups and Play again (client frontend/keptMaps.ts), a
 * rotation, a playlist, a Host Service's settings. Its file and picture stay: older hosts and running matches still
 * play it, `?offline=` opens it, and taking its line out brings it back. The new map is a listed one and plays every
 * mode the old one did, for as many players (movedMaps.test.ts).
 */
export const MOVED_MAPS: Readonly<Record<string, string>> = {
  // Both homages to one place, built anew as one map: The Annex.
  concrete_annex: 'pump_tower',
  // Two small streets of homes round a parked truck: The Cul-de-sac (Maple Court before).
  atomic_court: 'maple_court',
};

/** The map that plays where `id` is named: the one that took its place, else itself. */
export const mapNow = (id: string): string => (Object.hasOwn(MOVED_MAPS, id) ? MOVED_MAPS[id]! : id);

/**
 * A list (a rotation, a playlist) without what a moved map doubles: of two entries written under different names that
 * are the same now (`key`: map and mode), the one under the map's own name stays, else the first. Two written under one
 * name (`asked`) are the host's own choice, and stay.
 */
export function withoutDoubles<T>(items: readonly T[], key: (x: T) => string, asked: (x: T) => string): { kept: T[]; doubled: T[] } {
  const isNow = (x: T) => mapNow(asked(x)) === asked(x);
  const stays = new Map<string, string>();
  for (const x of [...items.filter(isNow), ...items]) if (!stays.has(key(x))) stays.set(key(x), asked(x));
  const kept: T[] = [];
  const doubled: T[] = [];
  for (const x of items) (stays.get(key(x)) === asked(x) ? kept : doubled).push(x);
  return { kept, doubled };
}

/**
 * Maps taken out of the game after the owner's map review. Their files stay
 * because tests, demos and e2e flows use them, but no menu, playlist, host
 * map picker, MapMaker template list or online listing offers them.
 */
export const RETIRED_MAPS: ReadonlySet<string> = new Set([
  'phase0_arena',
  'm3_vault',
  'm4_outpost',
  'sky_islands',
  'creature_lab',
  'dead_reel',
  'pharaohs_reach',
  'skyward',
  'sandsweep',
  'blackout',
  'cedar_lane',
  'glacier_line',
  // The procedural environment's Phase 1 showcase (docs/PROCEDURAL_ENVIRONMENT_AUDIT.md §10): play tests and perf runs only.
  'env_showcase',
  // Owner, 2026-11-06 (after Bot AI Phase A's navigation audit): out of the game.
  'obsidian_orb',
  'reactor',
  'serpent_gorge',
  'iron_compound',
  // Owner, 2026-11-24: "i think we can retire citadel". `?offline=citadel` and its e2e flow still play it.
  'citadel',
  // Owner, 2026-11-24: too close to Vinefall Sanctum.
  'verdant_ziggurat',
  ...Object.keys(MOVED_MAPS),
]);

export const isRetiredMap = (id: string): boolean => RETIRED_MAPS.has(id);

/**
 * Training maps (owner, 2026-11-24: "its just training and testing"): ours and kept up to date, but never offered as
 * a place to play a mode. No map list, category, featured list, vote, rotation, playlist, host map picker or online
 * listing offers them; Profile → Favourite loadout → Test weapons opens one alone, offline (main.ts `playRange`),
 * and the tutorial plays on it; Quick Play → Practice range opens the Practice range the same way. MapMaker still opens and remixes them.
 */
export const TRAINING_MAPS: ReadonlySet<string> = new Set([
  'training_range',
  // The Practice range (owner, 2026-11-19: "a quiet map to try every weapon"): Quick Play → Practice range opens it.
  'practice_range',
]);

export const isTrainingMap = (id: string): boolean => TRAINING_MAPS.has(id);

/** Not offered anywhere a player picks or is sent to a map: retired, or a training map. */
export const isUnlistedMap = (id: string): boolean => isRetiredMap(id) || isTrainingMap(id);
