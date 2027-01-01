import { terrainHeightAt, type TerrainData } from './terrain.ts';
import { groundCutAt, terrainCuts, type GroundCut } from './terrainCuts.ts';

/**
 * Roads through buried tunnels (Tileset 04 step 6; groundBore.ts). Where a path's line runs in a tunnel's bore the hill
 * stays over it and the road is the tunnel's own floor (paths.ts layPathsIntoTerrain), so nothing of the path is drawn
 * there: its ribbon ends at the tunnel's mouth, square to it and flush with its floor, and goes on at the other one.
 * (Laid on the ground all the way, it stood in the mouth as a wall of earth and ran on over the hill.)
 */

/** A tunnel's mouth as a path meets it: a place on the mouth, and the way into the tunnel (a unit step, square to it). */
export interface TunnelMouth {
  x: number;
  z: number;
  dx: number;
  dz: number;
}

/**
 * A stretch of a path inside a buried tunnel: the first and the last point of its line in there, by number (a closed
 * path's first point is its last again), and the mouths where it goes in and comes out (null: the path begins or ends inside).
 */
export interface PathTunnel {
  first: number;
  last: number;
  in: TunnelMouth | null;
  out: TunnelMouth | null;
}

/** Points on a cut's side are in it: two pieces of one tunnel meet there. */
const ON_SIDE = 0.01;
/** The ground over a line this far (m) and more is a hill the line runs under (as layPathsIntoTerrain has it). */
const BURIED = 2;

interface Place {
  x: number;
  y: number;
  z: number;
}

/** The stretches of a path's `line` (track.ts pathRing) inside buried tunnels, along it; `t`: the ground as played, which remembers what its tunnels take out of it. */
export function pathTunnels(line: readonly Place[], t: TerrainData | null): PathTunnel[] {
  const cuts = t ? terrainCuts(t) : [];
  if (!t || !cuts.length) return [];
  const out: PathTunnel[] = [];
  const within = (i: number) => groundCutAt(cuts, line[i]!.x, line[i]!.y + 0.5, line[i]!.z, ON_SIDE);
  for (let i = 0; i < line.length; i++) {
    if (!within(i)) continue;
    const first = i;
    let buried = false;
    for (; i < line.length && within(i); i++) buried ||= (terrainHeightAt(t, line[i]!.x, line[i]!.z) ?? line[i]!.y) - line[i]!.y > BURIED;
    // (Cut ground with no hill over the line isn't a tunnel: a house's basement beside a walk, a road across a cutting.)
    if (!buried) continue;
    const last = i - 1;
    out.push({ first, last, in: first ? mouth(cuts, line[first - 1]!, line[first]!) : null, out: i < line.length ? mouth(cuts, line[i]!, line[last]!) : null });
  }
  return out;
}

/** Where the way from a point outside every cut to one inside goes in: through the side of the cut it meets first, of those that hold it from there on. */
function mouth(cuts: readonly GroundCut[], from: Place, to: Place): TunnelMouth {
  const a = [from.x, from.y + 0.5, from.z];
  const way = [to.x - from.x, to.y - from.y, to.z - from.z];
  const long = Math.hypot(way[0]!, way[2]!) || 1;
  // (A line that comes in through a cut's top or foot: square to the line.)
  let at = 1;
  let found: TunnelMouth = { x: to.x, z: to.z, dx: way[0]! / long, dz: way[2]! / long };
  for (let more = true; more; ) {
    more = false;
    for (const c of cuts) {
      let [t0, t1] = [-Infinity, Infinity];
      let side = 1;
      for (const k of [0, 1, 2]) {
        const [lo, hi] = [c.min[k]! - ON_SIDE, c.max[k]! + ON_SIDE];
        if (!way[k]) {
          if (a[k]! <= lo || a[k]! >= hi) t0 = Infinity;
          continue;
        }
        const [p, q] = [(lo - a[k]!) / way[k]!, (hi - a[k]!) / way[k]!];
        if (Math.min(p, q) > t0) [t0, side] = [Math.min(p, q), k];
        t1 = Math.min(t1, Math.max(p, q));
      }
      if (t0 >= at || t0 < 0 || t1 < at - 1e-9) continue;
      at = t0;
      more = true;
      const [x, z] = [from.x + way[0]! * t0, from.z + way[2]! * t0];
      const s = Math.sign(way[side]!);
      found = side === 0 ? { x: s > 0 ? c.min[0] : c.max[0], z, dx: s, dz: 0 } : side === 2 ? { x, z: s > 0 ? c.min[2] : c.max[2], dx: 0, dz: s } : { x, z, dx: way[0]! / long, dz: way[2]! / long };
    }
  }
  return found;
}

