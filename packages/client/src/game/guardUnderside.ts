import { VertexBuffer } from '@babylonjs/core/Buffers/buffer';
import type { TransformNode } from '@babylonjs/core/Meshes/transformNode';
import type { AbstractMesh } from '@babylonjs/core/Meshes/abstractMesh';
import type { WeaponHold } from '@tiletrigger/shared';

/**
 * Where a long gun's handguard is underneath its support point (third person: the support hand cups it from below,
 * its palm on the underside). A weapon's `support` is a point to hold, not a point on the surface: on the Assault
 * Rifle it sits 1.5 cm up inside the wooden handguard, so a palm set off it by half a grip and half a hand hung a few
 * centimetres under the gun (owner, 2026-11-20: "not holding their weapon properly").
 */

/** How far (model m) below the support point the underside is looked for, and above it (a point under the gun). */
export const GUARD_DOWN = 0.05;
export const GUARD_UP = 0.06;
/** Open surfaces: empty space this deep (model m) under a surface makes it the underside. */
const GUARD_GAP = 0.015;

/**
 * The underside's height (model y) straight below or above (`x`, `z`) from `y`, in triangles given in model space:
 * the vertical line through (`x`, `z`) crosses the gun's surfaces, entering a solid part through a face turned up and
 * leaving it through one turned down (a model of open shells: see GUARD_GAP). From a point inside the gun (a barrel inside a handguard included) the underside
 * is where the line, going down, leaves the last solid, within GUARD_DOWN; from a point under the gun it is the nearest
 * one above, within GUARD_UP; null when there is none. Which way a face is turned is read from the highest one, the
 * gun's top (models come mirrored or with either winding).
 */
export function undersideAt(positions: ArrayLike<number>, indices: ArrayLike<number>, x: number, y: number, z: number): number | null {
  const hits: { h: number; f: number }[] = [];
  for (let t = 0; t + 2 < indices.length; t += 3) {
    const a = indices[t]! * 3;
    const b = indices[t + 1]! * 3;
    const c = indices[t + 2]! * 3;
    // Barycentric coordinates of (x, z) in the triangle's projection on the ground plane.
    const ax = positions[a]!;
    const az = positions[a + 2]!;
    const bx = positions[b]!;
    const bz = positions[b + 2]!;
    const cx = positions[c]!;
    const cz = positions[c + 2]!;
    const d = (bx - ax) * (cz - az) - (cx - ax) * (bz - az);
    if (Math.abs(d) < 1e-12) continue;
    const u = ((x - ax) * (cz - az) - (cx - ax) * (z - az)) / d;
    const v = ((bx - ax) * (z - az) - (x - ax) * (bz - az)) / d;
    if (u < 0 || v < 0 || u + v > 1) continue;
    // (The sign of `d` is the sign of the face normal's y for these corners' winding.)
    const ay = positions[a + 1]!;
    hits.push({ h: ay + u * (positions[b + 1]! - ay) + v * (positions[c + 1]! - ay), f: Math.sign(d) });
  }
  if (!hits.length) return null;
  hits.sort((m, n) => n.h - m.h);
  const up = hits[0]!.f;
  // Closed surfaces: every face down the line enters a solid or leaves one, and the line ends outside them all.
  let depth = 0;
  let closed = true;
  for (const { f } of hits) {
    if (f === up) depth++;
    else if (depth > 0) depth--;
    else closed = false;
  }
  const solid = closed && depth === 0 ? throughSolids(hits, up, y) : null;
  if (solid !== null) return solid;
  // Open surfaces (a model of loose shells, or nested ones the count above doesn't find a way out of within reach):
  // down from the point to the last surface before a gap of GUARD_GAP, or the nearest one above a point under the gun.
  const near = hits.filter((x) => x.h >= y - GUARD_DOWN && x.h <= y + GUARD_UP).map((x) => x.h);
  const below = near.filter((h) => h <= y);
  if (below.length && near.some((h) => h > y)) {
    let under = below[0]!;
    for (const h of below) {
      if (under - h > GUARD_GAP) break;
      under = h;
    }
    return under;
  }
  const above = near.filter((h) => h > y);
  return above.length ? above[above.length - 1]! : below.length ? below[0]! : null;
}

