import type { Stance } from './constants.ts';
import { TICK_RATE } from './constants.ts';
import type { MoveState } from './movement.ts';

/**
 * The Rewind Mine's memory (docs/weapons/2026-12-24-rewind-mine-plan.md): where a person was at the end of each of
 * their last REWIND_TICKS ticks, and with what health. Kept on the person (Combatant.past), only in matches that hold
 * the mine (Match.rewinds), begun anew with each life (Match.spawn). Not the shots' memory (Match.recordHistory), which
 * is 18 ticks of hit shapes by slot.
 */
export const REWIND_SECONDS = 3;
export const REWIND_TICKS = REWIND_SECONDS * TICK_RATE;

/** How they stood there: on the ground on their own feet, swimming, or neither (a jump, a ladder, a zipline, a canopy, a seat). */
const FOOT = 1;
const SWIM = 2;

/** A remembered place. */
export interface PastPlace {
  x: number;
  y: number;
  z: number;
  /** Swimming there (else on the ground). */
  swim: boolean;
  stance: Stance;
}

/** One person's last REWIND_TICKS ticks. Flat arrays: nothing is made while a match plays. */
export class Past {
  /** Per tick: x, y, z, health. (Doubles: places are kept to the millimetre, and come back as they were.) */
  private readonly at = new Float64Array(REWIND_TICKS * 4);
  private readonly how = new Uint8Array(REWIND_TICKS);
  private next = 0;
  /** Ticks remembered: REWIND_TICKS once alive that long, fewer before. */
  ticks = 0;

  /** The end of a tick. `seated`: in a vehicle or at a mounted gun. */
  write(move: MoveState, health: number, seated: boolean): void {
    const i = this.next;
    const o = i * 4;
    this.at[o] = move.pos.x;
    this.at[o + 1] = move.pos.y;
    this.at[o + 2] = move.pos.z;
    this.at[o + 3] = health;
    const held = seated || move.climb || move.chute || move.zip !== undefined;
    this.how[i] = held ? 0 : (move.swim ? SWIM : move.grounded ? FOOT : 0) | ((move.stance ?? 0) << 2);
    this.next = i + 1 === REWIND_TICKS ? 0 : i + 1;
    if (this.ticks < REWIND_TICKS) this.ticks++;
  }

  clear(): void {
    this.next = 0;
    this.ticks = 0;
  }

  private slot(ago: number): number {
    return (this.next - ago + REWIND_TICKS) % REWIND_TICKS;
  }

  /** The place `ago` written ticks back (1: the last one written), or null where they weren't on their own feet or swimming. */
  place(ago: number): PastPlace | null {
    const i = this.slot(ago);
    const how = this.how[i]!;
    if (!(how & (FOOT | SWIM))) return null;
    const o = i * 4;
    return { x: this.at[o]!, y: this.at[o + 1]!, z: this.at[o + 2]!, swim: (how & SWIM) !== 0, stance: (how >> 2) as Stance };
  }

  /** The health of 3 s ago (of the start of this life, when that is later), whatever place they go back to. */
  oldestHealth(): number {
    return this.at[this.slot(this.ticks) * 4 + 3]!;
  }

  /** The oldest place `ok` takes, or null. A place just refused isn't asked about again while they stood still there. */
  oldest(ok: (p: PastPlace) => boolean): { ago: number; place: PastPlace } | null {
    let no: PastPlace | null = null;
    for (let ago = this.ticks; ago > 0; ago--) {
      const place = this.place(ago);
      if (!place || (no && no.x === place.x && no.y === place.y && no.z === place.z && no.swim === place.swim && no.stance === place.stance)) continue;
      if (ok(place)) return { ago, place };
      no = place;
    }
    return null;
  }
}

/**
 * Where each of `leavers` goes back to, all in one tick (null: nowhere, they stay). Each one's place is looked for with
 * the others who leave out of the way and the places already given out taken. Only when two want places within a body of
 * each other must one come second: the older place goes first, then the lower slot. Whoever finds none stays where they
 * are, in the way like anybody else, so the rest are looked at again.
 */
export function settle<T extends { slot: number; past?: Past }>(
  leavers: readonly T[],
  free: (c: T, p: PastPlace, staying: ReadonlySet<T>, given: ReadonlyMap<T, PastPlace>) => boolean,
): Map<T, PastPlace | null> {
  const staying = new Set<T>();
  const given = new Map<T, PastPlace>();
  const find = (c: T) => c.past?.oldest((p) => free(c, p, staying, given)) ?? null;
  for (;;) {
    given.clear();
    const going = leavers.filter((c) => !staying.has(c)).map((c) => ({ c, first: find(c) }));
    const none = going.filter((g) => !g.first);
    if (none.length) {
      for (const g of none) staying.add(g.c);
      continue;
    }
    going.sort((a, b) => b.first!.ago - a.first!.ago || a.c.slot - b.c.slot);
    const short = going.find((g) => {
      const to = given.size ? find(g.c) : g.first;
      if (to) given.set(g.c, to.place);
      return !to;
    });
    if (!short) return new Map(leavers.map((c) => [c, given.get(c) ?? null]));
    staying.add(short.c);
  }
}
