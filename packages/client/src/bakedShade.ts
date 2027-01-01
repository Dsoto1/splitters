import { boxQuat, type WorldBox } from '@tiletrigger/shared';

/**
 * STJ-LOOKS, baked shade (`?looks=shade`, looks.ts): corners, wall feet and door sills darker, worked out once as the level is
 * merged and carried by its vertices. How shut in a point is comes from how near the level's boxes are to points straight out from
 * it: cheap enough for a whole campus at the load, where rays aren't. Faces are cut finer only where the shade bends.
 */
/** How far out from a face the nearer two looks go, in metres, and what each takes from the light. */
const LOOKS: readonly (readonly [number, number])[] = [
  [0.15, 0.16],
  [0.45, 0.2],
];
const REACH = 1.1;
const FAR = 0.24;
const CELL = 1.5;
/** A box thinner than this two ways (m) is left out. */
const THIN = 0.3;
/** An edge is halved where its middle is off by this much of the light, and it is longer than `short` (m). */
export const CUT = { off: 0.08, short: 0.5 };

interface Solid {
  /** Its middle and half its size. */
  x: number;
  y: number;
  z: number;
  a: number;
  b: number;
  c: number;
  /** World to box, by rows; null: square to the world. */
  r: number[] | null;
}

/** The boxes of a level, found by place. */
export class Solids {
  private readonly cells = new Map<number, Solid[]>();

  constructor(
    boxes: readonly WorldBox[],
    private readonly ground: ((x: number, z: number) => number | null) | null = null,
    /** How much of the shade is laid on: less where the game darkens corners itself (High and Medium's ambient occlusion). */
    private readonly strength = 1,
  ) {
    for (const b of boxes) {
      const h: [number, number, number] = [(b.max[0] - b.min[0]) / 2, (b.max[1] - b.min[1]) / 2, (b.max[2] - b.min[2]) / 2];
      // Bars, mouldings and rails shut nothing in, and there are tens of thousands of them.
      if ([...h].sort((p, q) => p - q)[1]! < THIN / 2) continue;
      const mid = [b.min[0] + h[0], b.min[1] + h[1], b.min[2] + h[2]];
      const s: Solid = { x: mid[0]!, y: mid[1]!, z: mid[2]!, a: h[0], b: h[1], c: h[2], r: null };
      let e = h;
      if (b.yaw || b.pitch || b.roll) {
        s.r = turn(b.yaw ?? 0, b.pitch ?? 0, b.roll ?? 0);
        const r = s.r;
        e = [0, 1, 2].map((k) => Math.abs(r[k]!) * h[0] + Math.abs(r[3 + k]!) * h[1] + Math.abs(r[6 + k]!) * h[2]) as [number, number, number];
      }
      const lo = [0, 1, 2].map((k) => Math.floor((mid[k]! - e[k]! - REACH) / CELL));
      const hi = [0, 1, 2].map((k) => Math.floor((mid[k]! + e[k]! + REACH) / CELL));
      for (let x = lo[0]!; x <= hi[0]!; x++)
        for (let y = lo[1]!; y <= hi[1]!; y++)
          for (let z = lo[2]!; z <= hi[2]!; z++) {
            const key = cell(x, y, z);
            const at = this.cells.get(key);
            if (at) at.push(s);
            else this.cells.set(key, [s]);
          }
    }
  }

  /** How far the nearest box (or the ground) is from a point, `most` at the most; 0 inside one. */
  away(x: number, y: number, z: number, most: number): number {
    let best = most;
    const g = this.ground?.(x, z);
    if (g !== null && g !== undefined) best = Math.min(best, Math.max(0, y - g));
    const near = this.cells.get(cell(Math.floor(x / CELL), Math.floor(y / CELL), Math.floor(z / CELL)));
    if (!near) return best;
    let b2 = best * best;
    for (let i = 0; i < near.length; i++) {
      const d2 = gap2(near[i]!, x, y, z);
      if (d2 < b2) b2 = d2;
    }
    return Math.sqrt(b2);
  }

