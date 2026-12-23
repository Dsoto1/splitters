import { isDrawnBox, worldBoxBounds, type WorldBox } from '@tiletrigger/shared';

/**
 * Walks and roads end where they run in under a floor (docs/LOOK.md, "No flicker: walks and roads").
 *
 * A ribbon lies a few centimetres over the ground, and a floor, a doorstep or a tunnel's paving often only a little
 * higher. From some way off a graphics card can't tell the two apart and draws the walk over the floor: from 5 m where the
 * floor is 1 cm higher, from 27 m where it is 5. Nobody can see what lies inside a solid floor, so it isn't drawn: each
 * triangle that runs into one is cut along the floor's sides and where it comes out through its top.
 */

/** A ribbon as it goes to the graphics card (roadMeshes.ts layStrip): three numbers a corner, two for its texture place. */
export interface RibbonMesh {
  positions: number[];
  normals: number[];
  uvs: number[];
  indices: number[];
}

/** A floor whose top is further than this over a walk (m) hides it by itself, as far off as anyone looks. */
const FLOOR_OVER = 0.2;
/** What lies less than this (m) under a floor's top lies on it: heights that are meant to be the same, but for their rounding. */
const SAME = 1e-4;
/** A floor that hovers up to this far (m) over a walk covers it as well as one it is sunk in. */
const SLOT = 0.05;
/** A corner this near (m) to one of a floor's sides is on it. */
const NEAR = 1e-5;
/** New corners are rounded to steps of 1/65536 m, so two triangles that share an edge get the very same ones on it. */
const STEPS = 65536;
/** A corner this near (m) to an edge lies on it (three axes' rounding, and some). */
const ON_EDGE = 4e-5;
/** The squares (m) floors are looked up by, and new corners. */
const FLOORS = 4;
const CORNERS = 1;

/** A solid with a level top: its middle, half its sides, its turn, its top and foot, and its bounds seen from above. */
interface Floor {
  x: number;
  z: number;
  hx: number;
  hz: number;
  cos: number;
  sin: number;
  top: number;
  foot: number;
  x0: number;
  x1: number;
  z0: number;
  z1: number;
}

/** A corner: its number in the ribbon (new ones: -1 until they are put in), and its place, normal and texture place. */
interface Corner {
  id: number;
  readonly at: number[];
}

/** A square's name, from its number along x and along z (a small integer: they are looked up for every triangle). */
const along = (v: number, size: number): number => Math.floor(v / size) + 16384;
const square = (i: number, k: number): number => i * 32768 + k;

/** The floors and other solids a map's walks and roads may run in under. */
export class FloorsOverWalks {
  private readonly squares = new Map<number, Floor[]>();

  /** `boxes`: the level as it stands all match long (buildMapGeometry). */
  constructor(boxes: readonly WorldBox[]) {
    for (const b of boxes) {
      // (Not what isn't drawn as its box, can be seen through or may go: props, bars and railings, breakable walls.)
      if (!isDrawnBox(b) || b.lattice || b.bodyOnly || b.breakWall !== undefined || b.pitch || b.roll) continue;
      const { min, max } = worldBoxBounds(b);
      const floor: Floor = {
        x: (b.min[0] + b.max[0]) / 2,
        z: (b.min[2] + b.max[2]) / 2,
        hx: (b.max[0] - b.min[0]) / 2,
        hz: (b.max[2] - b.min[2]) / 2,
        cos: Math.cos(b.yaw ?? 0),
        sin: Math.sin(b.yaw ?? 0),
        top: b.max[1] - SAME,
        foot: b.min[1] - SLOT,
        x0: min[0],
        x1: max[0],
        z0: min[2],
        z1: max[2],
      };
      for (let i = along(floor.x0, FLOORS); i <= along(floor.x1, FLOORS); i++)
        for (let k = along(floor.z0, FLOORS); k <= along(floor.z1, FLOORS); k++) {
          const list = this.squares.get(square(i, k));
          if (list) list.push(floor);
          else this.squares.set(square(i, k), [floor]);
        }
    }
  }