/** undersideAt on closed surfaces (`hits` highest first; `up`: the facing of a face turned up). */
function throughSolids(hits: { h: number; f: number }[], up: number, y: number): number | null {
  // Down the line from above the gun: how many solids it is inside, and where it comes out of the last.
  let depth = 0;
  let outAbove: number | null = null;
  let i = 0;
  for (; i < hits.length && hits[i]!.h > y; i++) {
    depth += hits[i]!.f === up ? 1 : -1;
    if (depth === 0) outAbove = hits[i]!.h;
  }
  if (depth > 0) {
    for (; i < hits.length && hits[i]!.h >= y - GUARD_DOWN; i++) {
      depth += hits[i]!.f === up ? 1 : -1;
      if (depth === 0) return hits[i]!.h;
    }
    return null;
  }
  // A point under the gun: the nearest underside above it.
  return outAbove !== null && outAbove <= y + GUARD_UP ? outAbove : null;
}

/** A magazine's front this far (model m) under a guard's underside is in a cupped hand's way: past a skin, within the hand's depth. */
const HANG_FROM = 0.03;
const HANG_DEEP = 0.06;
/** Half a cupped hand's width along the gun (model m): it stops this far ahead of a magazine (Guard.clear). */
const HAND_HALF = 0.045;

/**
 * Whether something hangs in a cupped hand's way under a guard's underside `under` at (`x`, `z`): a magazine that leans
 * forward under a receiver whose shell runs on at the guard's height (the Assault Rifle's, 2026-12-30).
 */
function hangs(positions: ArrayLike<number>, tris: ArrayLike<number>, x: number, under: number, z: number): boolean {
  for (let t = 0; t + 2 < tris.length; t += 3) {
    const h = heightOver(positions, tris[t]! * 3, tris[t + 1]! * 3, tris[t + 2]! * 3, x, z);
    if (h !== null && h < under - HANG_FROM && h > under - HANG_DEEP) return true;
  }
  return false;
}

/** The height of a triangle's plane at (`x`, `z`) where it lies over that point; null elsewhere, or edge-on. */
function heightOver(positions: ArrayLike<number>, a: number, b: number, c: number, x: number, z: number): number | null {
  const [ax, az, bx, bz, cx, cz] = [positions[a]!, positions[a + 2]!, positions[b]!, positions[b + 2]!, positions[c]!, positions[c + 2]!];
  const d = (bx - ax) * (cz - az) - (cx - ax) * (bz - az);
  if (Math.abs(d) < 1e-12) return null;
  const u = ((x - ax) * (cz - az) - (cx - ax) * (z - az)) / d;
  const v = ((bx - ax) * (z - az) - (x - ax) * (bz - az)) / d;
  if (u < 0 || v < 0 || u + v > 1) return null;
  const ay = positions[a + 1]!;
  return ay + u * (positions[b + 1]! - ay) + v * (positions[c + 1]! - ay);
}

/** A long gun's handguard under its support point, measured off its model (guardOf). */
export interface Guard {
  /** How far (model m) back from the support point the guard starts (0; behind a vertical grip, where it ends). */
  from: number;
  /** The underside's height (model y) where the guard starts. */
  under: number;
  /** How far (model m) back from the support point the handguard runs on at about that height (where a hand may slide). */
  back: number;
  /** ...and how far back the whole hand stays clear of the magazine behind it (`from` to `back`): it slides on only when the arm can't reach otherwise. */
  clear: number;
  /** The underside's height (model y) `slid` metres back from the support point (`from` to `back`). */
  at(slid: number): number;
}

