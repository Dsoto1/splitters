import { boxBounds, buildMapGeometry } from '../map/geometry.ts';
import { PLAY_CLOSED_MIN, PLAY_RING_POINTS, ringArea, ringBounds, ringHolds, ringProblems, type ClosedArea, type PlayArea, type PlayRing, type RingProblem } from '../map/playArea.ts';
import type { MapDocument, MapEntity } from '../map/schema.ts';
import type { PlayLimits } from './commands.ts';

/**
 * (PLAYABLE-AREA; docs/design/2027-01-01-playable-area.md) What MapMaker's outline tool asks of a map: an outline fitted
 * round what is built, what is wrong with the one being drawn, and how it goes into the map.
 */

/** A playable area as drawn: a map's `playArea`, its list of closed areas always there. */
export type DrawnArea = PlayArea & { closed: readonly ClosedArea[] };

/** The area a map has, as one to draw on: its own, else its rectangle; null: it has neither. */
export function areaOf(doc: Pick<MapDocument, 'bounds' | 'playArea'>): DrawnArea | null {
  if (doc.playArea) return { ...doc.playArea, closed: doc.playArea.closed ?? [] };
  return doc.bounds ? { outline: rectRing(doc.bounds), closed: [] } : null;
}

/** A map's boundary and playable area as they are: a setPlayArea command's `before`. */
export const limitsOf = (doc: Pick<MapDocument, 'bounds' | 'playArea'>): PlayLimits => ({ bounds: doc.bounds, ...(doc.playArea ? { playArea: doc.playArea } : {}) });

/** An area as a map keeps it, with the rectangle round it: what the command puts in (`null` area: back to the plain rectangle). */
export function savedArea(doc: Pick<MapDocument, 'bounds'>, area: DrawnArea): { bounds: NonNullable<MapDocument['bounds']>; playArea: NonNullable<MapDocument['playArea']> } {
  const cm = (ring: PlayRing) => ring.map(([x, z]): [number, number] => [Math.round(x * 100) / 100, Math.round(z * 100) / 100]);
  const outline = cm(area.outline);
  return {
    bounds: { style: 'invisible', height: 8, ...doc.bounds, ...ringBounds(outline) },
    playArea: {
      outline,
      ...(area.edge === 'soft' ? { edge: 'soft' } : {}),
      ...(area.shots ? { shots: area.shots } : {}),
      ...(area.closed.length ? { closed: area.closed.map((c) => ({ ...(c.name ? { name: c.name } : {}), points: cm(c.points), from: c.from, to: c.to, ...(c.edge === 'soft' ? { edge: 'soft' as const } : {}), ...(c.shots ? { shots: c.shots } : {}) })) } : {}),
    },
  };
}

/** The rectangle a map has today, as an outline to start from. */
export function rectRing(bounds: NonNullable<MapDocument['bounds']>): PlayRing {
  const { min, max } = bounds;
  return [[min[0], min[1]], [max[0], min[1]], [max[0], max[1]], [min[0], max[1]]];
}

/** The outline's room round what is built (m), as "Fit to map" leaves round a map. */
export const FIT_MARGIN = 4;
/** As many points as are still handy to edit: nooks are drawn across until it has no more, if it can be had. */
const HANDY = 20;
/** The squares it is worked out on (m). */
const SQUARE = 1;

/**
 * An outline round everything built and every start, FIT_MARGIN metres out, of at most PLAY_RING_POINTS.max points: a yard
 * left open between two wings stays outside, separate houses are joined. Scenery outside the map's rectangle isn't
 * counted, and the outline keeps within it. Null: nothing is built.
 */
