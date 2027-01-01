import { viewRects } from './viewsProbe.ts';

/**
 * Split screen's seats, the parts that are plain arithmetic (docs/SPLIT_SCREEN.md, sections 2 and 8): which part of
 * the screen each seat's view takes, which layer bits keep a seat's own things (the gun and arms in its hands, its
 * cockpit) in its own view and its outside character out of it, which seat's eye is nearest a point, and the box the
 * one shadow map covers for all of them. GameView (view.ts) holds the cameras and does the drawing.
 */

/** Seats on one screen at most. */
export const MAX_SEATS = 4;

/** Babylon's default layer mask: what every mesh and camera has until something sets it. */
export const DEFAULT_MASK = 0x0fffffff;

/** How many seats a request for `n` gives: a whole number from 1 to MAX_SEATS. */
export function seatCountFor(n: number): number {
  return Number.isFinite(n) ? Math.max(1, Math.min(MAX_SEATS, Math.floor(n))) : 1;
}

/**
 * The layer bit of what only seat `i`'s own view draws (its gun, arms, shield arm, cockpit interior, the canopy over
 * its head): a bit no mesh has by default, which only that seat's camera has.
 */
export function ownMask(i: number): number {
  return (0x10000000 << i) | 0;
}

/**
 * The layer bit of seat `i`'s character as the others see it: one of the default bits, which that seat's own camera
 * gives up, so every other camera draws the character and its own does not. (The shadow map draws its list of casters
 * whatever their bits, so the character's shadow falls in every view, its own too.)
 */
export function hideMask(i: number): number {
  return 0x01000000 << i;
}

/** Seat `i`'s camera's layer mask with `n` seats. One seat: Babylon's default, as if there were no seats at all. */
export function cameraMask(i: number, n: number): number {
  return n <= 1 ? DEFAULT_MASK : (DEFAULT_MASK & ~hideMask(i)) | ownMask(i);
}

/**
 * The layer mask of `slot`'s marker with `n` seats, `seen` the fighter each of them plays or watches (view.ts
 * fightersSeen): every view but theirs. The default where that is all of them, 0 where none is left.
 */
export function markerMask(n: number, slot: number, seen: readonly number[]): number {
  let mask = 0;
  let out = false;
  for (let i = 0; i < n; i++) {
    if (seen[i] === slot) out = true;
    else mask |= ownMask(i);
  }
  return out ? mask : DEFAULT_MASK;
}

/** Whether a camera with layer mask `camera` draws a mesh with layer mask `mesh` (Babylon's own test). */
export function drawnBy(mesh: number, camera: number): boolean {
  return (mesh & camera) !== 0;
}

/** Each seat's part of the screen with `n` seats, as fractions from the top left: two top and bottom, three and four quarters; `side`: two side by side. */
export function seatBoxes(n: number, side = false): { x: number; y: number; w: number; h: number }[] {
  // (Babylon's viewports count from the bottom left.)
  return viewRects(seatCountFor(n), side).map((v) => ({ x: v.x, y: 1 - v.y - v.height, w: v.width, h: v.height }));
}

/** A place in the world. */
export interface Point {
  x: number;
  y: number;
  z: number;
}

/** One player's eye, or everyone's on a split screen. */
export type Eyes = Point | readonly Point[];

/** How far `at` is from the nearest of `eyes` (m): what is near any player on the screen is near. */
export function eyeDistance(eyes: Eyes, at: Point): number {
  if (!Array.isArray(eyes)) return Math.hypot(at.x - (eyes as Point).x, at.y - (eyes as Point).y, at.z - (eyes as Point).z);
  let d = Infinity;
  for (const e of eyes as readonly Point[]) d = Math.min(d, Math.hypot(at.x - e.x, at.y - e.y, at.z - e.z));
  return d;
}

/** Which player `at` is nearest to (0 with one). */
export function eyeOf(eyes: Eyes, at: Point): number {
  return Array.isArray(eyes) ? nearestEye(eyes as readonly Point[], at.x, at.y, at.z) : 0;
}

/**
 * Who gets a place when there are fewer places than things: `sorted` (best first) again, each player's in turn: the best of
 * every player's (`seat`: whom it is nearest to), then their second best. So one player among many fires doesn't take every
 * place from another with one. `tier`: a lower one still comes whole before the next. With one player the order is as given.
 */
export function inTurn<T>(sorted: readonly T[], seat: (t: T) => number, tier: (t: T) => number = () => 0): T[] {
  const taken = new Map<string, number>();
  return sorted
    .map((t, i) => {
      const k = `${tier(t)}:${seat(t)}`;
      const turn = taken.get(k) ?? 0;
      taken.set(k, turn + 1);
      return { t, i, tier: tier(t), turn };
    })
    .sort((a, b) => a.tier - b.tier || a.turn - b.turn || a.i - b.i)
    .map((x) => x.t);
}

/** The index of the point of `eyes` nearest (`x`, `y`, `z`); 0 with one or none. */
export function nearestEye(eyes: readonly Point[], x: number, y: number, z: number): number {
  let best = 0;
  let d = Infinity;
  for (let i = 0; i < eyes.length; i++) {
    const e = eyes[i]!;
    const di = (e.x - x) ** 2 + (e.y - y) ** 2 + (e.z - z) ** 2;
    if (di < d) {
      d = di;
      best = i;
    }
  }
  return best;
}

/** The least squared distance on the ground (x, z) from (`x`, `z`) to any of `eyes`; Infinity with none. */
export function nearestFlat2(eyes: readonly Point[], x: number, z: number): number {
  let d = Infinity;
  for (const e of eyes) d = Math.min(d, (e.x - x) ** 2 + (e.z - z) ** 2);
  return d;
}