/** Steps (m) the handguard is followed back along, and how far its underside may rise or fall and still be the guard. */
const GUARD_STEP = 0.01;
const GUARD_EVEN = 0.03;
/** An underside further than this (model m) below the support point is a vertical grip's end, not a handguard's (guardFrom). */
const GUARD_DEEP = 0.035;
/** The furthest (model m) behind the support point a guard behind a vertical grip is looked for. */
const GUARD_SKIP = 0.08;
/** Steps of guard at the support point itself that make it the guard (fewer: a longer run just behind is looked for). */
const GUARD_RUN = 3;

/** Room (m) round a triangle's own bounds in trianglesOver: far more than rounding can move a crossing in undersideAt. */
const OVER_ROOM = 1e-3;

/**
 * The triangles that can lie over or under the line at `x` from `z0` to `z1` (by their bounds on the ground plane), in
 * their own order: the guard is read at a step every centimetre along that line, and going through all of a gun's
 * triangles at each step took 10 to 23 ms in the frame a body first held it (docs/perf/2026-12-22-jasper-chrome).
 */
export function trianglesOver(positions: ArrayLike<number>, indices: ArrayLike<number>, x: number, z0: number, z1: number): number[] {
  const out: number[] = [];
  for (let t = 0; t + 2 < indices.length; t += 3) {
    const i = indices[t]!;
    const j = indices[t + 1]!;
    const k = indices[t + 2]!;
    const ax = positions[i * 3]!;
    const bx = positions[j * 3]!;
    const cx = positions[k * 3]!;
    if (Math.min(ax, bx, cx) > x + OVER_ROOM || Math.max(ax, bx, cx) < x - OVER_ROOM) continue;
    const az = positions[i * 3 + 2]!;
    const bz = positions[j * 3 + 2]!;
    const cz = positions[k * 3 + 2]!;
    if (Math.min(az, bz, cz) > z1 + OVER_ROOM || Math.max(az, bz, cz) < z0 - OVER_ROOM) continue;
    out.push(i, j, k);
  }
  return out;
}

/**
 * The handguard round a long gun's support point, from triangles in model space: its underside there, and how far
 * back toward `minZ` it runs at about the same height (a magazine, a trigger guard or a vertical grip's end is not the
 * handguard: a support hand slid back onto them hung under the gun, 2026-11-20).
 */
export function guardFrom(positions: ArrayLike<number>, indices: ArrayLike<number>, support: readonly [number, number, number], minZ: number): Guard | null {
  const steps = Math.max(0, Math.floor((support[2] - minZ) / GUARD_STEP + 1e-6));
  const near = trianglesOver(positions, indices, support[0], support[2] - steps * GUARD_STEP, support[2]);
  // Each step looks only at the triangles over it: they are small, and a gun has thousands along this line.
  const over: number[][] = Array.from({ length: steps + 1 }, () => []);
  for (let t = 0; t < near.length; t += 3) {
    const az = positions[near[t]! * 3 + 2]!;
    const bz = positions[near[t + 1]! * 3 + 2]!;
    const cz = positions[near[t + 2]! * 3 + 2]!;
    const first = Math.max(0, Math.floor((support[2] - Math.max(az, bz, cz) - OVER_ROOM) / GUARD_STEP));
    const last = Math.min(steps, Math.ceil((support[2] - Math.min(az, bz, cz) + OVER_ROOM) / GUARD_STEP));
    for (let k = first; k <= last; k++) over[k]!.push(near[t]!, near[t + 1]!, near[t + 2]!);
  }
  const unders = over.map((tris, k) => undersideAt(positions, tris, support[0], support[1], support[2] - k * GUARD_STEP));
  /** The guard's run back from step `k`: its undersides at about that one's height, a vertical grip's end not one. */
  const run = (k: number): number[] => {
    const u0 = unders[k];
    if (u0 === null || u0 === undefined || support[1] - u0 > GUARD_DEEP) return [];
    const out = [u0];
    for (let n = k + 1; n <= steps; n++) {
      const u = unders[n];
      if (u === null || u === undefined || Math.abs(u - u0) > GUARD_EVEN) break;
      out.push(u);
    }
    return out;
  };
  // The guard starts at the support point, or a little behind it where a longer run of guard starts (a vertical grip
  // or a bipod's clamp at the point itself: the Sniper Rifle's).
  let from = 0;
  let best = run(0);
  if (best.length < GUARD_RUN) {
    for (let k = 1; k * GUARD_STEP <= GUARD_SKIP + 1e-9 && k <= steps; k++) {
      const r = run(k);
      if (r.length > best.length) {
        best = r;
        from = k * GUARD_STEP;
      }
    }
  }
  if (!best.length) return null;
  const list = best;
  const first = Math.round(from / GUARD_STEP);
  // Where the magazine starts: at the guard's end when the gun drops there, or under the guard before it.
  let stop = first + list.length;
  let blocked = (unders[stop] ?? Infinity) < list[list.length - 1]! - GUARD_EVEN;
  for (let n = first; n < stop && !blocked; n++) {
    if (!hangs(positions, over[n]!, support[0], list[n - first]!, support[2] - n * GUARD_STEP)) continue;
    stop = n;
    blocked = true;
  }
  const back = from + (list.length - 1) * GUARD_STEP;
  return {
    from,
    under: list[0]!,
    back,
    clear: blocked ? Math.min(back, Math.max(from, stop * GUARD_STEP - HAND_HALF)) : back,
    at: (slid: number) => {
      const k = Math.max(0, Math.min(list.length - 1, (slid - from) / GUARD_STEP));
      const i = Math.floor(k);
      const f = k - i;
      return list[i]! + (i + 1 < list.length ? (list[i + 1]! - list[i]!) * f : 0);
    },
  };
}