  /**
   * The ribbon without what lies in (or up to SLOT under) a floor: the very same one when none of it does. `up`: how far
   * it lies over its road (a road's paint goes where the road under it does).
   */
  cut(ribbon: RibbonMesh, up = 0): RibbonMesh {
    const { positions: p, normals, uvs, indices } = ribbon;
    const corner = (id: number): Corner => ({ id, at: [p[id * 3]!, p[id * 3 + 1]!, p[id * 3 + 2]!, normals[id * 3]!, normals[id * 3 + 1]!, normals[id * 3 + 2]!, uvs[id * 2]!, uvs[id * 2 + 1]!] });
    // What is left of each triangle that runs into a floor.
    const left = new Map<number, Corner[][]>();
    for (let t = 0; t < indices.length; t += 3) {
      const near = this.near(p, indices[t]! * 3, indices[t + 1]! * 3, indices[t + 2]! * 3, up);
      if (!near) continue;
      let pieces: Corner[][] = [[corner(indices[t]!), corner(indices[t + 1]!), corner(indices[t + 2]!)]];
      let any = false;
      for (const floor of near)
        pieces = pieces.flatMap((piece) => {
          const rest = beside(piece, floor, up);
          any ||= rest !== null;
          return rest ?? [piece];
        });
      if (any) left.set(t, pieces);
    }
    if (!left.size) return ribbon;

    // The new corners, rounded, and by squares: an edge one of them lies on gets it, whichever triangle it was made for.
    const made = new Map<number, Corner[]>();
    for (const c of new Set([...left.values()].flat(2))) {
      if (c.id >= 0) continue;
      for (const k of [0, 1, 2]) c.at[k] = Math.round(c.at[k]! * STEPS) / STEPS;
      const key = square(along(c.at[0]!, CORNERS), along(c.at[2]!, CORNERS));
      const list = made.get(key);
      if (!list) made.set(key, [c]);
      else if (!list.some((o) => same(o, c))) list.push(c);
    }

    const out: RibbonMesh = { positions: p.slice(), normals: normals.slice(), uvs: uvs.slice(), indices: [] };
    const put = (c: Corner): number => {
      if (c.id >= 0) return c.id;
      c.id = out.positions.length / 3;
      out.positions.push(c.at[0]!, c.at[1]!, c.at[2]!);
      out.normals.push(c.at[3]!, c.at[4]!, c.at[5]!);
      out.uvs.push(c.at[6]!, c.at[7]!);
      return c.id;
    };
    for (let t = 0; t < indices.length; t += 3) {
      const [a, b, c] = [indices[t]!, indices[t + 1]!, indices[t + 2]!];
      const pieces = left.get(t) ?? (hasCorners(made, p, a * 3, b * 3, c * 3) ? [[corner(a), corner(b), corner(c)]] : null);
      if (!pieces) out.indices.push(a, b, c);
      else for (const piece of pieces) fan(withCorners(piece, made), put, out.indices);
    }
    return out;
  }

  /** Whether a floor hides a walk that lies at this place: a mark there is on the floor, not on the walk. */
  over(x: number, y: number, z: number): boolean {
    return (this.squares.get(square(along(x, FLOORS), along(z, FLOORS))) ?? []).some((f) => {
      const [dx, dz] = [x - f.x, z - f.z];
      return y < f.top && y > f.foot && Math.abs(dx * f.cos - dz * f.sin) < f.hx && Math.abs(dx * f.sin + dz * f.cos) < f.hz;
    });
  }

  /** The floors a triangle may run into (by its bounds), null for none. */
  private near(p: readonly number[], a: number, b: number, c: number, up: number): Floor[] | null {
    const x0 = Math.min(p[a]!, p[b]!, p[c]!);
    const x1 = Math.max(p[a]!, p[b]!, p[c]!);
    const z0 = Math.min(p[a + 2]!, p[b + 2]!, p[c + 2]!);
    const z1 = Math.max(p[a + 2]!, p[b + 2]!, p[c + 2]!);
    let list: Floor[] | null = null;
    for (let i = along(x0, FLOORS); i <= along(x1, FLOORS); i++)
      for (let k = along(z0, FLOORS); k <= along(z1, FLOORS); k++) {
        const here = this.squares.get(square(i, k));
        if (!here) continue;
        const y0 = Math.min(p[a + 1]!, p[b + 1]!, p[c + 1]!) - up;
        const y1 = Math.max(p[a + 1]!, p[b + 1]!, p[c + 1]!) - up;
        for (const f of here) {
          if (y0 >= f.top || y1 <= f.foot || f.top - y1 > FLOOR_OVER || x0 >= f.x1 || x1 <= f.x0 || z0 >= f.z1 || z1 <= f.z0) continue;
          if (!list) list = [f];
          else if (!list.includes(f)) list.push(f);
        }
      }
    return list;
  }
}

/** How far a corner is outside of a floor: past each of its four sides, over its top, under its foot. */
function outside(f: Floor, way: number, c: Corner, up: number): number {
  if (way > 3) return way === 4 ? c.at[1]! - up - f.top : f.foot - c.at[1]! + up;
  const [x, z] = [c.at[0]! - f.x, c.at[2]! - f.z];
  const d = way < 2 ? x * f.cos - z * f.sin : x * f.sin + z * f.cos;
  return (way % 2 ? -d : d) - (way < 2 ? f.hx : f.hz);
}

/** What of a piece lies beside, over or under a floor (its outline goes round as the piece's did); null: all of it. */
function beside(piece: Corner[], floor: Floor, up: number): Corner[][] | null {
  const out: Corner[][] = [];
  let within = piece;
  for (let way = 0; way < 6; way++) {
    const past: Corner[] = [];
    const rest: Corner[] = [];
    const d = within.map((c) => {
      const v = outside(floor, way, c, up);
      return Math.abs(v) < NEAR ? 0 : v;
    });
    within.forEach((a, i) => {
      const k = (i + 1) % within.length;
      if (d[i]! >= 0) past.push(a);
      if (d[i]! <= 0) rest.push(a);
      if (d[i]! * d[k]! < 0) {
        const c = between(a, within[k]!, d[i]! / (d[i]! - d[k]!));
        past.push(c);
        rest.push(c);
      }
    });
    if (!real(rest)) return null;
    // (What only comes up to its top, and nowhere over it, would lie on the floor as a hair of the walk.)
    const hair = way === 4 && Math.max(...past.map((c) => c.at[1]!)) - up < floor.top + 2 * SAME;
    if (real(past) && !hair) out.push(past);
    within = rest;
  }
  return floor.top + up - Math.max(...within.map((c) => c.at[1]!)) > FLOOR_OVER ? null : out;
}

