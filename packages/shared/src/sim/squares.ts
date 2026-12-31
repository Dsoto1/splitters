/** Squares this wide (m). */
const SQUARE = 8;
const key = (x: number, z: number): number => (x + 32768) * 65536 + (z + 32768);

/**
 * Things of a map that never move, by square of the ground, each in every square it reaches into: what may be at a place is one look-up,
 * not a walk through them all. In the order they were put in.
 */
export class Squares<T> {
  /** Everything put in, in that order. */
  readonly all: T[] = [];
  private readonly at = new Map<number, T[]>();

  /** Put in `what`, which reaches `r` metres round (x, z). */
  add(what: T, x: number, z: number, r: number): void {
    this.all.push(what);
    for (let i = Math.floor((x - r) / SQUARE); i <= Math.floor((x + r) / SQUARE); i++)
      for (let j = Math.floor((z - r) / SQUARE); j <= Math.floor((z + r) / SQUARE); j++) {
        const there = this.at.get(key(i, j));
        if (there) there.push(what);
        else this.at.set(key(i, j), [what]);
      }
  }

  /** What may reach (x, z): everything that does, and a few that come near. */
  near(x: number, z: number): readonly T[] | undefined {
    return this.at.get(key(Math.floor(x / SQUARE), Math.floor(z / SQUARE)));
  }

  clear(): void {
    this.all.length = 0;
    this.at.clear();
  }
}
