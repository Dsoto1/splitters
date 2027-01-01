import type { MapDocument, NpcRole } from '../map/schema.ts';
import { HORDE_TUNING, hordeRole, hordeToughness } from './horde.ts';
import { turnedOn, type MatchRules } from './rules.ts';
import { ZOMBIE_TUNING, zombieToughness, type WaveTuning } from './zombies.ts';

/**
 * Holdout: one wave mode in place of Zombies and Horde (owner, 2026-11-30; docs/design/2026-12-31-holdout.md). Its id is
 * `core.zombies`, on the wire and in careers; who comes in the waves is a rule beside it (MatchRules.enemies). The waves
 * are run by the one director (sim/zombies.ts ZombieSurvival) from the kind's numbers here.
 */

/** Who comes in the waves. */
export type WaveEnemies = 'zombies' | 'soldiers' | 'mixed';

export interface WaveKind {
  readonly tuning: WaveTuning;
  /** The soldiers who may come (their bodies and guns load with the match). */
  readonly soldiers: readonly NpcRole[];
  /** Who rises next in wave `n` against a headcount, `soldiers` of them up now; `random` (0..1) is only asked where there is a choice. */
  role(n: number, players: number, soldiers: number, random: () => number): NpcRole;
  /** The line at the end counts the side's kills too. */
  readonly tellKills: boolean;
}

/** Mixed: the most soldiers up at once. */
export const MIXED_SOLDIERS_MAX = 12;
/** Mixed: one in ten is a soldier, from wave 2 on. */
export const MIXED_SOLDIER_SHARE = 0.1;
/** Mixed: soldiers up at once in wave `n` for a headcount. Each holds off a player at range, so few of them go a long way. */
export const mixedSoldiers = (n: number, players: number): number => (n < 2 ? 0 : Math.min(MIXED_SOLDIERS_MAX, Math.max(1, Math.round((n * players) / 12))));

export const WAVE_KINDS: Record<WaveEnemies, WaveKind> = {
  zombies: { tuning: ZOMBIE_TUNING, soldiers: [], role: () => 'zombie', tellKills: false },
  soldiers: { tuning: HORDE_TUNING, soldiers: ['trooper', 'gunner', 'sniper', 'heavy'], role: (n, _players, _up, random) => hordeRole(n, random()), tellKills: true },
  // Zombies' waves with soldiers among them, but never the heavy with its launcher (hordeRole has it from wave 4).
  mixed: {
    tuning: ZOMBIE_TUNING,
    soldiers: ['trooper', 'gunner', 'sniper'],
    role: (n, players, up, random) => (up < mixedSoldiers(n, players) && random() < MIXED_SOLDIER_SHARE ? hordeRole(Math.min(n, 3), random()) : 'zombie'),
    tellKills: false,
  },
};

/** One of a wave is as tough as its own kind, whoever it comes with. */
export const waveToughness = (role: NpcRole, n: number): { health: number; speed: number } => (role === 'zombie' ? zombieToughness(n) : hordeToughness(n));

/** Who comes in this match's waves; null in a mode without waves. Anything a newer build asks for that this one doesn't know is zombies. */
export function waveEnemies(rules: Pick<MatchRules, 'mode' | 'enemies' | 'fall'>): WaveEnemies | null {
  // (Horde by its old id, before it was Holdout's soldiers.)
  if (rules.mode === 'core.horde') return 'soldiers';
  if (rules.mode !== 'core.zombies' || turnedOn(rules)) return null;
  return rules.enemies === 'soldiers' || rules.enemies === 'mixed' ? rules.enemies : 'zombies';
}

/** What the line over the match calls the waves: by who comes, as the menu names them (Horde by its old id keeps its name). */
export function waveTitle(rules: Pick<MatchRules, 'mode' | 'enemies' | 'fall'>): string {
  if (rules.mode === 'core.horde') return 'Horde';
  const enemies = waveEnemies(rules);
  return enemies === 'soldiers' ? 'Soldiers' : enemies === 'mixed' ? 'Mixed' : 'Zombies';
}

/**
 * What the waves' soldiers wear: characters of our own on the players' rig, so they fall as players do (owner, 2026-11-30, on
 * Horde's: "use dummy skins"). One for each role, told apart from afar; none is of a real army. Soldiers a map places itself
 * (encounters, training targets) stay the mannequins in any other match.
 */
export const SOLDIER_LOOKS: Partial<Record<NpcRole, string>> = {
  trooper: 'core.azuresentinel',
  gunner: 'core.badgeragent',
  sniper: 'core.stealthop',
  heavy: 'core.merc',
};

/** The look an NPC of this role wears in a match with these rules, where the waves give it one: the match hits it as such, the page draws it as such. */
export function waveLook(rules: Pick<MatchRules, 'mode' | 'enemies' | 'fall'>, role: NpcRole): string | undefined {
  const enemies = waveEnemies(rules);
  return enemies && WAVE_KINDS[enemies].soldiers.includes(role) ? SOLDIER_LOOKS[role] : undefined;
}

/**
 * May this map offer who comes (MatchRules.enemies: Soldiers, Mixed) and the fallen turning (MatchRules.fall)? Not where
 * enemies or creatures of the map's own stand from the start: they fight beside the waves, and in Turned they end it in
 * seconds. Zombies as they are stay offered everywhere (rules.ts playableModes). Groups that come only later (a button,
 * a timer) don't count.
 */
export function offersEnemies(map: Pick<MapDocument, 'entities' | 'logic'>): boolean {
  const atStart = new Set(map.logic.rules.flatMap((r) => (r.enabled && r.when.event === 'match_start' ? r.do.filter((a) => a.type === 'encounter_start').map((a) => a.target) : [])));
  return !map.entities.some((e) => e.kind === 'encounter' && (e.startActive || atStart.has(e.id)));
}