export function fitOutline(doc: MapDocument, margin = FIT_MARGIN): PlayRing | null {
  const b = doc.bounds;
  const rects: [number, number, number, number][] = [];
  const add = (x0: number, z0: number, x1: number, z1: number) => {
    if (b && (x1 < b.min[0] || x0 > b.max[0] || z1 < b.min[1] || z0 > b.max[1])) return;
    rects.push([x0, z0, x1, z1]);
  };
  for (const box of buildMapGeometry({ ...doc, bounds: null, playArea: undefined })) {
    if (box.kind === 'barrier') continue;
    const { min, max } = boxBounds(box);
    add(min[0], min[2], max[0], max[2]);
  }
  for (const e of doc.entities) if (NEEDED.has(e.kind)) add(e.position[0], e.position[2], e.position[0], e.position[2]);
  if (!rects.length) return null;
  const clip = (v: number, k: 0 | 1) => (b ? Math.max(b.min[k], Math.min(b.max[k], v)) : v);
  let best: [number, number][] | null = null;
  // Squares within `out` metres of something built, and a wider reach drawn in again: it joins houses apart and crosses nooks.
  for (const join of [3, 6, 10, 16, 32, 64]) {
    if (best && join > 16) break;
    const out = margin + join;
    const x0 = Math.floor(Math.min(...rects.map((r) => r[0])) - out) - 2;
    const z0 = Math.floor(Math.min(...rects.map((r) => r[1])) - out) - 2;
    const nx = Math.ceil((Math.max(...rects.map((r) => r[2])) + out - x0) / SQUARE) + 2;
    const nz = Math.ceil((Math.max(...rects.map((r) => r[3])) + out - z0) / SQUARE) + 2;
    let on = new Uint8Array(nx * nz);
    for (const [ax, az, bx, bz] of rects) {
      const i0 = Math.floor((ax - out - x0) / SQUARE);
      const i1 = Math.ceil((bx + out - x0) / SQUARE);
      const k0 = Math.floor((az - out - z0) / SQUARE);
      const k1 = Math.ceil((bz + out - z0) / SQUARE);
      for (let k = k0; k < k1; k++) on.fill(1, k * nx + i0, k * nx + i1);
    }
    on = drawnIn(on, nx, nz, Math.round(join / SQUARE));
    const edge = outerEdge(on, nx, nz);
    if (!edge) continue;
    const ring = edge.map(([i, k]): [number, number] => [clip(x0 + i * SQUARE, 0), clip(z0 + k * SQUARE, 1)]);
    for (let eps = 0.75; eps < margin; eps += 0.25) {
      const few = fewer(ring, eps);
      if (few.length > PLAY_RING_POINTS.max || (best && few.length >= best.length) || ringProblems(few).length) continue;
      best = few;
      if (few.length <= HANDY) break;
    }
    if (best && best.length <= HANDY) break;
  }
  if (best) return ringArea(best) < 0 ? best.reverse() : best;
  // (Nothing simpler holds it: the rectangle round it all.)
  const all: PlayRing = rects.flatMap((r): [number, number][] => [[clip(r[0] - margin, 0), clip(r[1] - margin, 1)], [clip(r[2] + margin, 0), clip(r[3] + margin, 1)]]);
  return rectRing({ ...ringBounds(all), style: 'invisible', height: 8 });
}

/** The squares whose whole neighbourhood of `n` squares each way is on. */
function drawnIn(on: Uint8Array, nx: number, nz: number, n: number): Uint8Array<ArrayBuffer> {
  const pass = (from: Uint8Array, step: number, count: number, lines: number, next: number) => {
    const to = new Uint8Array(from.length);
    for (let l = 0; l < lines; l++) {
      // How many squares in a row are on, up to here and from here: a square stays with n of them on both sides.
      let run = 0;
      const before = new Int32Array(count);
      for (let i = 0; i < count; i++) before[i] = run = from[l * next + i * step] ? run + 1 : 0;
      run = 0;
      for (let i = count - 1; i >= 0; i--) {
        run = from[l * next + i * step] ? run + 1 : 0;
        if (run > n && before[i]! > n) to[l * next + i * step] = 1;
      }
    }
    return to;
  };
  return pass(pass(on, 1, nx, nz, nx), nx, nz, nx, 1);
}

