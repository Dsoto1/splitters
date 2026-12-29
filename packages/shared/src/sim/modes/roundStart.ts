import { TICK_RATE } from '../constants.ts';
import type { ModeHost } from './types.ts';

/**
 * A new round (or Fort Wars phase): everyone back at their own spawns, as at the match's start. All leave the field
 * before the first comes back: a squad spawn puts a player beside a teammate still standing, and until their own turn
 * last round's survivors stood where they finished (docs/GAME_MODES.md, "A new round").
 */
export function respawnEveryone(host: ModeHost): void {
  host.newRound?.();
  const all = host.combatants();
  for (const c of all) c.alive = false;
  for (const c of all) host.respawn(c);
}

/**
 * A round's own clock for the snapshot (`rs`): whole seconds left, while the round is in play and undecided (`liveAt`:
 * the last tick it was). It isn't the mode's `clock()`: a checkpoint carries that as the match's time left.
 */
export function roundSecondsLeft(tick: number, liveAt: number, roundStart: number, seconds: number): { rs?: number } {
  if (tick !== liveAt) return {};
  return { rs: Math.max(0, Math.ceil(seconds - (tick - roundStart) / TICK_RATE)) };
}

/** Said once as the match clock runs out mid-round in Bomb and Hostage Rescue: that round still plays to its end. */
export const LAST_ROUND_TEXT = "Time's up: last round";
