import { Matrix, Vector3 } from '@babylonjs/core/Maths/math.vector';
import type { Soup } from './splatSurfaces.ts';
import type { Storey } from './splatStorey.ts';

/**
 * A mark cut out of the triangles under it: Babylon's mesh decal (CreateDecal) with nothing made for a triangle or a corner. That one makes a
 * vertex of several objects for each corner of each triangle, cut or not, and several more at every cut: two megabytes for a
 * mark in a fight (docs/perf/2026-12-28-stj-fight, "What the effects throw away"), and full memory clean-ups are a match's
 * worst pictures. The same corners in the same order to the last bit (test/splatClip.test.ts holds the two side by side).
 */

/** Numbers a corner takes while it is cut: position and normal, in the mark's own space. */
const CORNER = 6;
/** A triangle cut by six planes is at most 2^6 triangles. */
const MOST = 64 * 3 * CORNER;
let from = new Float64Array(MOST);
let to = new Float64Array(MOST);
/** The corners kept so far, position and normal each. */
let kept = new Float64Array(3 * CORNER * 512);

function copy(a: Float64Array, i: number, out: Float64Array, o: number): void {
  for (let k = 0; k < CORNER; k++) out[o + k] = a[i + k]!;
}

/** The corner where the edge from `i` to `j` meets the plane `side` × axis = `half`. */
function cut(a: Float64Array, i: number, j: number, axis: number, side: number, half: number, out: Float64Array, o: number): void {
  const d0 = a[i + axis]! * side;
  const d1 = a[j + axis]! * side;
  const f = (d0 - half) / (d0 - d1);
  for (let k = 0; k < CORNER; k++) out[o + k] = a[i + k]! + (a[j + k]! - a[i + k]!) * f;
  const x = out[o + 3]!, y = out[o + 4]!, z = out[o + 5]!;
  const l = Math.sqrt(x * x + y * y + z * z);
  if (l === 0 || l === 1) return;
  const s = 1 / l;
  out[o + 3] = x * s;
  out[o + 4] = y * s;
  out[o + 5] = z * s;
}

/** `n` numbers of triangles in `a` cut by one plane into `out`: how many numbers are left. The corners' order is CreateDecal's. */
function clip(a: Float64Array, n: number, axis: number, side: number, half: number, out: Float64Array): number {
  let o = 0;
  for (let t = 0; t < n; t += 3 * CORNER) {
    const v0 = t, v1 = t + CORNER, v2 = t + 2 * CORNER;
    const out0 = a[v0 + axis]! * side - half > 0;
    const out1 = a[v1 + axis]! * side - half > 0;
    const out2 = a[v2 + axis]! * side - half > 0;
    const total = (out0 ? 1 : 0) + (out1 ? 1 : 0) + (out2 ? 1 : 0);
    if (total === 3) continue;
    if (total === 0) {
      for (let k = 0; k < 3 * CORNER; k++) out[o + k] = a[t + k]!;
      o += 3 * CORNER;
    } else if (total === 1) {
      // Two triangles: the two corners inside (a, b) and the two cuts (c on a's edge, d on b's).
      const gone = out0 ? v0 : out1 ? v1 : v2;
      const p = out0 ? v1 : v0;
      const q = out2 ? v1 : v2;
      const [first, second] = out1 ? [o + 2 * CORNER, o + CORNER] : [o, o + CORNER];
      const c = out1 ? o : o + 2 * CORNER;
      const d = out1 ? o + 5 * CORNER : o + 3 * CORNER;
      copy(a, p, out, first);
      copy(a, q, out, second);
      cut(a, gone, p, axis, side, half, out, c);
      cut(a, gone, q, axis, side, half, out, d);
      copy(out, c, out, o + 4 * CORNER);
      copy(a, q, out, out1 ? o + 3 * CORNER : o + 5 * CORNER);
      o += 6 * CORNER;
    } else {
      // One: the corner inside and the cuts on its two edges, on round.
      const i = !out0 ? v0 : !out1 ? v1 : v2;
      const j = i === v2 ? v0 : i + CORNER;
      const k = j === v2 ? v0 : j + CORNER;
      copy(a, i, out, o);
      cut(a, i, j, axis, side, half, out, o + CORNER);
      cut(a, i, k, axis, side, half, out, o + 2 * CORNER);
      o += 3 * CORNER;
    }
  }
  return o;
}

