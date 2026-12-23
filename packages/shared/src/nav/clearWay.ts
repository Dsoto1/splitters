/**
 * The way from one place to another that keeps out of circles on the ground (an enemy's mines), however large the
 * navmesh polygons they lie in (NavWorld.findPathClear, where closing whole polygons found none). Polygons are convex,
 * so inside one every straight line is walkable and only the circles are in the way: the search goes from edge to edge
 * by the parts of each edge that are outside them, and round a circle by points just outside it. What it can miss is a
 * gap between two circles, or a circle and a wall, less than about 0.3 m wide.
 */
import { hypot, type Vec3 } from '../math.ts';
import { Heap } from './corridors.ts';
import type { NavGraph } from './index.ts';

export interface Disc {
  pos: Vec3;
  r: number;
}
/** Points round each circle, and how far outside it they lie: the chords between two of them stay clear of it. */
const RING = 14;
const RING_OUT = 1.035;
/** Along an edge's free part: its ends, and a point at most every this many metres (near a circle; its middle elsewhere). */
const EDGE_STEP = 3;
const INSET = 0.02;
/** Room for the points of one step or one polygon's rings in a point's key. */
const KEYS = 65536;

/** The middle of each step between two polygons, by navmesh: worked out once each. */
const middles = new WeakMap<NavGraph, (Vec3[] | undefined)[]>();

