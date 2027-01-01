import type { MapDocument } from '../map/schema.ts';
import type { HostRulesPatch } from '../protocol.ts';
import { MAX_PLAYER_SLOTS } from './constants.ts';
import { limitsScale, mapPlayerCaps, suggestedLimits } from './matchSetup.ts';
import { fireteamMode } from './fireteams.ts';
import { offersEnemies } from './holdout.ts';
import { MODE_LABELS, isTeamMode, isTwoTeamMode, mapCanRun, rulesForMap, rulesForMode, type GameMode, type MatchRules } from './rules.ts';

/**
 * Rules that aren't about the map or the mode: they stay as the host set them when the map changes. The teams' names,
 * colours and emblems are the host's for the match (absent: the map's own), so they stay too, through a free-for-all as well.
 */
const KEPT = ['teamAssign', 'hostTeam', 'bodySizes', 'characterStats', 'randomCharacters', 'emotes', 'aimAssist', 'botStyle', 'botCast', 'themedNames', 'killstreaks', 'powerupsOff', 'mixPickups', 'dropWeapons', 'akimbo', 'weaponSet', 'weather', 'dayCycle', 'squadSpawn', 'friendlyFire', 'weapons', 'classes', 'classLimit', 'vehicleDamage', 'gravity', 'fallDamage', 'lunar', 'headshots', 'ammo', 'reloads', 'wallPenetration', 'damageScale', 'healthScale', 'lethality', 'ballistics', 'teamNames', 'teamColors', 'teamEmblems'] as const;
/** Kept too when the mode stays the same (they mean different things in different modes). */
const SAME_MODE = ['scoreLimit', 'timeLimitSeconds', 'respawnDelayTicks', 'flagReturnSeconds', 'hillSeconds', 'fortBuildSeconds', 'fortCombatSeconds', 'fortCycles', 'fortBudget', 'breakthroughPool', 'breakthroughSectorSeconds', 'breakthroughSwap', 'enemies', 'fall', 'roulette', 'rouletteSignature', 'rouletteJackpots', 'rouletteStreakPick', 'rouletteRerolls', 'rouletteSwapOnKill', 'rouletteVariety', 'teamOutlines'] as const;
/**
 * Not simply carried over: the mode and the teams' sizes are worked out for the new map, leaders and fireteams stay where
 * the mode has them, a wave choice is held while the map doesn't offer it (holdWaves), and what everyone spawns with, the pause between matches and the spawn protection are the mode's (no
 * host sets them). A Story mission's own ending stays with its map.
 */
const OWN = ['mode', 'teamSizes', 'leaders', 'fireteams', 'startingWeapons', 'startingGrenades', 'intermissionTicks', 'spawnProtection', 'missionEnds', 'enemiesHeld'] as const;
/** Every rule is in one of the three lists: a new one in none of them doesn't compile here (test/travelRules.test.ts says so too). */
type AllSorted<Missing extends never> = Missing;
export type UnsortedRules = AllSorted<Exclude<keyof MatchRules, (typeof KEPT)[number] | (typeof SAME_MODE)[number] | (typeof OWN)[number]>>;
export const TRAVEL_RULES = { kept: KEPT, sameMode: SAME_MODE, own: OWN } as const;

/** Teams in a mode's rules: two-team modes always two; others the sizes listed (two when none are). */
export const teamCount = (rules: MatchRules): number => (!isTeamMode(rules.mode) ? 0 : isTwoTeamMode(rules.mode) ? 2 : Math.max(2, rules.teamSizes?.length ?? 2));

/** "8v8", "4v4v4": teams of one size. */
export const teamsLabel = (teams: number, size: number): string => Array.from({ length: teams }, () => size).join('v');

/**
 * The host changes map mid-match: the rules for `map` in `mode` (else the
 * current mode where the map runs it, else the map's own), keeping the host's
 * own settings, and the players to fill (team modes: every team at
 * `teamSize`; otherwise the same count as now), at most the map's most for the mode (mapPlayerCaps). A new mode's score limit and
 * time are the ones suggested for the players (suggestedLimits), not its
 * standard ones; the same mode keeps the host's.
 *
 * `teamSize` counts while the match is filled to its teams' sizes, as a page's always is. A dedicated server may be asked
 * for more players than its map's teams hold, or for fewer (BOT_FILL): then that number goes on. None (0: people only)
 * stays none, on the map's own teams and limits.
 */