  /** The share of the light a point of a face keeps: 1 in the open. */
  light(x: number, y: number, z: number, nx: number, ny: number, nz: number): number {
    // The far look's ball holds the nearer ones': nothing in it, nothing in them.
    const far = this.away(x + nx * REACH, y + ny * REACH, z + nz * REACH, REACH);
    if (far >= REACH) return 1;
    let dark = FAR * (1 - far / REACH);
    for (const [r, w] of LOOKS) dark += w * (1 - this.away(x + nx * r, y + ny * r, z + nz * r, r) / r);
    return 1 - dark * this.strength;
  }
}

/** How far a point is from a box, squared. */
function gap2(s: Solid, x: number, y: number, z: number): number {
  let dx = x - s.x;
  let dy = y - s.y;
  let dz = z - s.z;
  const r = s.r;
  if (r) {
    const a = r[0]! * dx + r[1]! * dy + r[2]! * dz;
    const b = r[3]! * dx + r[4]! * dy + r[5]! * dz;
    dz = r[6]! * dx + r[7]! * dy + r[8]! * dz;
    dx = a;
    dy = b;
  }
  dx = Math.abs(dx) - s.a;
  dy = Math.abs(dy) - s.b;
  dz = Math.abs(dz) - s.c;
  return (dx > 0 ? dx * dx : 0) + (dy > 0 ? dy * dy : 0) + (dz > 0 ? dz * dz : 0);
}

const cell = (x: number, y: number, z: number): number => (x + 4096) * 67108864 + (y + 4096) * 8192 + (z + 4096);

/** World to box of a box tilted and turned (geometry.ts boxQuat): its own three axes, one a row. */
function turn(yaw: number, pitch: number, roll: number): number[] {
  const { x, y, z, w } = boxQuat(yaw, pitch, roll);
  return [
    1 - 2 * (y * y + z * z), 2 * (x * y + w * z), 2 * (x * z - w * y),
    2 * (x * y - w * z), 1 - 2 * (x * x + z * z), 2 * (y * z + w * x),
    2 * (x * z + w * y), 2 * (y * z - w * x), 1 - 2 * (x * x + y * y),
  ];
}

export interface Shaded {
  positions: ArrayLike<number>;
  normals: ArrayLike<number>;
  uvs: ArrayLike<number>;
  indices: ArrayLike<number>;
  /** The light each vertex keeps. */
  light: number[];
}

type Point = [number, number, number];

/** Where a side of a face is cut, as shares of it: halved where its middle is off on any of the lines across it. */
function cuts(length: number, off: (a: number, b: number) => boolean): number[] {
  const at = [0];
  const halve = (a: number, b: number): void => {
    if ((b - a) * length > CUT.short && off(a, b)) {
      halve(a, (a + b) / 2);
      halve((a + b) / 2, b);
    } else at.push(b);
  };
  // No stretch of more than LONG is judged by its middle alone: a post in the middle of a floor would be missed.
  const n = Math.max(1, Math.ceil(length / LONG));
  for (let i = 0; i < n; i++) halve(i / n, (i + 1) / n);
  // Stretches that bend nowhere are one again.
  for (let i = at.length - 2; i > 0; i--) if (!off(at[i - 1]!, at[i + 1]!)) at.splice(i, 1);
  return at;
}
const LONG = 4;
/** A face this small (m) isn't cut: its corners will do. */
const SMALL = 0.5;

