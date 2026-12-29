/**
 * Which of a mode's places (bomb sites, hostages) each guarding bot holds: a new one goes to the place with the fewest,
 * and keeps it for the round, whoever falls. Not by slot number: the sides take turns at slots, so one side has every
 * even slot and the other every odd one, and with two places a whole side held the same one.
 */
export class GuardPosts {
  private readonly posts = new Map<number, number>();

  /** A new round: everyone is posted afresh. */
  clear(): void {
    this.posts.clear();
  }

  /** It has left: its place is the next one's. */
  drop(slot: number): void {
    this.posts.delete(slot);
  }

  /** The place bot `slot` holds, one of `places` (its own while that is still one of them). */
  of(slot: number, places: readonly number[]): number {
    const own = this.posts.get(slot);
    if (own !== undefined && places.includes(own)) return own;
    let best = places[0]!;
    let fewest = Infinity;
    for (const p of places) {
      let n = 0;
      for (const [s, at] of this.posts) if (at === p && s !== slot) n++;
      if (n < fewest) {
        fewest = n;
        best = p;
      }
    }
    this.posts.set(slot, best);
    return best;
  }
}