export function rulesForTravel(prev: MatchRules, map: MapDocument, fill: number, mode?: GameMode, teamSize?: number | null): { rules: MatchRules; fill: number } {
  const want = mode && mapCanRun(map, mode) ? mode : mapCanRun(map, prev.mode) ? prev.mode : null;
  const base = want ? rulesForMode(map, want) : rulesForMap(map);
  const out: MatchRules = { ...base };
  const put = <K extends keyof MatchRules>(k: K) => {
    if (prev[k] !== undefined) out[k] = prev[k];
  };
  for (const k of KEPT) put(k);
  const sameMode = base.mode === prev.mode;
  if (sameMode) for (const k of SAME_MODE) put(k);
  if (sameMode) holdWaves(out, prev, map, base);
  if (prev.leaders && isTeamMode(base.mode)) out.leaders = prev.leaders;
  if (prev.fireteams && fireteamMode(base.mode)) out.fireteams = prev.fireteams;
  if (classesClash(out)) delete out.classes;
  const teams = teamCount(out);
  if (fill <= 0) return { rules: out, fill: 0 };
  // The map's most for the mode (MapMaker's player caps, else the automatic ones): a smaller map in the rotation
  // plays fewer; the next bigger one fills up again from what the host asked for (`fill`).
  const most = mapPlayerCaps(map, out.mode).max;
  let players = Math.max(1, Math.min(MAX_PLAYER_SLOTS, fill, most));
  if (teams) {
    const before = prev.teamSizes?.slice(0, teamCount(prev)) ?? [];
    const toSize = !before.length || before.reduce((a, b) => a + b, 0) === fill;
    const size = Math.max(1, Math.min(Math.floor(MAX_PLAYER_SLOTS / teams), Math.floor(most / teams) || 1, (toSize ? teamSize : null) ?? Math.max(1, Math.round(fill / teams))));
    out.teamSizes = Array.from({ length: teams }, () => size);
    players = toSize ? size * teams : Math.min(fill, size * teams);
  }
  if (!sameMode && limitsScale(base.mode)) {
    const s = suggestedLimits(base.mode, players, out.teamSizes);
    out.scoreLimit = s.scoreLimit;
    out.timeLimitSeconds = s.minutes * 60;
  }
  return { rules: out, fill: players };
}

/**
 * Soldiers, Mixed and Turned (MatchRules.enemies, .fall) on to a map with enemies of its own, which offers none of them:
 * plain Zombies there, on that mode's own clock, and the choice waits in `enemiesHeld` for the next map that offers it.
 */
function holdWaves(out: MatchRules, prev: MatchRules, map: MapDocument, base: MatchRules): void {
  const held = prev.enemiesHeld;
  if (offersEnemies(map)) {
    if (held) Object.assign(out, held);
    return;
  }
  if (held) out.enemiesHeld = held;
  else if (out.enemies || out.fall)
    out.enemiesHeld = { ...(out.enemies ? { enemies: out.enemies } : {}), ...(out.fall ? { fall: out.fall, timeLimitSeconds: out.timeLimitSeconds } : {}) };
  if (out.fall) out.timeLimitSeconds = base.timeLimitSeconds;
  delete out.enemies;
  delete out.fall;
}

/**
 * The rules the next match plays: `rules` with the host's changes saved for it (HostControl's pending ones: Save
 * for next match), as a map change or the rotation's next map takes them on.
 */
export function withPending(rules: MatchRules, pending: HostRulesPatch | null | undefined): MatchRules {
  if (!pending || !Object.keys(pending).length) return rules;
  const { weaponSet, weather, dayCycle, ...rest } = pending;
  const out: MatchRules = { ...rules, ...rest };
  // The weather saved for the next match (null: the map's own).
  if (weather) out.weather = weather;
  else if (weather === null) delete out.weather;
  // The day cycle saved for the next match (null: the map's own; 0 off).
  if (typeof dayCycle === 'number') out.dayCycle = dayCycle;
  else if (dayCycle === null) delete out.dayCycle;
  if (pending.friendlyFire === 'off') delete out.friendlyFire;
  // (A weapon set plays at once, so it never waits; null is the map's default.)
  if (weaponSet) out.weaponSet = weaponSet;
  else if (weaponSet === null) delete out.weaponSet;
  return out;
}

/**
 * Play again: the same match once more, on the same map in the same mode: `live`, the rules it plays by, with the host's
 * changes saved for the next match (`pending`), and `fill`, its number of players. Never through rulesForTravel, which
 * takes the map's own for all it doesn't carry over: a Story mission of 10 against 12 came back as 12 against 12, one of
 * 14 against 14 as 6 against 6 (the map's usual most), a match you set up without its team names, colours or lethality.
 */
export function rulesForAgain(live: MatchRules, pending: HostRulesPatch | null | undefined, fill: number): { rules: MatchRules; fill: number } {
  return { rules: { ...withPending(live, pending) }, fill: Math.max(0, fill) };
}

/** Classes don't mix with spears or discs only. */
const classesClash = (r: MatchRules): boolean => !!r.classes && !!r.weapons && r.weapons !== 'normal';

/** "Changing map to Diamond Park (Team Deathmatch)…" */
export const travelNotice = (name: string, mode: GameMode): string => `Changing map to ${name} (${MODE_LABELS[mode]})…`;