/** Points across a ribbon from its left edge to its right, a row for each point of the path's line, and how far along it each row is. */
export interface RibbonPlan {
  /** x and z of each as seen from above; x, y and z once it lies on the ground. */
  rows: number[][];
  s: number[];
  /** How far along it each point of a row is, where they differ (at a tunnel's mouth). */
  along?: number[][];
  /** Which of the points across it each point of a row stands for, where a join's rounded corner lies beyond them (pathJoins.ts). */
  col?: number[][];
  /** How far (m) each row lies over the height the ribbon has (a join comes level with the path it meets). */
  up?: number[];
  /** The rows after which nothing is drawn up to the next one. */
  gaps?: ReadonlySet<number>;
}

/**
 * A ribbon ended at the mouths of the tunnels its path runs through: each line along it holds its point where it meets the
 * mouth (as it does on the inside of a tight bend), so the ribbon ends along the mouth however slanting the road comes in.
 * `width`: the path's. The very same ribbon when it runs through no tunnel.
 */
export function endAtTunnels(plan: RibbonPlan, tunnels: readonly PathTunnel[], width: number): RibbonPlan {
  if (!tunnels.length) return plan;
  const { rows, s } = plan;
  const n = rows.length;
  const lines = Array.from({ length: rows[0]!.length / 2 }, (_, c) => c);
  const ended = { ...plan, rows: rows.map((row) => row.slice()), along: s.map((v) => lines.map(() => v)), gaps: new Set<number>() };
  // How far past a mouth, into the tunnel, a line's point is.
  const past = (m: TunnelMouth, r: number, c: number) => (rows[r]![c * 2]! - m.x) * m.dx + (rows[r]![c * 2 + 1]! - m.z) * m.dz;
  /** The rows (going into the tunnel: `way`) where each line's first point past the mouth is; `at`: where the path's own line has it, `end`: as far in as it may be. */
  const meet = (m: TunnelMouth, at: number, way: 1 | -1, end: number): number[] =>
    lines.map((c) => {
      let r = at;
      // (Back no further than a slanting road's edge comes in before its middle: not all along one that runs beside the hill first.)
      if (past(m, r, c) > 0) while (rows[r - way] && Math.abs(s[r - way]! - s[at]!) < width + 2 && past(m, r - way, c) > 0) r -= way;
      else while (r !== end && past(m, r, c) <= 0) r += way;
      return r;
    });
  /** Each line's points from there to row `last` held on the mouth. */
  const hold = (m: TunnelMouth, met: readonly number[], way: 1 | -1, last: number): void =>
    met.forEach((r, c) => {
      const [d0, d1] = [rows[r - way] ? past(m, r - way, c) : 1, past(m, r, c)];
      const f = d0 <= 0 && d1 > 0 ? -d0 / (d1 - d0) : 1;
      const mix = (a: number, b: number) => (f === 1 ? b : a + (b - a) * f);
      const [p, q] = [rows[r - way] ?? rows[r]!, rows[r]!];
      const [x, z, far] = [mix(p[c * 2]!, q[c * 2]!), mix(p[c * 2 + 1]!, q[c * 2 + 1]!), mix(s[r - way] ?? s[r]!, s[r]!)];
      for (let k = r; (last - k) * way >= 0; k += way) [ended.rows[k]![c * 2], ended.rows[k]![c * 2 + 1], ended.along[k]![c]] = [x, z, far];
    });
  for (const t of tunnels) {
    const middle = (t.first + t.last) >> 1;
    const ins = t.in && meet(t.in, t.first, 1, middle);
    const outs = t.out && meet(t.out, t.last, -1, Math.min(middle + 1, t.last));
    // The row every line has ended by, and the one from which all go on: nothing is drawn between them.
    const a = ins ? Math.max(...ins) : 0;
    const b = outs ? Math.max(a + 1, Math.min(...outs)) : n - 1;
    if (ins) hold(t.in!, ins, 1, a);
    if (outs) hold(t.out!, outs, -1, b);
    for (let r = a; r < b; r++) ended.gaps.add(r);
  }
  return ended;
}
