import type { NpcRole } from '../map/schema.ts';
import { TICK_RATE } from './constants.ts';
import type { WaveTuning } from './zombies.ts';

/**
 * Horde (owner's request, 2026-11-29; docs/GAME_MODES.md, "Horde"): you and your bot teammates, one side, hold out
 * against waves of armed soldiers (the NPC roles' soldiers, each thinking with its role's bot brain), every wave bigger
 * and tougher; between waves a short breather in which the fallen come back and everyone standing is resupplied. Over
 * when nobody is left standing: the wave reached and the side's kills are the score. Zombies' wave director
 * (sim/zombies.ts) runs it with these numbers.
 */

/**
 * The maps Horde plays on (data, not per-map code: playableModes reads it): well-tested Team Deathmatch and
 * Deathmatch maps with room for a squad and the waves (docs/BOTS.md scorecards), small to mid.
 */
export const HORDE_MAPS: readonly string[] = ['sandgate', 'canyon', 'crossroads', 'halcyon_station', 'frost_basin', 'bunker_cross'];

/** The most on the players' side (people and their bot teammates). */
export const HORDE_MAX_PLAYERS = 8;

/** A small side meets fewer: whole for one player, gone at a headcount of three (nobody covers you, and one volley ends it). */
const alone = (players: number): number => Math.min(1, Math.max(0, 1 - (players - 1) / 2));

/** Soldiers in wave `n` for a headcount (people 1, bot teammates ½): 3 for one player in wave 1, growing by 2 a wave. */
export function hordeInWave(n: number, players: number): number {
  return Math.round((4 + 2 * n) * (1 + 0.45 * Math.max(0, players - 1)) - 3 * alone(players));
}

/** Up at once: a firefight, not a flood (armed, unlike zombies). One player meets the first one by one. */
export function hordeCap(n: number, players: number): number {
  return Math.min(24, Math.round(4 + 1.5 * n + 2 * Math.max(0, players - 1) - 4.5 * alone(players)));
}

/** Health ×, speed × in wave `n`: a little tougher each wave, never faster than a run. */
export function hordeToughness(n: number): { health: number; speed: number } {
  return { health: 1 + 0.1 * (n - 1), speed: Math.min(1.12, 1 + 0.02 * (n - 1)) };
}

/**
 * Which soldier comes next in wave `n` (`r` 0..1): troopers to start, gunners from wave 2, snipers from wave 3, heavies
 * from wave 4, the heavier ones more often as the waves go on.
 */
export function hordeRole(n: number, r: number): NpcRole {
  const mix: [NpcRole, number][] = [
    ['trooper', 6],
    ['gunner', n >= 2 ? 2 + n * 0.4 : 0],
    ['sniper', n >= 3 ? 1 + n * 0.2 : 0],
    ['heavy', n >= 4 ? 0.5 + n * 0.2 : 0],
  ];
  const total = mix.reduce((s, [, w]) => s + w, 0);
  let x = r * total;
  for (const [role, w] of mix) {
    if (x < w) return role;
    x -= w;
  }
  return 'trooper';
}

export const HORDE_TUNING: WaveTuning = {
  inWave: hordeInWave,
  cap: hordeCap,
  firstBreak: 10,
  breakSeconds: 15,
  spawnEvery: (n) => Math.max(0.6, 2 - 0.1 * n),
  overLine: (w) => `Overrun on wave ${w}`,
};

/** Seconds of the breather between waves (the HUD's countdown). */
export const HORDE_BREAK_TICKS = HORDE_TUNING.breakSeconds * TICK_RATE;