const cache = new WeakMap<WeaponHold, Guard | null>();

/**
 * A long gun's handguard round its support point (guardFrom), measured once a hold from the weapon's drawn meshes
 * (`weapon`: its node, the model's space; null until its meshes have geometry, or when there is no surface there).
 * `minZ`: the furthest back (model z) a support hand may go.
 */
export function guardOf(weapon: TransformNode, hold: WeaponHold, minZ: number): Guard | null {
  const s = hold.support;
  if (!s || hold.style !== 'long') return null;
  if (cache.has(hold)) return cache.get(hold)!;
  weapon.computeWorldMatrix(true);
  const toModel = weapon.getWorldMatrix().clone().invert();
  const meshes = weapon.getChildMeshes(false).filter((m: AbstractMesh) => m.getTotalVertices() > 0);
  if (!meshes.length) return null;
  const parts: { pos: ArrayLike<number>; idx: ArrayLike<number>; into: Float32Array | number[] }[] = [];
  let points = 0;
  let corners = 0;
  for (const m of meshes) {
    const pos = m.getVerticesData(VertexBuffer.PositionKind);
    const idx = m.getIndices();
    if (!pos || !idx) continue;
    m.computeWorldMatrix(true);
    parts.push({ pos, idx, into: Array.from(m.getWorldMatrix().multiply(toModel).m) });
    points += pos.length;
    corners += idx.length;
  }
  const positions = new Float64Array(points);
  const indices = new Uint32Array(corners);
  let p = 0;
  let c = 0;
  for (const { pos, idx, into: t } of parts) {
    const base = p / 3;
    for (let i = 0; i < pos.length; i += 3) {
      const x = pos[i]!;
      const y = pos[i + 1]!;
      const z = pos[i + 2]!;
      const w = 1 / (x * t[3]! + y * t[7]! + z * t[11]! + t[15]!);
      positions[p++] = (x * t[0]! + y * t[4]! + z * t[8]! + t[12]!) * w;
      positions[p++] = (x * t[1]! + y * t[5]! + z * t[9]! + t[13]!) * w;
      positions[p++] = (x * t[2]! + y * t[6]! + z * t[10]! + t[14]!) * w;
    }
    for (let i = 0; i < idx.length; i++) indices[c++] = base + idx[i]!;
  }
  const guard = guardFrom(positions, indices, s, minZ);
  cache.set(hold, guard);
  return guard;
}
