/**
 * King of the Hill: which changes of holder are worth a line and a sound (docs/reviews/mode-02.md, H1). A busy hill
 * changes hands up to 14 times a minute, and the message line holds one line: a side is named once it has kept the hill
 * a moment and isn't the one named last, and calls are spaced out. The status line and the marker show every change.
 */

/** A side has to keep the hill this long to be named (ms). */
export const HILL_KEPT_MS = 1500;
/** At most one call in this long (ms). */
export const HILL_EVERY_MS = 5000;
/** "The hill has moved!" stays up this long before a call may take its place (ms). */
export const HILL_MOVED_MS = 2000;

/** A side took and kept the hill, or the side that held it now shares it with the others. `team`: an index. */
export interface HillCall {
  kind: 'hold' | 'contested';
  team: number;
}

export class HillCalls {
  private index: number | null = null;
  private holder = -1;
  /** Since when this holder. */
  private since = 0;
  /** The side named last on this hill, and whether it was told of a contest since. */
  private named = -1;
  private told = false;
  /** Contested straight from this side's hands (-1: from nobody's). */
  private from = -1;
  private quietUntil = -Infinity;

  /** Each frame, from the snapshot's hill (ModeSnapshot.hl): its entity, its holder (-1 nobody, -2 contested). */
  update(index: number, holder: number, now: number): HillCall | null {
    if (index !== this.index) {
      if (this.index !== null) this.quietUntil = now + HILL_MOVED_MS;
      this.index = index;
      this.holder = holder;
      this.since = now;
      this.named = this.from = -1;
      this.told = false;
    } else if (holder !== this.holder) {
      this.from = holder === -2 ? this.holder : -1;
      this.holder = holder;
      this.since = now;
    }
    if (now < this.quietUntil) return null;
    let call: HillCall | null = null;
    if (holder >= 0 && holder !== this.named && now - this.since >= HILL_KEPT_MS) {
      this.named = holder;
      this.told = false;
      call = { kind: 'hold', team: holder };
    } else if (holder === -2 && this.from >= 0 && this.from === this.named && !this.told) {
      this.told = true;
      call = { kind: 'contested', team: this.from };
    }
    if (call) this.quietUntil = now + HILL_EVERY_MS;
    return call;
  }
}
