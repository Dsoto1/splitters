import { TICK_RATE } from '../sim/constants.ts';

/**
 * A side's pickup claims (docs/bots/2026-12-11-review.md fix 4; docs/BOTS.md, "Pickups"): a bot going for a pickup says
 * so, and its teammates leave that pickup to it (CLAIMS_PER_PICKUP at most go for one). A claim lasts while its bot
 * keeps renewing it (each decision, about ten times a second) and lapses CLAIM_TICKS after the last renewal, so a bot
 * that took the item, died, or turned to something else frees it without anyone having to say so; a bot that dies or
 * changes its mind also drops it at once (`release`). One board per side, made by the director (director.ts
 * `claimsFor`), read through the bot's plan. Before, 9 to 12 bots of one side headed for the same item at 32 bots.
 */

/** A claim lapses this long (ticks) after its bot last renewed it. */
export const CLAIM_TICKS = TICK_RATE * 3;
/** A Rewind Mine a bot is about to lay is its side's this long (ticks): until it lies there and is on everybody's list. */
export const LAY_TICKS = Math.round(TICK_RATE * 2.5);
/** Teammates going for one pickup at most (the first takes it; the second is there if the first falls). */
export const CLAIMS_PER_PICKUP = 2;

interface Claim {
  slot: number;
  until: number;
}

export class PickupClaims {
  private readonly by = new Map<string, Claim[]>();
  /** Pickups a bot passed over because teammates had them (measuring). */
  skipped = 0;

  /** Bot `slot` goes for pickup `id` (a new claim, or the old one renewed). */
  claim(id: string, slot: number, tick: number): void {
    let list = this.by.get(id);
    if (!list) this.by.set(id, (list = []));
    const until = tick + CLAIM_TICKS;
    for (const c of list) {
      if (c.slot === slot) {
        c.until = until;
        return;
      }
    }
    list.push({ slot, until });
  }

  /** Bot `slot` no longer goes for pickup `id`. */
  release(id: string, slot: number): void {
    const list = this.by.get(id);
    if (!list) return;
    const i = list.findIndex((c) => c.slot === slot);
    if (i >= 0) list.splice(i, 1);
    if (!list.length) this.by.delete(id);
  }

  /** Live claims on pickup `id` by bots other than `slot` (lapsed ones are cleared as they are met). */
  others(id: string, slot: number, tick: number): number {
    const list = this.by.get(id);
    if (!list) return 0;
    let n = 0;
    for (let i = list.length - 1; i >= 0; i--) {
      const c = list[i]!;
      if (c.until <= tick) list.splice(i, 1);
      else if (c.slot !== slot) n++;
    }
    if (!list.length) this.by.delete(id);
    return n;
  }

  /** Places where bots of this side are about to lay a Rewind Mine (a plan of up to 1 s, then its flight). */
  private laying: { x: number; y: number; z: number; slot: number; until: number }[] = [];

  /** Bot `slot` is about to lay a mine at `at`. */
  layMine(at: { x: number; y: number; z: number }, slot: number, tick: number): void {
    this.laying = this.laying.filter((l) => l.until > tick && l.slot !== slot);
    this.laying.push({ x: at.x, y: at.y, z: at.z, slot, until: tick + LAY_TICKS });
  }

  /** Is a teammate of `slot` about to lay one within `r` m of `at`? */
  mineNear(at: { x: number; y: number; z: number }, r: number, slot: number, tick: number): boolean {
    return this.laying.some((l) => l.slot !== slot && l.until > tick && Math.abs(l.y - at.y) < 2 && Math.hypot(l.x - at.x, l.z - at.z) < r);
  }

  /** Every live claim (debug view, tests): pickup id to the slots going for it. */
  live(tick: number): Map<string, number[]> {
    const out = new Map<string, number[]>();
    for (const [id, list] of this.by) {
      const slots = list.filter((c) => c.until > tick).map((c) => c.slot);
      if (slots.length) out.set(id, slots);
    }
    return out;
  }
}