/** The corners of `soup`'s triangles inside the block, after the `count` kept already: how many there are now. `m`: into the mark's own space. */
function cutInto(soup: Soup, m: ArrayLike<number>, hx: number, hy: number, hz: number, count: number): number {
  for (let t = 0; t < soup.count * 9; t += 9) {
    for (let k = 0; k < 3; k++) {
      const o = k * CORNER, i = t + k * 3;
      const x = soup.p[i]!, y = soup.p[i + 1]!, z = soup.p[i + 2]!;
      const w = 1 / (x * m[3]! + y * m[7]! + z * m[11]! + m[15]!);
      from[o] = (x * m[0]! + y * m[4]! + z * m[8]! + m[12]!) * w;
      from[o + 1] = (x * m[1]! + y * m[5]! + z * m[9]! + m[13]!) * w;
      from[o + 2] = (x * m[2]! + y * m[6]! + z * m[10]! + m[14]!) * w;
      const a = soup.n[i]!, b = soup.n[i + 1]!, c = soup.n[i + 2]!;
      from[o + 3] = a * m[0]! + b * m[4]! + c * m[8]!;
      from[o + 4] = a * m[1]! + b * m[5]! + c * m[9]!;
      from[o + 5] = a * m[2]! + b * m[6]! + c * m[10]!;
    }
    // Facing away from the mark altogether.
    if (from[5]! >= 0 && from[CORNER + 5]! >= 0 && from[2 * CORNER + 5]! >= 0) continue;
    let n = 3 * CORNER;
    for (let plane = 0; plane < 6 && n; plane++) {
      n = clip(from, n, plane >> 1, plane & 1 ? -1 : 1, plane < 2 ? hx : plane < 4 ? hy : hz, to);
      const swap = from;
      from = to;
      to = swap;
    }
    if (!n) continue;
    const end = count * CORNER;
    if (end + n > kept.length) {
      const more = new Float64Array(Math.max(kept.length * 2, end + n));
      more.set(kept);
      kept = more;
    }
    for (let k = 0; k < n; k++) kept[end + k] = from[k]!;
    count += n / CORNER;
  }
  return count;
}

/** What `storeyed` puts a triangle in and takes one out with. */
const corners = new Float64Array(9);
const facing = new Float64Array(9);

/**
 * `soup`'s triangles inside `storey`'s strips (splatStorey.ts), into `out`, for a mark at `at`. One that lies whole in them goes
 * over as it is.
 */
