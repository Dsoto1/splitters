import type { Raycast, V3 } from './splatPlace.ts';

/**
 * How far up and down a blast's mark on a wall may go (owner, 2026-12-29: dark streaks high on both walls of a corridor after
 * an explosion upstairs). A wall runs on through the floors of a house, and a scorch on it is up to twice as tall as the
 * room is high under its middle: it came out in the storey below, and in the one above. Asked once, as the mark is laid:
 * where a floor or a ceiling stands between the blast and the wall beyond it, the mark ends there; so it does at a cross wall,
 * past which it came out in the next room. Pure, no Babylon.
 */

/** A mark's wall in upright strips: `from` to `to` along it from the mark's middle, each open from `lo` to `hi` (world height); the mark ends where the first and the last do. */
export interface Storey {
  /** Level, along the wall. */
  along: V3;
  strips: { from: number; to: number; lo: number; hi: number }[];
}

/** A strip is about this wide (m), and there are this many at most. */
const STRIP = 0.8;
const STRIPS = 6;
/** The strips are looked along this far off the wall (m): past its skirting and panels. */
const OFF = 0.12;
/** Steps up out of a solid thing (m). */
const STEP = 0.12;

const DOWN: V3 = { x: 0, y: -1, z: 0 };
const UP: V3 = { x: 0, y: 1, z: 0 };
/** A second height to look past a cross wall at (m over the mark's middle): over a half wall. */
const OVER = 1.2;

/** Whether `eye` sees `p`. */
function sees(raycast: Raycast, eye: V3, p: V3): boolean {
  const d = { x: p.x - eye.x, y: p.y - eye.y, z: p.z - eye.z };
  const l = Math.hypot(d.x, d.y, d.z);
  if (l < 0.05) return true;
  return !raycast(eye, { x: d.x / l, y: d.y / l, z: d.z / l }, l - 0.03);
}

/**
 * From `p` along `way` as far as `reach`: how far on the blast at `eye` no longer reaches the wall for something solid (a floor, a
 * ceiling, a cross wall); infinite when nothing is in the way. What stands or hangs in the same room (a table, a shelf, a
 * wardrobe, a pillar) isn't one: the blast sees the wall beyond it, there or `over` that (m).
 */
function end(raycast: Raycast, p: V3, way: V3, reach: number, eye: V3, over: number | null = null): number {
  const first = raycast(p, way, reach);
  if (!first) return Infinity;
  const back = { x: -way.x, y: -way.y, z: -way.z };
  const at = (d: number, up = 0): V3 => ({ x: p.x + way.x * d, y: p.y + way.y * d + up, z: p.z + way.z * d });
  // From the far end back: where each thing in the way ends, the farthest first.
  const ends: number[] = [];
  for (let d = reach; d > first.dist + STEP; ) {
    const hit = raycast(at(d), back, d - first.dist);
    if (!hit) break;
    if (hit.dist > 0) ends.push(d - hit.dist);
    d -= hit.dist + STEP;
  }
  // The nearest one the blast doesn't see past, all the way to the next.
  for (let i = ends.length - 1; i >= 0; i--) {
    const from = ends[i]!;
    const beyond = i > 0 ? raycast(at(from + 0.02), way, reach - from)?.dist ?? reach - from : reach - from;
    if (beyond < 0.05) continue;
    const seen = [0.12, 0.5, 0.95].some((k) => sees(raycast, eye, at(from + beyond * k)) || (over !== null && sees(raycast, eye, at(from + beyond * k, over))));
    if (!seen) return from;
  }
  return Infinity;
}

/** The storey of a mark `size` across laid at `at` on a wall facing `normal`, by a blast at `eye`; null: nothing cuts it. */
export function storeyOf(raycast: Raycast, at: V3, normal: V3, size: number, eye: V3): Storey | null {
  const l = Math.hypot(normal.x, normal.z);
  if (l < 0.5) return null;
  const out = { x: normal.x / l, z: normal.z / l };
  const along = { x: -out.z, y: 0, z: out.x };
  // (Splats.build makes a drip up to 1.15 times as wide as asked and 1.25 times as tall as that.)
  const wide = (size * 1.15) / 2;
  const tall = wide * 1.25;
  const n = Math.max(1, Math.min(STRIPS, Math.ceil((2 * wide) / STRIP)));
  // How far along the wall either way the blast's room goes, and where the mark ends for it.
  const middle = { x: at.x + out.x * OFF, y: at.y, z: at.z + out.z * OFF };
  const against = { x: -along.x, y: 0, z: -along.z };
  const right = raycast(middle, along, wide)?.dist ?? Infinity;
  const left = raycast(middle, against, wide)?.dist ?? Infinity;
  const [most, least] = [right < Infinity ? end(raycast, middle, along, wide, eye, OVER) : Infinity, left < Infinity ? -end(raycast, middle, against, wide, eye, OVER) : -Infinity];
  const ends: ({ lo: number; hi: number } | null)[] = [];
  for (let i = 0; i < n; i++) {
    const t = ((i + 0.5) / n) * 2 * wide - wide;
    const p = { x: at.x + along.x * t + out.x * OFF, y: at.y, z: at.z + along.z * t + out.z * OFF };
    // (Past the room's corner, in the next wall or behind it, where it may be open: as the strip beside it, below.)
    ends.push(t > right || -t > left ? null : { lo: at.y - end(raycast, p, DOWN, tall, eye), hi: at.y + end(raycast, p, UP, tall, eye) });
  }
  const strips: Storey['strips'] = [];
  for (let i = 0; i < n; i++) {
    let near: { lo: number; hi: number } | null = null;
    for (let d = 0; d < n && !near; d++) near = ends[i - d] ?? ends[i + d] ?? null;
    if (!near) return null;
    const { lo, hi } = near;
    const from = Math.max(least, i ? (i / n) * 2 * wide - wide : -Infinity);
    const to = Math.min(most, i < n - 1 ? ((i + 1) / n) * 2 * wide - wide : Infinity);
    if (from >= to) continue;
    const last = strips[strips.length - 1];
    // (Alike to a hair: one strip. A wall seldom needs more.)
    if (last && (last.lo === lo || Math.abs(last.lo - lo) < 0.01) && (last.hi === hi || Math.abs(last.hi - hi) < 0.01)) last.to = to;
    else strips.push({ from, to, lo, hi });
  }
  return least > -Infinity || most < Infinity || strips.some((s) => s.lo > -Infinity || s.hi < Infinity) ? { along, strips } : null;
}
