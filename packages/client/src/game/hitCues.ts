import type { HitKind } from './hitKind.ts';

/** When one sound speaks for several hits: a head before armour before the body before what a shield took. */
const RANK: Readonly<Record<HitKind, number>> = { shield: 0, body: 1, armor: 2, head: 3 };

/** Hits no further apart than this (ms) are one run: automatic fire down to 240 rounds a minute. */
export const HIT_RUN_MS = 250;

type Slot = number | null | undefined;

/** What one message of the match gives one player to hear of their own hits (HitCues.take). */
export interface HitCue {
  /** Their hits in it, as one sound; null: none (the kill says it, or the shot was heard already). */
  kind: HitKind | null;
  /** Which hit of a quick run it is, from 0 (PlayOptions.run: a burst doesn't repeat the same tick). */
  run: number;
  /** A round of theirs broke the armour of someone who still stands. */
  broke: boolean;
}

/**
 * One local player's hits, as they are heard (GUNPLAY_SPEC §21; owner, 2026-12-27: a hit's sound says what its marker
 * says, and nothing is said twice). The match's events come one by one, the hit before the kill it caused and a
 * shotgun's far pellets each by themselves, so they are noted here and told once, when their message is read to its end:
 * - **one sound a message**, for the most that was hit in it (two that start on the same sample are only a louder one);
 * - **one sound a shot**: pellets of it that land in a later message are heard only if they struck more than was said
 *   (a head after the body);
 * - **the shot that kills is told by the kill**: no tick, clank or armour break under the crunch, but a head still rings.
 */
export class HitCues {
  private readonly landed: { kind: HitKind; on: readonly Slot[]; shot: number | undefined }[] = [];
  private readonly downed: number[] = [];
  private readonly broken: number[] = [];
  /** The last hit heard: its shot, how much it said, when, and its place in the run. */
  private shot: number | undefined;
  private rank = -1;
  private at = -Infinity;
  private run = 0;

  /** A hit of theirs on `on` (a shot's pellets together). `shot`: the input that fired it, where the match says (`q`). */
  hit(kind: HitKind, on: readonly Slot[], shot?: number): void {
    this.landed.push({ kind, on, shot });
  }

  /** A round of theirs broke `slot`'s armour. */
  armorBroke(slot: number): void {
    this.broken.push(slot);
  }

  /** They killed `slot`. */
  kill(slot: number): void {
    this.downed.push(slot);
  }

  /** The message is read to its end: what to play for it (null: nothing). */
  take(now: number): HitCue | null {
    if (!this.landed.length && !this.broken.length && !this.downed.length) return null;
    const down = (s: Slot): boolean => s !== null && s !== undefined && this.downed.includes(s);
    let best: { kind: HitKind; shot: number | undefined } | null = null;
    for (const h of this.landed) {
      if (h.kind !== 'head' && h.on.some(down)) continue;
      if (h.shot !== undefined && h.shot === this.shot && RANK[h.kind] <= this.rank) continue;
      if (!best || RANK[h.kind] > RANK[best.kind]) best = h;
    }
    const broke = this.broken.some((s) => !down(s));
    this.landed.length = this.downed.length = this.broken.length = 0;
    if (best) {
      this.run = now - this.at > HIT_RUN_MS ? 0 : this.run + 1;
      this.at = now;
      this.shot = best.shot;
      this.rank = RANK[best.kind];
    }
    return best || broke ? { kind: best?.kind ?? null, run: this.run, broke } : null;
  }

  /** A new match: nothing of the last one's is still to be told. */
  clear(): void {
    this.landed.length = this.downed.length = this.broken.length = 0;
    this.shot = undefined;
    this.at = -Infinity;
  }
}
