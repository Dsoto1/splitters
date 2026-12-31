import type { NpcRole } from '../map/schema.ts';
import { HORDE_TUNING, hordeRole, hordeToughness } from './horde.ts';
import type { MatchRules } from './rules.ts';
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
  /** Who rises next in wave `n`, `soldiers` of them up now; `random` (0..1) is only asked where there is a choice. */
  role(n: number, soldiers: number, random: () => number): NpcRole;
  /** A beaten wave gives everyone standing full health, ammo and the start's grenades. */
  readonly resupply: boolean;
  /** The line at the end counts the side's kills too. */
  readonly tellKills: boolean;
}

/** Mixed: soldiers up at once, and their share of a wave (from wave 2, a tenth more each wave). */
export const MIXED_SOLDIERS_MAX = 12;
export const mixedSoldierShare = (n: number): number => (n < 2 ? 0 : Math.min(1 / 3, 0.1 * n));

export const WAVE_KINDS: Record<WaveEnemies, WaveKind> = {
  zombies: { tuning: ZOMBIE_TUNING, role: () => 'zombie', resupply: false, tellKills: false },
  soldiers: { tuning: HORDE_TUNING, role: (n, _up, random) => hordeRole(n, random()), resupply: true, tellKills: true },
  // Zombies' waves with soldiers among them, but never the heavy with its launcher (hordeRole has it from wave 4).
  mixed: {
    tuning: ZOMBIE_TUNING,
    role: (n, up, random) => (up < MIXED_SOLDIERS_MAX && random() < mixedSoldierShare(n) ? hordeRole(Math.min(n, 3), random()) : 'zombie'),
    resupply: false,
    tellKills: false,
  },
};

/** One of a wave is as tough as its own kind, whoever it comes with. */
export const waveToughness = (role: NpcRole, n: number): { health: number; speed: number } => (role === 'zombie' ? zombieToughness(n) : hordeToughness(n));

/** Who comes in this match's waves; null in a mode without waves. Anything a newer build asks for that this one doesn't know is zombies. */
export function waveEnemies(rules: Pick<MatchRules, 'mode' | 'enemies'>): WaveEnemies | null {
  // (Horde by its old id, before it was Holdout's soldiers.)
  if (rules.mode === 'core.horde') return 'soldiers';
  if (rules.mode !== 'core.zombies') return null;
  return rules.enemies === 'soldiers' || rules.enemies === 'mixed' ? rules.enemies : 'zombies';
}