/** A mesh with its shade: each of its rectangles cut on a grid, finer where the shade bends; what is no rectangle stays as it is. */
export function shade(g: Omit<Shaded, 'light'>, solids: Solids): Shaded {
  const out = { positions: [] as number[], normals: [] as number[], uvs: [] as number[], indices: [] as number[], light: [] as number[] };
  const p = (v: number): Point => [g.positions[v * 3]!, g.positions[v * 3 + 1]!, g.positions[v * 3 + 2]!];
  const put = (q: Point, n: Point, u: number, v: number, l: number): number => {
    out.positions.push(...q);
    out.normals.push(...n);
    out.uvs.push(u, v);
    return out.light.push(l) - 1;
  };
  const ix = g.indices;
  const same = new Map<number, number>();
  for (let i = 0; i + 2 < ix.length; i += 3) {
    // (levelDrawing.ts faceArrays: a fan from a face's first corner, each triangle its far corner first.)
    const [a, c, b] = [ix[i]!, ix[i + 1]!, ix[i + 2]!];
    const n: Point = [g.normals[a * 3]!, g.normals[a * 3 + 1]!, g.normals[a * 3 + 2]!];
    const [A, B, C] = [p(a), p(b), p(c)];
    // Two triangles, a c b and a d c, that make a parallelogram.
    const d = i + 5 < ix.length && ix[i + 3] === a && ix[i + 5] === c ? ix[i + 4]! : -1;
    if (d < 0 || p(d).some((x, k) => Math.abs(x - (A[k]! + C[k]! - B[k]!)) > 1e-3)) {
      const at = [a, c, b].map((v) => {
        const had = same.get(v);
        if (had !== undefined) return had;
        const q = p(v);
        const m: Point = [g.normals[v * 3]!, g.normals[v * 3 + 1]!, g.normals[v * 3 + 2]!];
        const made = put(q, m, g.uvs[v * 2]!, g.uvs[v * 2 + 1]!, solids.light(...q, ...m));
        same.set(v, made);
        return made;
      });
      out.indices.push(...at);
      continue;
    }
    i += 3;
    const D = p(d);
    const point = (s: number, t: number): Point => [0, 1, 2].map((k) => A[k]! + (B[k]! - A[k]!) * s + (D[k]! - A[k]!) * t) as Point;
    const seen = new Map<number, number>();
    const wide = Math.hypot(B[0] - A[0], B[1] - A[1], B[2] - A[2]);
    const high = Math.hypot(D[0] - A[0], D[1] - A[1], D[2] - A[2]);
    const small = Math.max(wide, high) < SMALL;
    const light = (s: number, t: number): number => {
      const key = Math.round(s * 65536) * 131072 + Math.round(t * 65536);
      let l = seen.get(key);
      if (l === undefined) seen.set(key, (l = solids.light(...point(s, t), ...n)));
      return l;
    };
    const lines = (length: number): number[] => Array.from({ length: Math.min(17, Math.max(3, Math.ceil(length / 1.5) + 1)) }, (_, k, m = Math.min(17, Math.max(3, Math.ceil(length / 1.5) + 1)) - 1) => k / m);
    const bends = (one: (s: number, t: number) => number, across: number[]) => (x: number, y: number): boolean =>
      across.some((t) => [0.5, 0.25, 0.75].some((w) => Math.abs(one(x + (y - x) * w, t) - one(x, t) * (1 - w) - one(y, t) * w) > CUT.off));
    const ss = small ? [0, 1] : cuts(wide, bends(light, lines(high)));
    const ts = small ? [0, 1] : cuts(high, bends((t, s) => light(s, t), lines(wide)));
    const uv = (s: number, t: number, k: number): number => g.uvs[a * 2 + k]! + (g.uvs[b * 2 + k]! - g.uvs[a * 2 + k]!) * s + (g.uvs[d * 2 + k]! - g.uvs[a * 2 + k]!) * t;
    const first = out.light.length;
    for (const t of ts) for (const s of ss) put(point(s, t), n, uv(s, t, 0), uv(s, t, 1), light(s, t));
    for (let y = 0; y + 1 < ts.length; y++)
      for (let x = 0; x + 1 < ss.length; x++) {
        const q = first + y * ss.length + x;
        const r = q + ss.length;
        out.indices.push(q, r + 1, q + 1, q, r, r + 1);
      }
  }
  return out;
}
