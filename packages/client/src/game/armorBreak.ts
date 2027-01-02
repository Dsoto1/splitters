import type { GameEvent } from '@tiletrigger/shared';

/**
 * Whether your own round just broke someone's armour (GUNPLAY_SPEC §21: the shooter's armour-break sound and marker;
 * owner, 2026-12-11). The match says whose armour broke (the `hurt` event, `a: 'armor'`: the sparks on them) but not
 * who broke it, and it says which of your rounds landed on armour (`shot` / `impact` / `land` with `ar`): the two in one
 * message, on the same player, are your break. They come in either order (the break is noted as the hit lands,
 * the shot once all its pellets have), so each is kept for its message's time and paired with the other.
 *
 * Not told: a break by your blast or burn (no round of yours hit them), and whose round it was when two players'
 * rounds land on the same armour in the one tick (both hear it). No protocol change.
 */
export class ArmorBreakWatch {
  /** The message (its time) the notes below are from. */
  private at = Number.NaN;
  /** Players whose armour broke in it, and players a round of yours hit on armour in it. */
  private readonly broke = new Set<number>();
  private readonly hit = new Set<number>();
  /** Players already told for (one break, one sound: a shotgun's pellets are one hit). */
  private readonly told = new Set<number>();
  /** Whose armour the last `event` that said true was about. */
  readonly just: number[] = [];

  /** One event of a message at `simMs` (the same for every event of it); `me`: your slot. True: your round broke armour. */
  event(ev: GameEvent, me: number, simMs: number): boolean {
    if (ev.e !== 'hurt' && ev.e !== 'shot' && ev.e !== 'impact' && ev.e !== 'land') return false;
    this.just.length = 0;
    if (simMs !== this.at) {
      this.at = simMs;
      this.broke.clear();
      this.hit.clear();
      this.told.clear();
    }
    if (ev.e === 'hurt') {
      if (ev.a !== 'armor' || ev.s === me) return false;
      this.broke.add(ev.s);
      return this.pair(ev.s);
    }
    if (ev.s !== me || !ev.ar) return false;
    let mine = false;
    for (const h of ev.e === 'shot' ? ev.hit : [ev.hit]) {
      if (h === null || h === undefined || h === me) continue;
      this.hit.add(h);
      if (this.pair(h)) mine = true;
    }
    return mine;
  }

  private pair(slot: number): boolean {
    if (!this.broke.has(slot) || !this.hit.has(slot) || this.told.has(slot)) return false;
    this.told.add(slot);
    this.just.push(slot);
    return true;
  }
}