export function storeyed(soup: Soup, out: Soup, at: { x: number; z: number }, storey: Storey): void {
  const { along, strips } = storey;
  out.count = 0;
  for (let t = 0; t < soup.count * 9; t += 9) {
    let [t0, t1, y0, y1] = [Infinity, -Infinity, Infinity, -Infinity];
    for (let k = 0; k < 9; k += 3) {
      const s = (soup.p[t + k]! - at.x) * along.x + (soup.p[t + k + 2]! - at.z) * along.z;
      const y = soup.p[t + k + 1]!;
      t0 = Math.min(t0, s);
      t1 = Math.max(t1, s);
      y0 = Math.min(y0, y);
      y1 = Math.max(y1, y);
    }
    // (One square to the wall has no length along it.)
    const met = strips.filter((s) => (t0 === t1 ? s.from <= t1 && s.to >= t0 : s.from < t1 && s.to > t0));
    if (!met.length) continue;
    if (met[0]!.from <= t0 && met[met.length - 1]!.to >= t1 && met.every((s) => s.lo <= y0 && s.hi >= y1)) {
      for (let k = 0; k < 9; k++) {
        corners[k] = soup.p[t + k]!;
        facing[k] = soup.n[t + k]!;
      }
      out.add(corners, facing);
      continue;
    }
    for (const s of met) {
      // Turned so that the wall runs along the first axis; the normals only ride along.
      for (let k = 0; k < 3; k++) {
        const [o, i] = [k * CORNER, t + k * 3];
        const [x, z] = [soup.p[i]! - at.x, soup.p[i + 2]! - at.z];
        from[o] = x * along.x + z * along.z;
        from[o + 1] = soup.p[i + 1]!;
        from[o + 2] = -x * along.z + z * along.x;
        for (let j = 0; j < 3; j++) from[o + 3 + j] = soup.n[i + j]!;
      }
      let n = 3 * CORNER;
      for (const [axis, side, half] of [[0, 1, s.to], [0, -1, -s.from], [1, 1, s.hi], [1, -1, -s.lo]] as const) {
        if (half === Infinity || !n) continue;
        n = clip(from, n, axis, side, half, to);
        const swap = from;
        from = to;
        to = swap;
      }
      for (let i = 0; i < n; i += 3 * CORNER) {
        for (let k = 0; k < 3; k++) {
          const o = i + k * CORNER;
          corners[k * 3] = at.x + from[o]! * along.x - from[o + 2]! * along.z;
          corners[k * 3 + 1] = from[o + 1]!;
          corners[k * 3 + 2] = at.z + from[o]! * along.z + from[o + 2]! * along.x;
          for (let j = 0; j < 3; j++) facing[k * 3 + j] = from[o + 3 + j]!;
        }
        out.add(corners, facing);
      }
    }
  }
}

export interface Cut {
  /** In the mark's own space, as its mesh is turned (`rotation`) and placed. */
  positions: Float32Array;
  normals: Float32Array;
  uvs: Float32Array;
  /** Corners. */
  count: number;
  /** Which of the soups any of it came from, a bit each. */
  from: number;
  rotation: Vector3;
}

/**
 * The part of `soup` (or of several, one after the other) inside the block `size` (across, up, through) at `at`, facing
 * `normal` and turned by `angle`: CreateDecal with `cullBackFaces`. Null when nothing of it is.
 */
export function cutMark(soup: Soup | readonly Soup[], at: { x: number; y: number; z: number }, normal: { x: number; y: number; z: number }, size: { x: number; y: number; z: number }, angle: number): Cut | null {
  const yaw = -Math.atan2(normal.z, normal.x) - Math.PI / 2;
  const pitch = Math.atan2(normal.y, Math.sqrt(normal.x * normal.x + normal.z * normal.z));
  const m = Matrix.Invert(Matrix.RotationYawPitchRoll(yaw, pitch, angle).multiply(Matrix.Translation(at.x, at.y, at.z))).m;
  const [hx, hy, hz] = [0.5 * Math.abs(size.x), 0.5 * Math.abs(size.y), 0.5 * Math.abs(size.z)];
  const many = Array.isArray(soup) ? (soup as readonly Soup[]) : null;
  let count = 0;
  let used = 0;
  for (let i = 0; i < (many ? many.length : 1); i++) {
    const had = count;
    count = cutInto(many ? many[i]! : (soup as Soup), m, hx, hy, hz, count);
    if (count > had) used |= 1 << i;
  }
  if (!count) return null;
  const positions = new Float32Array(count * 3);
  const normals = new Float32Array(count * 3);
  const uvs = new Float32Array(count * 2);
  for (let v = 0; v < count; v++) {
    const i = v * CORNER;
    for (let k = 0; k < 3; k++) {
      positions[v * 3 + k] = kept[i + k]!;
      normals[v * 3 + k] = kept[i + 3 + k]!;
    }
    uvs[v * 2] = 0.5 + kept[i]! / size.x;
    uvs[v * 2 + 1] = 0.5 + kept[i + 1]! / size.y;
  }
  return { positions, normals, uvs, count, from: used, rotation: new Vector3(pitch, yaw, angle) };
}
