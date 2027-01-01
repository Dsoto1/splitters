/**
 * The squares a map's still things are batched by: as few as they need, laid evenly about their own middle. A grid
 * through the world's 0 cuts every map there, however wide its squares: St. Jasper's far trees lie in squares of 512 m,
 * wider than the campus, and still drew up to four times over. The middle is the things' own, so a map that lies off the
 * world's 0, or has no bounds, gets the same.
 */
export interface Span {
  x0: number;
  x1: number;
  z0: number;
  z1: number;
}

/** The ground a list of things covers (null: nothing there). */
export function spanOf(list: Iterable<{ x: number; z: number }>): Span | null {
  let s: Span | null = null;
  for (const { x, z } of list) {
    if (!s) s = { x0: x, x1: x, z0: z, z1: z };
    if (x < s.x0) s.x0 = x;
    if (x > s.x1) s.x1 = x;
    if (z < s.z0) s.z0 = z;
    if (z > s.z1) s.z1 = z;
  }
  return s;
}

/** Which of the squares of side `size` over `from`..`to` a place lies in, along one axis (0 on; a place outside counts to the nearest). */
export function squareAlong(v: number, from: number, to: number, size: number): number {
  const n = Math.max(1, Math.ceil((to - from) / size - 1e-6));
  return Math.min(n - 1, Math.max(0, Math.floor((v - (from + to - n * size) / 2) / size)));
}

/** A place's square of side `size` as a key: over `span`, or by the world's grid without one. */
export function squareIn(x: number, z: number, size: number, span: Span | null | undefined): string {
  return span ? `${squareAlong(x, span.x0, span.x1, size)}:${squareAlong(z, span.z0, span.z1, size)}` : `${Math.floor(x / size)}:${Math.floor(z / size)}`;
}
