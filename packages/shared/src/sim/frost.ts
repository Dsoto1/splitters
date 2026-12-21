import { TICK_RATE } from './constants.ts';
import { BUTTON_DODGE, BUTTON_JUMP, BUTTON_SPRINT, BUTTON_USE, BUTTON_USE_HOLD } from './inputs.ts';

/**
 * The Frost-Bore's solid freeze (owner, 2026-12-13: "your recs are good, go with them"; docs/ARSENAL.md, "New guns,
 * the other sixteen"). Every shard that hits chills as before (the classic slow, StatusHit.amount). A solid close hit,
 * FROST_SOLID_HITS shards of one blast into the same target within FROST_SOLID_WINDOW_SECONDS of its first, freezes
 * them solid for FROST_SOLID_SECONDS: no moving, turning, shooting or using, still hurt by everything. Any freeze of
 * chill (this, or the Freeze Ray's beam filling the chill bar) leaves them immune to another for FREEZE_IMMUNE_SECONDS
 * after it thaws, so nobody is frozen again and again; meanwhile chill still slows them, short of a freeze.
 */

/** Shards of one blast that must hit the same target for a solid freeze (of the Frost-Bore's 6). */
export const FROST_SOLID_HITS = 4;
/** They must land within this long of the blast's first hit on that target (s). */
export const FROST_SOLID_WINDOW_SECONDS = 1;
/** How long a solid freeze holds (s). */
export const FROST_SOLID_SECONDS = 1;
/** After any chill freeze thaws, no other for this long (s). */
export const FREEZE_IMMUNE_SECONDS = 4;
/** While immune, chill builds to at most this (a hard slow, never a freeze). */
export const FREEZE_IMMUNE_CHILL_CAP = 0.9;

export const FROST_SOLID_TICKS = Math.round(FROST_SOLID_SECONDS * TICK_RATE);
export const FROST_SOLID_WINDOW_TICKS = Math.round(FROST_SOLID_WINDOW_SECONDS * TICK_RATE);
export const FREEZE_IMMUNE_TICKS = Math.round(FREEZE_IMMUNE_SECONDS * TICK_RATE);

/** What a body frozen solid (by chill, or in a freeze blast's ice) can't press (Match.applyInputs; client prediction drops the same). */
export const FROZEN_HELD_BUTTONS = BUTTON_JUMP | BUTTON_SPRINT | BUTTON_DODGE | BUTTON_USE | BUTTON_USE_HOLD;

/** One blast's shards on one target so far: whose blast (`by`), which (`shot`: the tick it was fired), how many, since when. */
export interface FrostTally {
  by: number;
  shot: number;
  hits: number;
  first: number;
}

/**
 * A shard of a solid-freeze weapon hit: the tally after it (undefined once it froze) and whether this hit freezes.
 * A shard of another blast (or another shooter's), or one after the window, starts a new tally.
 */
export function tallyFrostHit(t: FrostTally | undefined, by: number, shot: number, tick: number): { tally: FrostTally | undefined; solid: boolean } {
  const same = t !== undefined && t.by === by && t.shot === shot && tick - t.first <= FROST_SOLID_WINDOW_TICKS;
  const next: FrostTally = same ? { ...t!, hits: t!.hits + 1 } : { by, shot, hits: 1, first: tick };
  if (next.hits >= FROST_SOLID_HITS) return { tally: undefined, solid: true };
  return { tally: next, solid: false };
}

/** Immune to a chill freeze at `tick` (FREEZE_IMMUNE_SECONDS after the last one thawed). */
export function freezeImmune(immuneUntil: number, tick: number): boolean {
  return tick < immuneUntil;
}

/** The tick a chill freeze of `ticks` starting at `tick` leaves its target immune until. */
export function immuneAfter(tick: number, ticks: number): number {
  return tick + ticks + FREEZE_IMMUNE_TICKS;
}