/** The outer edge of the squares that are on, corner by corner; null when they aren't one piece. Yards inside are left in. */
function outerEdge(on: Uint8Array, nx: number, nz: number): [number, number][] | null {
  const first = on.indexOf(1);
  if (first < 0) return null;
  const seen = new Uint8Array(on.length);
  const queue = [first];
  seen[first] = 1;
  for (let n = 0; n < queue.length; n++) {
    const c = queue[n]!;
    for (const d of [c - 1, c + 1, c - nx, c + nx]) if (on[d] && !seen[d]) {
      seen[d] = 1;
      queue.push(d);
    }
  }
  if (queue.length !== on.reduce((s, v) => s + v, 0)) return null;
  // Round it with the filled squares on the left hand, from the lowest row's first square.
  const at = (i: number, k: number) => i >= 0 && k >= 0 && i < nx && k < nz && on[k * nx + i] === 1;
  const start: [number, number] = [first % nx, Math.floor(first / nx)];
  const STEPS = [[1, 0], [0, 1], [-1, 0], [0, -1]] as const;
  const out: [number, number][] = [];
  let [i, k] = start;
  let d = 0;
  do {
    out.push([i, k]);
    i += STEPS[d]![0];
    k += STEPS[d]![1];
    // The two squares ahead of this corner, left and right of the way on.
    const left = [at(i, k), at(i - 1, k), at(i - 1, k - 1), at(i, k - 1)][d]!;
    const right = [at(i, k - 1), at(i, k), at(i - 1, k), at(i - 1, k - 1)][d]!;
    if (right) d = (d + 3) % 4;
    else if (!left) d = (d + 1) % 4;
  } while (i !== start[0] || k !== start[1]);
  return out;
}

/** The ring with every point left out that lies within `eps` metres of the line without it. */
function fewer(ring: readonly [number, number][], eps: number): [number, number][] {
  // Split at the two points furthest apart along it, each half by itself.
  let far = 0;
  let most = -1;
  ring.forEach((p, i) => {
    const d = Math.hypot(p[0] - ring[0]![0], p[1] - ring[0]![1]);
    if (d > most) [most, far] = [d, i];
  });
  const half = (from: number, to: number): [number, number][] => {
    const a = ring[from]!;
    const b = ring[to % ring.length]!;
    const len = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
    let worst = -1;
    let w = eps;
    for (let i = from + 1; i < to; i++) {
      const p = ring[i]!;
      const off = Math.abs((b[0] - a[0]) * (p[1] - a[1]) - (b[1] - a[1]) * (p[0] - a[0])) / len;
      if (off > w) [w, worst] = [off, i];
    }
    return worst < 0 ? [a] : [...half(from, worst), ...half(worst, to)];
  };
  return [...half(0, far), ...half(far, ring.length)];
}

/** What a match can't do without where it is: outside the area these are faults. Everything else there is scenery. */
const NEEDED: ReadonlySet<MapEntity['kind']> = new Set<MapEntity['kind']>(['spawn', 'flag', 'sector', 'objective', 'hill', 'bombsite', 'hostage', 'rescue', 'pickup', 'mount', 'prize', 'encounter']);

export type AreaIssue =
  /** A line that can't be used: `area` -1 the outline, else the closed area. */
  | { kind: 'line'; area: number; problem: RingProblem }
  /** A closed area whose top isn't over its bottom by a body's height. */
  | { kind: 'height'; area: number }
  /** Things of the match left outside, or in a closed area. */
  | { kind: 'outside'; what: MapEntity['kind']; ids: string[] };

/** What is wrong with an area as drawn: asked again at every step of a drag, so it looks at no boxes. */
export function drawnAreaIssues(doc: Pick<MapDocument, 'entities'>, area: DrawnArea): AreaIssue[] {
  const out: AreaIssue[] = [];
  [area.outline, ...area.closed.map((c) => c.points)].forEach((ring, i) => {
    for (const problem of ringProblems(ring)) out.push({ kind: 'line', area: i - 1, problem });
  });
  area.closed.forEach((c, i) => {
    if (c.to - c.from < PLAY_CLOSED_MIN) out.push({ kind: 'height', area: i });
  });
  if (out.some((o) => o.kind === 'line')) return out;
  // (Side by side: the few hundred things of a match take less than making the index a match asks.)
  const inside = (x: number, y: number, z: number) => ringHolds(area.outline, x, z) && !area.closed.some((c) => y >= c.from && y <= c.to && ringHolds(c.points, x, z));
  const left = new Map<MapEntity['kind'], string[]>();
  for (const e of doc.entities) {
    if (!NEEDED.has(e.kind) || inside(e.position[0], e.position[1] + 0.05, e.position[2])) continue;
    const ids = left.get(e.kind);
    if (ids) ids.push(e.id);
    else left.set(e.kind, [e.id]);
  }
  for (const [what, ids] of left) out.push({ kind: 'outside', what, ids });
  return out;
}