const between = (a: Corner, b: Corner, t: number): Corner => ({ id: -1, at: a.at.map((v, i) => v + (b.at[i]! - v) * t) });

/** Twice a piece's area seen from above. */
function twice(piece: readonly Corner[]): number {
  let sum = 0;
  piece.forEach(({ at: a }, i) => {
    const b = piece[(i + 1) % piece.length]!.at;
    sum += a[0]! * b[2]! - b[0]! * a[2]!;
  });
  return Math.abs(sum);
}
const real = (piece: readonly Corner[]): boolean => piece.length > 2 && twice(piece) > 1e-9;
const same = ({ at: a }: Corner, { at: b }: Corner): boolean => a[0] === b[0] && a[1] === b[1] && a[2] === b[2];

/** Whether a triangle reaches into a square with new corners. */
function hasCorners(made: ReadonlyMap<number, unknown>, p: readonly number[], a: number, b: number, c: number): boolean {
  const [z0, z1] = [along(Math.min(p[a + 2]!, p[b + 2]!, p[c + 2]!), CORNERS), along(Math.max(p[a + 2]!, p[b + 2]!, p[c + 2]!), CORNERS)];
  const x1 = along(Math.max(p[a]!, p[b]!, p[c]!), CORNERS);
  for (let i = along(Math.min(p[a]!, p[b]!, p[c]!), CORNERS); i <= x1; i++) for (let k = z0; k <= z1; k++) if (made.has(square(i, k))) return true;
  return false;
}

/** A piece's outline with every new corner that lies on one of its edges, each place once. */
function withCorners(piece: readonly Corner[], made: ReadonlyMap<number, readonly Corner[]>): Corner[] {
  const out: Corner[] = [];
  piece.forEach((a, n) => {
    out.push(a);
    const b = piece[(n + 1) % piece.length]!;
    const way = [0, 1, 2].map((k) => b.at[k]! - a.at[k]!) as [number, number, number];
    const long = Math.hypot(...way);
    if (long < 2 * ON_EDGE) return;
    const on: { t: number; c: Corner }[] = [];
    const [x0, x1] = a.at[0]! < b.at[0]! ? [a.at[0]!, b.at[0]!] : [b.at[0]!, a.at[0]!];
    const [z0, z1] = a.at[2]! < b.at[2]! ? [a.at[2]!, b.at[2]!] : [b.at[2]!, a.at[2]!];
    for (let i = along(x0 - ON_EDGE, CORNERS); i <= along(x1 + ON_EDGE, CORNERS); i++)
      for (let k = along(z0 - ON_EDGE, CORNERS); k <= along(z1 + ON_EDGE, CORNERS); k++)
        for (const { at: c } of made.get(square(i, k)) ?? []) {
          const t = ((c[0]! - a.at[0]!) * way[0] + (c[1]! - a.at[1]!) * way[1] + (c[2]! - a.at[2]!) * way[2]) / long ** 2;
          if (t * long < ON_EDGE || (1 - t) * long < ON_EDGE) continue;
          const mid = between(a, b, t).at;
          if (Math.hypot(c[0]! - mid[0]!, c[1]! - mid[1]!, c[2]! - mid[2]!) > ON_EDGE) continue;
          on.push({ t, c: { id: -1, at: [c[0]!, c[1]!, c[2]!, ...mid.slice(3)] } });
        }
    out.push(...on.sort((p, q) => p.t - q.t).map(({ c }) => c));
  });
  return out.filter((c, i) => !same(c, out[(i + 1) % out.length]!));
}

/** A piece's triangles: from the corner that leaves none of them a mere line, else from its middle. */
function fan(piece: readonly Corner[], put: (c: Corner) => number, indices: number[]): void {
  const n = piece.length;
  if (n < 3) return;
  let best = 0;
  let most = 0;
  for (let s = 0; s < n && n > 3; s++) {
    let least = Infinity;
    for (let i = 1; i + 1 < n; i++) least = Math.min(least, twice([piece[s]!, piece[(s + i) % n]!, piece[(s + i + 1) % n]!]));
    if (least > most) [best, most] = [s, least];
  }
  if (n === 3 || most > twice(piece) * 1e-4) {
    for (let i = 1; i + 1 < n; i++) indices.push(put(piece[best]!), put(piece[(best + i) % n]!), put(piece[(best + i + 1) % n]!));
    return;
  }
  const middle: Corner = { id: -1, at: piece[0]!.at.map((_, k) => piece.reduce((sum, c) => sum + c.at[k]!, 0) / n) };
  piece.forEach((c, i) => indices.push(put(middle), put(c), put(piece[(i + 1) % n]!)));
}