/**
 * Split screen's shadow casters by seat (viewBudget.ts castersPerView): for each seat, the squared ground distance of
 * its `per`-th nearest of `points` (Infinity when it has that many or fewer), so every view gets its own nearest
 * characters' shadows instead of the screen's nearest going all to the seat in a crowd. `into`: kept between frames.
 */
export function seatShadowCuts(eyes: readonly Point[], points: readonly { x: number; z: number }[], per: number, into: number[] = [], scratch: number[] = []): number[] {
  into.length = eyes.length;
  for (let i = 0; i < eyes.length; i++) {
    const e = eyes[i]!;
    scratch.length = 0;
    for (const p of points) scratch.push((p.x - e.x) ** 2 + (p.z - e.z) ** 2);
    if (scratch.length <= per) {
      into[i] = Infinity;
      continue;
    }
    scratch.sort((a, b) => a - b);
    into[i] = scratch[per - 1]!;
  }
  return into;
}

/** Whether a character at (`x`, `z`) is within any seat's cut (seatShadowCuts): it casts a shadow. */
export function withinSeatCut(eyes: readonly Point[], cuts: readonly number[], x: number, z: number): boolean {
  for (let i = 0; i < eyes.length; i++) {
    const e = eyes[i]!;
    if ((e.x - x) ** 2 + (e.z - z) ** 2 <= cuts[i]!) return true;
  }
  return false;
}

/**
 * The square the one shadow map covers for seats whose own boxes would be centred on `centres` with half-size `base`
 * (m): one seat's own; several seats' together while that stays within `cap` (the map's texels grow with it), centred
 * between them; seats further apart than that leave it with the first seat, and the others without near shadows.
 */
export function sharedShadowBox(centres: readonly Point[], base: number, cap: number): { x: number; y: number; z: number; half: number } {
  const first = centres[0] ?? { x: 0, y: 0, z: 0 };
  if (centres.length <= 1) return { ...first, half: base };
  const lo = { ...first };
  const hi = { ...first };
  for (const c of centres) {
    lo.x = Math.min(lo.x, c.x);
    lo.y = Math.min(lo.y, c.y);
    lo.z = Math.min(lo.z, c.z);
    hi.x = Math.max(hi.x, c.x);
    hi.y = Math.max(hi.y, c.y);
    hi.z = Math.max(hi.z, c.z);
  }
  const mid = { x: (lo.x + hi.x) / 2, y: (lo.y + hi.y) / 2, z: (lo.z + hi.z) / 2 };
  let reach = 0;
  for (const c of centres) reach = Math.max(reach, Math.hypot(c.x - mid.x, c.y - mid.y, c.z - mid.z));
  const half = base + reach;
  return half <= cap ? { ...mid, half } : { x: first.x, y: first.y, z: first.z, half: base };
}

/**
 * A world point as a view draws it, in pixels from the view's own top left corner: `m` is the view's camera's view
 * and projection (row-major 16, as Babylon's), `w` by `h` the view's size. Null behind the camera or past its far plane.
 */
export function projectInView(p: Point, m: ArrayLike<number>, w: number, h: number): { x: number; y: number } | null {
  const cw = p.x * m[3]! + p.y * m[7]! + p.z * m[11]! + m[15]!;
  if (cw === 0) return null;
  const x = (p.x * m[0]! + p.y * m[4]! + p.z * m[8]! + m[12]!) / cw;
  const y = (p.x * m[1]! + p.y * m[5]! + p.z * m[9]! + m[13]!) / cw;
  const z = (p.x * m[2]! + p.y * m[6]! + p.z * m[10]! + m[14]!) / cw;
  // (Depth as Babylon's Vector3.Project gives it: 0 at the near plane to 1 at the far one.)
  const depth = z * 0.5 + 0.5;
  if (cw < 0 || depth < 0 || depth > 1) return null;
  return { x: (x * 0.5 + 0.5) * w, y: (0.5 - y * 0.5) * h };
}

/** The least distance from (`x`, `y`, `z`) to any of `eyes` (m); Infinity with none. */
export function nearestDist(eyes: readonly Point[], x: number, y: number, z: number): number {
  let d = Infinity;
  for (const e of eyes) d = Math.min(d, (e.x - x) ** 2 + (e.y - y) ** 2 + (e.z - z) ** 2);
  return Math.sqrt(d);
}

/**
 * Whether any of several eyes has moved since they were last taken: work done by distance from the camera is done
 * again only then, as it is for one camera. `moved` takes the eyes when it says yes.
 */
export class EyesMoved {
  private last: number[] = [];

  /** Any eye `by` m or more from where it was last taken (or another number of eyes): they are taken now. */
  moved(eyes: readonly Point[], by = 1): boolean {
    const last = this.last;
    let yes = last.length !== eyes.length * 3;
    for (let i = 0; i < eyes.length && !yes; i++) {
      const e = eyes[i]!;
      yes = (e.x - last[i * 3]!) ** 2 + (e.y - last[i * 3 + 1]!) ** 2 + (e.z - last[i * 3 + 2]!) ** 2 >= by * by;
    }
    if (yes) this.take(eyes);
    return yes;
  }

  /** The eyes as they are now, whether or not they moved. */
  take(eyes: readonly Point[]): void {
    this.last.length = eyes.length * 3;
    eyes.forEach((e, i) => {
      this.last[i * 3] = e.x;
      this.last[i * 3 + 1] = e.y;
      this.last[i * 3 + 2] = e.z;
    });
  }

  /** Forget them: the next `moved` says yes. */
  reset(): void {
    this.last.length = 0;
  }
}