/** Points of the way (start and end with it), or null when there is none. `closed`: flags of ground kept off; `near(d)`: the polygons a circle comes to; `quickFirst`: false only to test the quick walk against. */
export function clearWay(g: NavGraph, s: number, start: Vec3, t: number, end: Vec3, discs: readonly Disc[], closed: number, near: (d: Disc) => readonly number[], quickFirst = true): Vec3[] | null {
  if (s < 0 || t < 0 || s >= g.count || t >= g.count) return null;
  const by = new Map<number, Disc[]>();
  for (const d of discs) for (const i of near(d)) (by.get(i) ?? by.set(i, []).get(i)!).push(d);
  const none: Disc[] = [];
  const touched = new Uint8Array(g.count);
  for (const i of by.keys()) touched[i] = 1;
  const clear = (a: Vec3, b: Vec3, ds: readonly Disc[]): boolean => {
    const dx = b.x - a.x;
    const dz = b.z - a.z;
    const l2 = dx * dx + dz * dz || 1e-9;
    for (const d of ds) {
      const u = Math.max(0, Math.min(1, ((d.pos.x - a.x) * dx + (d.pos.z - a.z) * dz) / l2));
      // (A ladder or a drop counts at its foot, as the bots' own look does: brain.ts proxOn.)
      const y = Math.abs(b.y - a.y) > Math.max(2, Math.sqrt(l2)) ? Math.min(a.y, b.y) : a.y + (b.y - a.y) * u;
      if (Math.abs(y - d.pos.y) <= 1.5 && hypot(a.x + dx * u - d.pos.x, a.z + dz * u - d.pos.z) < d.r) return false;
    }
    return true;
  };
  const at = (k: number): Vec3 => ({ x: g.vxyz[k * 3]!, y: g.vxyz[k * 3 + 1]!, z: g.vxyz[k * 3 + 2]! });
  // Each step from one polygon to the next (link k): the points it can be taken at.
  const steps = new Map<number, Vec3[]>();
  let middle = middles.get(g)!;
  if (!middle) middles.set(g, (middle = new Array(g.links.length)));
  const stepPoints = (k: number, a: number, b: number): Vec3[] => {
    const da = touched[a] ? by.get(a) : undefined;
    const db = touched[b] ? by.get(b) : undefined;
    if (!da && !db && middle[k]) return middle[k]!;
    let out = steps.get(k);
    if (out) return out;
    out = [];
    if (da || db) steps.set(k, out);
    else middle[k] = out;
    const ds = da && db ? [...new Set([...da, ...db])] : (da ?? db ?? none);
    // (A link is taken at its start, and left at its end.)
    if (g.type[b] !== 0 || g.type[a] !== 0) {
      const p = at(g.type[b] !== 0 ? g.vstart[b]! : g.vstart[a]! + 1);
      if (clear(p, p, ds)) out.push(p);
      return out;
    }
    let u: Vec3 | null = null;
    let v: Vec3 | null = null;
    for (let i = g.vstart[a]!; i < g.vstart[a + 1]! && !v; i++) {
      const p = at(i);
      for (let j = g.vstart[b]!; j < g.vstart[b + 1]!; j++) {
        const q = at(j);
        if (hypot(p.x - q.x, p.z - q.z) > 0.01 || Math.abs(p.y - q.y) > 0.01) continue;
        if (u) v = p;
        else u = p;
        break;
      }
    }
    if (!u || !v) return out;
    const l = hypot(v.x - u.x, v.z - u.z);
    const on = (f: number): Vec3 => ({ x: u!.x + (v!.x - u!.x) * f, y: u!.y + (v!.y - u!.y) * f, z: u!.z + (v!.z - u!.z) * f });
    if (!ds.length || l < 0.05) {
      if (clear(on(0.5), on(0.5), ds)) out.push(on(0.5));
      return out;
    }
    // The parts of the edge outside every circle: right up to it (a narrow gap), and as far out as the points round it
    // lie (a line from one of those to a point right at the circle would cut into it).
    const e = Math.min(0.25, INSET / l);
    for (const wide of [1, RING_OUT]) {
      const cut: [number, number][] = [];
      for (const d of ds) {
        const r = d.r * wide;
        const f = ((d.pos.x - u.x) * (v.x - u.x) + (d.pos.z - u.z) * (v.z - u.z)) / (l * l);
        const off = hypot(u.x + (v.x - u.x) * f - d.pos.x, u.z + (v.z - u.z) * f - d.pos.z);
        if (off < r && Math.abs(u.y + (v.y - u.y) * Math.max(0, Math.min(1, f)) - d.pos.y) <= 1.5) cut.push([f - Math.sqrt(r * r - off * off) / l, f + Math.sqrt(r * r - off * off) / l]);
      }
      cut.sort((x, y) => x[0] - y[0]);
      let lo = 0;
      for (const [x, y] of [...cut, [1, 1] as [number, number]]) {
        const hi = Math.min(1, x);
        if (hi - lo > e * 2) {
          const n = wide > 1 ? Math.max(1, Math.ceil(((hi - lo) * l) / EDGE_STEP)) : 1;
          for (let k = 0; k <= n; k++) out.push(on(lo + e + ((hi - lo - e * 2) * k) / n));
        }
        lo = Math.max(lo, y);
      }
    }
    return out;
  };
  // The points round the circles that lie in polygon i.
  const rings = new Map<number, Vec3[]>();
  const ringPoints = (i: number, ds: readonly Disc[]): Vec3[] => {
    let out = rings.get(i);
    if (out) return out;
    rings.set(i, (out = []));
    if (g.type[i] !== 0) return out;
    for (const d of ds)
      for (let n = 0; n < RING; n++) {
        const a = (n * Math.PI * 2) / RING;
        const p = { x: d.pos.x + Math.sin(a) * d.r * RING_OUT, y: d.pos.y, z: d.pos.z + Math.cos(a) * d.r * RING_OUT };
        let sign = 0;
        let inside = true;
        for (let k = g.vstart[i]!; k < g.vstart[i + 1]! && inside; k++) {
          const q = at(k);
          const r = at(k + 1 < g.vstart[i + 1]! ? k + 1 : g.vstart[i]!);
          const side = Math.sign((r.x - q.x) * (p.z - q.z) - (r.z - q.z) * (p.x - q.x));
          if (side && sign && side !== sign) inside = false;
          if (side) sign = side;
        }
        if (inside && clear(p, p, ds)) out.push(p);
      }
    return out;
  };
  // One walk in two orders. `quick`: is there a way at all? No lengths, any order, and no points between two polygons no
  // circle comes to (they are only ticked off). Where there is none everything in reach is gone through, and by length
  // that took 10 to 30 ms on a big map. Else the shortest way. (A step without points counts as open to the quick one: it
  // may say yes where the other then finds none, never the other way round.)
  const walk = (quick: boolean): Vec3[] | null => {
    // Where it has got to: a point, and the polygon it goes on in.
    const pts: Vec3[] = [];
    const poly: number[] = [];
    const cost: number[] = [];
    const from: number[] = [];
    const done: boolean[] = [];
    const ids = new Map<number, number>();
    // (A polygon no circle comes to is one place, entered where it is cheapest: a plain table.)
    const first = new Int32Array(g.count).fill(-1);
    const heap = new Heap(quick ? 16 : 1024);
    const stack: number[] = [];
    const reach = (key: number, p: Vec3, i: number, a: number) => {
      const plain = i >= 0 && !touched[i];
      let n = plain ? first[i]! : (ids.get(key) ?? -1);
      if (n >= 0 && (quick || done[n])) return;
      const o = pts[a];
      const c = quick || !o ? 0 : cost[a]! + hypot(p.x - o.x, p.y - o.y, p.z - o.z);
      if (n < 0) {
        n = pts.length;
        if (plain) first[i] = n;
        else ids.set(key, n);
        pts.push(p);
        poly.push(i);
        cost.push(Infinity);
        from.push(-1);
        done.push(false);
      }
      if (c >= cost[n]!) return;
      cost[n] = c;
      from[n] = a;
      pts[n] = p;
      if (quick) stack.push(n);
      else heap.push(n, c + hypot(p.x - end.x, p.y - end.y, p.z - end.z));
    };
    reach(-1, start, s, -1);
    while (quick ? stack.length : heap.size) {
      const n = quick ? stack.pop()! : heap.pop();
      if (done[n]) continue;
      done[n] = true;
      const p = pts[n]!;
      const i = poly[n]!;
      if (i < 0) {
        const out: Vec3[] = [];
        for (let k = n; k >= 0; k = from[k]!) out.push(pts[k]!);
        return out.reverse();
      }
      const all = touched[i] ? by.get(i)! : none;
      // (Starting inside a circle: straight out of it.)
      const ds = n === 0 ? all.filter((d) => hypot(p.x - d.pos.x, p.z - d.pos.z) >= d.r) : all;
      if (i === t && (!ds.length || clear(p, end, ds))) {
        if (quick) return [end];
        reach(-2, end, -1, n);
      }
      for (let k = g.linkStart[i]!; k < g.linkStart[i + 1]!; k++) {
        const b = g.links[k]!;
        const f = g.flags[b]!;
        if (f === 0 || f & closed || (!touched[b] && first[b]! >= 0 && (quick || done[first[b]!]))) continue;
        if (quick && !touched[i] && !touched[b]) {
          reach(k * KEYS, p, b, n);
          continue;
        }
        const at2 = stepPoints(k, i, b);
        for (let j = 0; j < at2.length; j++) if (!ds.length || clear(p, at2[j]!, ds)) reach(k * KEYS + j, at2[j]!, b, n);
      }
      if (all.length) {
        const ring = ringPoints(i, all);
        for (let j = 0; j < ring.length; j++) if (!ds.length || clear(p, ring[j]!, ds)) reach((g.links.length + i) * KEYS + j, ring[j]!, i, n);
      }
    }
    return null;
  };
  return quickFirst && !walk(true) ? null : walk(false);
}
