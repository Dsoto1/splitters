import { type WorldBox } from '../map/geometry.ts';
import { PLAY_RING_POINTS, type PlayRing } from '../map/playArea.ts';
import type { DrawnArea } from './playAreaFit.ts';

/** (PLAYABLE-AREA) What a hand does to an outline in MapMaker: points moved, put in and taken out, snapping, and undo. */

type Point = [number, number];

export const withRingPoint = (ring: PlayRing, i: number, p: readonly [number, number]): PlayRing => ring.map((q, n) => (n === i ? [p[0], p[1]] : q));

/** A point put in after point `after`; the same ring when it is full. */
export const withRingPointAdded = (ring: PlayRing, after: number, p: readonly [number, number]): PlayRing => (ring.length >= PLAY_RING_POINTS.max ? ring : [...ring.slice(0, after + 1), [p[0], p[1]], ...ring.slice(after + 1)]);

/** Without point `i`; null when too few would be left. */
export const withoutRingPoint = (ring: PlayRing, i: number): PlayRing | null => (ring.length <= PLAY_RING_POINTS.min ? null : ring.filter((_, n) => n !== i));

/** The side nearest to (x, z): from point `index` to the next, the place on it and how far off. */
export function nearestRingSide(ring: PlayRing, x: number, z: number): { index: number; at: Point; d: number } {
  let best = { index: 0, at: [x, z] as Point, d: Infinity };
  ring.forEach((a, index) => {
    const b = ring[(index + 1) % ring.length]!;
    const at = onSegment(x, z, a[0], a[1], b[0], b[1]);
    const d = Math.hypot(at[0] - x, at[1] - z);
    if (d < best.d) best = { index, at, d };
  });
  return best;
}

function onSegment(x: number, z: number, ax: number, az: number, bx: number, bz: number): Point {
  const [dx, dz] = [bx - ax, bz - az];
  const t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1)));
  return [ax + t * dx, az + t * dz];
}

/** What an outline snaps to: the sides seen from above (x, z, x, z each) of everything at least this tall, walls and fences first of all. */
const TALL = 0.9;
/** How near a point has to be to snap to an edge (m), and the grid it goes to otherwise. */
export const SNAP_REACH = 0.75;
export const SNAP_GRID = 0.5;

/** The edges of what is built, for snapping: worked out once for a map as drawn. */
export function snapEdges(boxes: readonly WorldBox[]): Float64Array {
  const out: number[] = [];
  for (const b of boxes) {
    if (b.kind === 'barrier' || b.pitch || b.roll || b.max[1] - b.min[1] < TALL) continue;
    const [cx, cz, hx, hz] = [(b.min[0] + b.max[0]) / 2, (b.min[2] + b.max[2]) / 2, (b.max[0] - b.min[0]) / 2, (b.max[2] - b.min[2]) / 2];
    const [c, s] = [Math.cos(b.yaw ?? 0), Math.sin(b.yaw ?? 0)];
    const at = (x: number, z: number): Point => [cx + x * c + z * s, cz - x * s + z * c];
    const corners = [at(-hx, -hz), at(hx, -hz), at(hx, hz), at(-hx, hz)];
    corners.forEach((p, i) => out.push(...p, ...corners[(i + 1) % 4]!));
  }
  return Float64Array.from(out);
}

/** Where a point put down at (x, z) goes: a corner within reach, else the nearest edge, else the grid. */
export function snapPoint(edges: Float64Array, x: number, z: number): { at: Point; to: 'corner' | 'edge' | 'grid' } {
  let corner: Point | null = null;
  let edge: Point | null = null;
  let [dc, de] = [SNAP_REACH, SNAP_REACH];
  for (let i = 0; i < edges.length; i += 4) {
    const [ax, az, bx, bz] = [edges[i]!, edges[i + 1]!, edges[i + 2]!, edges[i + 3]!];
    if (Math.min(ax, bx) > x + SNAP_REACH || Math.max(ax, bx) < x - SNAP_REACH || Math.min(az, bz) > z + SNAP_REACH || Math.max(az, bz) < z - SNAP_REACH) continue;
    // (Each corner starts one side.)
    const c = Math.hypot(ax - x, az - z);
    if (c < dc) [dc, corner] = [c, [ax, az]];
    const on = onSegment(x, z, ax, az, bx, bz);
    const d = Math.hypot(on[0] - x, on[1] - z);
    if (d < de) [de, edge] = [d, on];
  }
  const cm = (p: Point): Point => [Math.round(p[0] * 100) / 100, Math.round(p[1] * 100) / 100];
  if (corner) return { at: cm(corner), to: 'corner' };
  if (edge) return { at: cm(edge), to: 'edge' };
  const grid = (v: number) => Math.round(v / SNAP_GRID) * SNAP_GRID + 0;
  return { at: [grid(x), grid(z)], to: 'grid' };
}

/** How many steps back a drawing keeps. */
const STEPS = 200;

/** An area being drawn, with its own steps back and forward: nothing of it is in the map. */
export class AreaDraft {
  private past: DrawnArea[] = [];
  private ahead: DrawnArea[] = [];

  constructor(public now: DrawnArea) {}

  set(next: DrawnArea): void {
    if (next === this.now) return;
    this.past.push(this.now);
    if (this.past.length > STEPS) this.past.shift();
    this.ahead = [];
    this.now = next;
  }

  /** Ring -1 is the outline, others the closed areas. */
  ring(i: number): PlayRing | undefined {
    return i < 0 ? this.now.outline : this.now.closed[i]?.points;
  }

  withRing(i: number, points: PlayRing): DrawnArea {
    return i < 0 ? { ...this.now, outline: points } : { ...this.now, closed: this.now.closed.map((c, n) => (n === i ? { ...c, points } : c)) };
  }

  undo(): boolean {
    const last = this.past.pop();
    if (!last) return false;
    this.ahead.push(this.now);
    this.now = last;
    return true;
  }

  redo(): boolean {
    const next = this.ahead.pop();
    if (!next) return false;
    this.past.push(this.now);
    this.now = next;
    return true;
  }
}
