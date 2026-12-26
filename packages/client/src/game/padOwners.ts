/**
 * Split screen (docs/SPLIT_SCREEN.md, section 3: one device, one seat): which controller each seat on the screen
 * reads, kept through a match. A seat's controller is never handed to another seat by itself (GPT audit I01, owner's
 * lane B lead, 2026-12-15): when one goes (unplugged, asleep, its index taken by another pad, or a different pad at
 * its index), only that seat is without one, and it waits until a person presses A on a controller no other seat
 * has. Identical controllers share a name, so the game never guesses which is which: a press says it (I03).
 */
import type { PadChoice } from '../seatPad.ts';

/** What this reads of a browser Gamepad (tests give plain objects). */
export interface PadLike {
  readonly index: number;
  readonly id: string;
  readonly connected: boolean;
  readonly mapping: string;
  readonly buttons: readonly { readonly pressed: boolean }[];
}

/** The A button's place in the standard layout. */
const A = 0;

interface Owner {
  pad: PadChoice;
  /** The controller's name when the seat took it (null: the keyboard's seat, or not seen yet). */
  id: string | null;
  lost: boolean;
}

export interface PadChange {
  /** Seats whose controller went this frame: their input reads nothing until they have one again. */
  lost: number[];
  /** Seats that took a controller this frame, and its index. */
  found: { seat: number; pad: number }[];
  /** The controller whose A sat somebody new down this frame (only while `open`); its seat is the caller's to add. */
  joined?: number;
}

const standard = (g: PadLike | null | undefined): g is PadLike => !!g?.connected && g.mapping === 'standard';

export class PadOwners {
  private readonly seats: Owner[];
  /** Each controller's A last frame (absent: not seen last frame, so its first frame here is only noted). */
  private aWas = new Map<number, boolean>();
  /** Indices the browser said went since the last frame (gamepaddisconnected): gone, even if a pad is back there. */
  private dropped = new Set<number>();
  /** A seat is to be had: the next A on a controller nobody has asks for it (the pause menu's line: couchJoin.ts). */
  open = false;

  /**
   * `pads`: each seat's controller as seated (couchSeats.ts lineupPads, else seatPad.ts defaultPads); `list`: the
   * browser's controllers now; `missing`: seats whose chosen controller isn't there (they start lost).
   */
  constructor(pads: readonly PadChoice[], list: readonly (PadLike | null)[], missing: readonly number[] = []) {
    this.seats = pads.map((pad, i) => {
      const g = typeof pad === 'number' ? list[pad] : null;
      const lost = missing.includes(i) || (typeof pad === 'number' && !standard(g));
      return { pad, id: !lost && standard(g) ? g.id : null, lost };
    });
    for (const g of list) if (standard(g)) this.aWas.set(g.index, !!g.buttons[A]?.pressed);
  }

  /** The browser says the controller at `index` went (gamepaddisconnected). */
  drop(index: number): void {
    this.dropped.add(index);
  }

  /** Seat `i`'s controller now ('none' while lost, so nothing at its old index drives it). */
  padOf(i: number): PadChoice {
    const s = this.seats[i];
    return !s || s.lost ? 'none' : s.pad;
  }

  /** The controller seat `i` took, there or not now ('none': the keyboard's seat, or no such seat). */
  chosen(i: number): 'none' | number {
    const pad = this.seats[i]?.pad;
    return typeof pad === 'number' ? pad : 'none';
  }

  /** The seats waiting for a controller, in seat order. */
  lostSeats(): number[] {
    return this.seats.flatMap((s, i) => (s.lost ? [i] : []));
  }

  /** One frame: who lost their controller, and who took one with a press of A. */
  frame(list: readonly (PadLike | null)[]): PadChange {
    const out: PadChange = { lost: [], found: [] };
    const here = new Map<number, PadLike>();
    for (const g of list) if (standard(g) && !this.dropped.has(g.index)) here.set(g.index, g);
    // Gone: dropped, not there, or another controller at its index.
    this.seats.forEach((s, i) => {
      if (s.lost || typeof s.pad !== 'number') return;
      const g = here.get(s.pad);
      if (g && (s.id === null || g.id === s.id)) {
        s.id ??= g.id;
        return;
      }
      s.lost = true;
      out.lost.push(i);
    });
    // A pressed on a controller no seat has (one just come or come back counts from its second frame).
    const owned = new Set(this.seats.flatMap((s) => (!s.lost && typeof s.pad === 'number' ? [s.pad] : [])));
    for (const g of here.values()) {
      const was = this.aWas.get(g.index);
      const a = !!g.buttons[A]?.pressed;
      if (was !== false || !a || owned.has(g.index)) continue;
      const waiting = this.seats.map((s, i) => ({ s, i })).filter(({ s }) => s.lost);
      if (!waiting.length) {
        // (One newcomer a frame, however many press.)
        if (this.open) out.joined = g.index;
        break;
      }
      // The seat that had a controller of this name, if one did, else the first waiting.
      const take = waiting.find(({ s }) => s.id === g.id) ?? waiting[0]!;
      take.s.lost = false;
      take.s.pad = g.index;
      take.s.id = g.id;
      owned.add(g.index);
      out.found.push({ seat: take.i, pad: g.index });
    }
    this.aWas = new Map([...here.values()].map((g) => [g.index, !!g.buttons[A]?.pressed]));
    this.dropped.clear();
    return out;
  }
}
