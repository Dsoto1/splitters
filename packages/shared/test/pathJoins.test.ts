// Where drawn paths run into one another, and where one bends tighter than it is wide (pathJoins.ts), seen from above:
// a path that ended on another's side lay over it up to its middle, cut off square, its edge line across the other's
// lanes; the inside of a tight bend was drawn twice. (The trial of docs/design/2026-12-24-path-junctions.)
import { describe, expect, it, vi } from 'vitest';
import { bentRows, joinedPlan, onDrawnPath, pathDrawLevels, pathGeometry, pathJoins, pathRing, type MapPath, type RibbonPart, type RibbonPlan } from '../src/index.ts';

const path = (id: string, points: [number, number, number][], style: MapPath['style'], width: number): MapPath => ({ id, points, closed: false, uses: ['road'], width, style, lay: true }) as unknown as MapPath;

type Tri = readonly [number, number, number, number, number, number];
/** A ribbon's triangles as they are drawn: x and z of their corners. */
function triangles(plan: RibbonPlan): Tri[] {
  const out: Tri[] = [];
  for (let r = 0; r + 1 < plan.rows.length; r++) {
    if (plan.gaps?.has(r)) continue;
    const [a, b] = [plan.rows[r]!, plan.rows[r + 1]!];
    for (let c = 0; c + 2 < a.length; c += 2) out.push([a[c]!, a[c + 1]!, a[c + 2]!, a[c + 3]!, b[c + 2]!, b[c + 3]!], [a[c]!, a[c + 1]!, b[c + 2]!, b[c + 3]!, b[c]!, b[c + 1]!]);
  }
  return out;
}

/** The ground 45 m round, in squares of 10 cm (their middles a little off the round numbers paths lie on). */
const [SIZE, STEP] = [900, 0.1];
const middle = (i: number) => (i - SIZE / 2) * STEP + 0.0137;
/** How many of these triangles lie over each square (its middle right on the edge of two: both of them, or with `within` neither). */
function over(tris: readonly Tri[], within = 0): Uint8Array {
  const seen = new Uint8Array(SIZE * SIZE);
  const index = (v: number) => Math.min(SIZE - 1, Math.max(0, Math.round((v - 0.0137) / STEP + SIZE / 2)));
  for (const [ax, az, bx, bz, cx, cz] of tris) {
    const all = (bx - ax) * (cz - az) - (cx - ax) * (bz - az);
    if (Math.abs(all) < 1e-9) continue;
    for (let i = index(Math.min(ax, bx, cx)); i <= index(Math.max(ax, bx, cx)); i++)
      for (let k = index(Math.min(az, bz, cz)); k <= index(Math.max(az, bz, cz)); k++) {
        const [x, z] = [middle(i), middle(k)];
        const [p, q] = [((bx - ax) * (z - az) - (x - ax) * (bz - az)) / all, ((x - ax) * (cz - az) - (cx - ax) * (z - az)) / all];
        if (p >= within && q >= within && p + q <= 1 - within) seen[i * SIZE + k]!++;
      }
  }
  return seen;
}
/** How high a ribbon lies over the ground at each square (not a number where it doesn't). */
function heights(plan: RibbonPlan, lift: number): Float32Array {
  const out = new Float32Array(SIZE * SIZE).fill(NaN);
  const index = (v: number) => Math.min(SIZE - 1, Math.max(0, Math.round((v - 0.0137) / STEP + SIZE / 2)));
  for (let r = 0; r + 1 < plan.rows.length; r++) {
    if (plan.gaps?.has(r)) continue;
    const up = [plan.up?.[r] ?? 0, plan.up?.[r + 1] ?? 0] as const;
    const pair = { rows: [plan.rows[r]!, plan.rows[r + 1]!], s: [0, 1] };
    for (const [n, [ax, az, bx, bz, cx, cz]] of triangles(pair).entries()) {
      const all = (bx - ax) * (cz - az) - (cx - ax) * (bz - az);
      if (Math.abs(all) < 1e-9) continue;
      const at = n % 2 ? [up[0], up[1], up[1]] : [up[0], up[0], up[1]];
      for (let i = index(Math.min(ax, bx, cx)); i <= index(Math.max(ax, bx, cx)); i++)
        for (let k = index(Math.min(az, bz, cz)); k <= index(Math.max(az, bz, cz)); k++) {
          const [x, z] = [middle(i), middle(k)];
          const [p, q] = [((bx - ax) * (z - az) - (x - ax) * (bz - az)) / all, ((x - ax) * (cz - az) - (cx - ax) * (z - az)) / all];
          if (p >= 0 && q >= 0 && p + q <= 1) out[i * SIZE + k] = lift + at[0]! * (1 - p - q) + at[1]! * q + at[2]! * p;
        }
    }
  }
  return out;
}
/** How much ground (square metres) lies under more than one of these triangles. */
const twice = (tris: readonly Tri[]) => over(tris, 1e-4).reduce((sum, n) => sum + (n > 1 ? STEP * STEP : 0), 0);
/** The squares (a few of them) for which this holds. */
function where(seen: Uint8Array, wrong: (n: number, x: number, z: number) => boolean): string[] {
  const out: string[] = [];
  for (let i = 0; i < SIZE; i++) for (let k = 0; k < SIZE; k++) if (wrong(seen[i * SIZE + k]!, middle(i), middle(k))) out.push(`${middle(i).toFixed(2)}, ${middle(k).toFixed(2)}`);
  return out.length > 12 ? [`${out.length} squares`, ...out.slice(0, 12)] : out;
}

/** Rows straight across a path, one for each point of its line, each line held where it would run back: what a ribbon was made of before. */
function plain(p: MapPath, from: number, to: number, cols: number): RibbonPlan {
  const last: ([number, number] | null)[] = Array.from({ length: cols + 1 }, () => null);
  const ring = pathRing(pathGeometry(p));
  const rows = ring.map((q) =>
    last.flatMap((was, c) => {
      const off = from + ((to - from) * c) / cols;
      let [x, z] = [q.x + q.dz * off, q.z - q.dx * off];
      if (was && (x - was[0]) * q.dx + (z - was[1]) * q.dz < 0) [x, z] = was;
      last[c] = [x, z];
      return [x, z];
    }),
  );
  return { rows, s: ring.map((q) => q.s) };
}
/** A path's ribbon, or a line on it, as it is drawn on a map with these paths. */
function drawn(paths: readonly MapPath[], p: MapPath, part: RibbonPart = 'paving', side: 1 | -1 = 1): RibbonPlan {
  const half = p.width / 2;
  const [from, to, cols] = part === 'paving' ? [-half, half, Math.max(2, Math.ceil(p.width))] : part === 'middle' ? [-0.1, 0.1, 1] : side > 0 ? [half - 0.5, half - 0.3, 1] : [0.3 - half, 0.5 - half, 1];
  const bent = bentRows(p, from, to, cols);
  const levels = pathDrawLevels(paths);
  return joinedPlan(p, pathJoins(paths), (id) => levels.get(id)!.lift, bent ?? plain(p, from, to, cols), from, to, part, bent?.y).plan;
}
/** How much (degrees) a line of points turns at each of them; `then`: the way it goes on after the last. */
function turns(line: readonly (readonly [number, number])[], then?: number): number[] {
  const pts = line.filter((p, i) => !i || Math.hypot(p[0] - line[i - 1]![0], p[1] - line[i - 1]![1]) > 1e-6);
  const ways = pts.slice(1).map((p, i) => Math.atan2(p[1] - pts[i]![1], p[0] - pts[i]![0]));
  if (then !== undefined) ways.push(then);
  return ways.slice(1).map((w, i) => (Math.abs(Math.atan2(Math.sin(w - ways[i]!), Math.cos(w - ways[i]!))) * 180) / Math.PI);
}

/** A road along x, `wide` m, and a path `narrow` m wide that comes down to it from the north at an angle and ends `past` m past its edge. */
function mouth(degrees: number, wide: number, narrow: number, past: number, styles: [MapPath['style'], MapPath['style']] = ['asphalt', 'cobble']) {
  const a = (degrees * Math.PI) / 180;
  const way = [Math.cos(a), Math.sin(a)] as const;
  const at = (z: number): [number, number, number] => [(way[0] * z) / way[1], 0, z];
  const road = path('road', [[-40, 0, 0], [0, 0, 0], [40, 0, 0]], styles[0], wide);
  const end = path('end', [at(18), at(wide / 2 - past)], styles[1], narrow);
  /** How far a place is from the middle of the one that ends there. */
  const beside = (x: number, z: number) => Math.abs(x * way[1] - z * way[0]);
  return { road, end, beside, paths: [road, end] };
}

describe('a path that ends on the side of another', () => {
  // Square and slanting, narrower and wider than the road; ending a little inside it, at and past its middle, and short of it.
  const cases = [[90, 7, 3, 1], [90, 7, 7, 3.5], [60, 7, 5, 5], [40, 5, 3, 2.5], [28, 3, 3, 1.5], [90, 3, 5, 1.2], [75, 7, 4, -1.5]] as const;

  it.each(cases)('at %i degrees on a road %i m wide, itself %i m, its end %d m past the edge: it fills the way in to the edge, lies nowhere else on the road and nowhere twice', (degrees, wide, narrow, past) => {
    const { end, beside, paths } = mouth(degrees, wide, narrow, past);
    const seen = over(triangles(drawn(paths, end)));
    expect(where(seen, (n, x, z) => !n && z > wide / 2 && z < wide / 2 + 9 && beside(x, z) < narrow / 2 - 0.01), 'holes').toEqual([]);
    // (Along the edge its ribbon runs on 20 cm under the road's.)
    expect(where(seen, (n, _, z) => n > 0 && z < wide / 2 - 0.2), 'out on the road').toEqual([]);
    expect(twice(triangles(drawn(paths, end))), 'drawn twice').toBe(0);
  });

  it.each(cases)('at %i degrees on a road %i m wide, itself %i m, its end %d m past the edge: both its corners are rounded, and it comes level with the road', (degrees, wide, narrow, past) => {
    const { end, paths } = mouth(degrees, wide, narrow, past);
    const { rows, up } = drawn(paths, end);
    for (const c of [0, rows[0]!.length - 2]) {
      const line = rows.slice(0, -1).map((r) => [r[c]!, r[c + 1]!] as const);
      // It reaches the road's edge along that edge: turned by its whole angle, in small steps.
      const all = turns(line, line.at(-1)![0] > rows.at(-2)![rows[0]!.length / 2 & ~1]! ? 0 : Math.PI);
      expect(all.reduce((n, t) => n + t, 0), 'turned in all').toBeGreaterThan(Math.min(degrees, 180 - degrees) - 1);
      expect(Math.max(...all), 'at one point').toBeLessThan(45);
    }
    expect(up!.at(-2)).toBeCloseTo(-0.015, 9);
    expect(up!.at(-1)).toBeCloseTo(-0.03, 9);
    expect(rows.at(-1)!.filter((_, i) => i % 2).every((z) => Math.abs(z - (wide / 2 - 0.2)) < 1e-6)).toBe(true);
  });

  it('leaves the road as it was, and every path of the map at one height', () => {
    const { road, end, paths } = mouth(90, 7, 3, 1);
    expect(drawn(paths, end)).not.toEqual(drawn([end], end));
    expect(drawn(paths, road)).toEqual(drawn([road], road));
    for (const side of [1, -1] as const) expect(drawn(paths, road, 'edge', side)).toEqual(drawn([road], road, 'edge', side));
    // A chain of them, and one that crosses.
    const more = [...paths, path('third', [[14, 0, 12], [0, 0, 12]], 'cobble', 3), path('cross', [[-20, 0, 30], [-20, 0, -30]], 'asphalt', 7), path('beyond', [[60, 0, 60], [90, 0, 60]], 'cobble', 3)];
    expect([...pathDrawLevels(more).values()]).toEqual(more.map(() => ({ rank: 0, lift: 0.04 })));
    // Beside it, or down in a tunnel: they have nothing to do with one another. (A line drawn before the ground was moved lies on it all the same.)
    for (const other of [path('beside', [[-30, 0, 6], [0, 0, 5], [30, 0, 4.2]], 'cobble', 3), path('under', [[0, -6, 18], [0, -6, 1]], 'cobble', 3)]) expect(pathJoins([road, other]).mouths.size, other.id).toBe(0);
    expect(pathJoins([road, path('moved', [[0, 1.5, 18], [0, 1.5, 1]], 'cobble', 3)]).mouths.size).toBe(1);
  });

  it('is cut only where the other is whole: one that ends where that has its own mouth lies under it as it always did', () => {
    const { road, end } = mouth(90, 7, 7, 3.5, ['asphalt', 'asphalt']);
    const [near, further] = [6, 14].map((z) => path(`at ${z}`, [[20, 0, z], [2, 0, z]], 'cobble', 3)) as [MapPath, MapPath];
    const paths = [road, end, near, further];
    expect([...pathJoins(paths).mouths.keys()].sort()).toEqual([end.id, further.id].sort());
    expect(drawn(paths, near)).toEqual(drawn([near], near));
    expect(pathDrawLevels(paths).get(near.id)!.lift).toBeLessThan(pathDrawLevels(paths).get(end.id)!.lift);
    // (No hole between them: each place on its line, up to the street's middle, has one of them over it.)
    const seen = over(paths.flatMap((p) => triangles(drawn(paths, p))));
    expect(where(seen, (n, x, z) => !n && x > 0.1 && x < 19.9 && [6, 14].some((at) => Math.abs(z - at) < 1.45))).toEqual([]);
  });

  it('two streets: the edge line of the one that goes on opens there and goes round both corners into the other’s; the far side’s goes on', () => {
    const { road, end, beside, paths } = mouth(70, 7, 7, 3.5, ['asphalt', 'asphalt']);
    const edges = ([-1, 1] as const).map((side) => triangles(drawn(paths, road, 'edge', side)));
    const [far, near] = edges[0]!.some((t) => t[1] > 0) ? [1, 0] : [0, 1];
    expect(edges[far]).toEqual(triangles(drawn([road], road, 'edge', far ? 1 : -1)));
    // No paint across the way in, and none of its own on the road.
    const own = ([-1, 1] as const).flatMap((side) => triangles(drawn(paths, end, 'edge', side)));
    const paint = [...edges[near]!, ...own];
    expect(where(over(paint), (n, x, z) => n > 0 && z < 8 && beside(x, z) < 2.9)).toEqual([]);
    expect(Math.min(...own.flatMap((t) => [t[1], t[3], t[5]]))).toBeGreaterThan(3.5);
    // One line without a gap round each corner: from the road's straight part up the side of the other.
    for (const from of [-12, 12]) {
      const seen = new Set<Tri>();
      const next = paint.filter((t) => Math.abs(t[0] - from) < 1.2 && t[1] < 3.6);
      while (next.length) {
        const t = next.pop()!;
        if (seen.has(t)) continue;
        seen.add(t);
        for (const o of paint) if (!seen.has(o) && [0, 2, 4].some((i) => [0, 2, 4].some((k) => Math.hypot(t[i]! - o[k]!, t[i + 1]! - o[k + 1]!) < 0.01))) next.push(o);
      }
      expect([...seen].some((t) => t[1] > 12), `from ${from}`).toBe(true);
    }
    // Its own middle line ends 30 cm short of the road.
    expect(Math.min(...triangles(drawn(paths, end, 'middle')).flatMap((t) => [t[1], t[3], t[5]]))).toBeCloseTo(3.5 + 0.3 * Math.sin((70 * Math.PI) / 180), 1);
  });

  it('a closed road’s edge line opens for a street that comes in at its first point there, and goes on all the way round', () => {
    const ring = { ...path('ring', [[0, 0, 0], [30, 0, -12], [30, 0, -40], [-30, 0, -40], [-30, 0, -12]], 'asphalt', 7), closed: true };
    const street = path('street', [[0, 0, 30], [0, 0, 2]], 'asphalt', 7);
    const long = (plan: RibbonPlan) => plan.rows.slice(1).reduce((n, r, i) => n + (plan.gaps?.has(i) ? 0 : Math.hypot(r[0]! - plan.rows[i]![0]!, r[1]! - plan.rows[i]![1]!)), 0);
    for (const side of [1, -1] as const) {
      const [was, is] = [[ring], [ring, street]].map((paths) => long(drawn(paths, ring, 'edge', side))) as [number, number];
      // (On the street's side: less the way across its mouth, more its two corners.)
      expect(Math.abs(is - was), `${side}`).toBeLessThan(6);
    }
  });

  it('a short one from one road to the next has a mouth at each', () => {
    for (const gap of [1, 3, 5]) {
      const [low, high] = [path('low', [[-40, 0, 0], [40, 0, 0]], 'asphalt', 7), path('high', [[-40, 0, 3.5 + gap + 2.5], [40, 0, 3.5 + gap + 2.5]], 'concrete', 5)];
      const link = path('link', [[0, 0, 0], [0.5, 0, 6 + gap]], 'cobble', 3);
      const paths = [low, high, link];
      expect(pathJoins(paths).mouths.get('link')!.length, `${gap} m apart`).toBe(2);
      const seen = over(triangles(drawn(paths, link)));
      expect(where(seen, (n, x, z) => !n && Math.abs(x - (0.5 * z) / (6 + gap)) < 1.4 && z > 3.5 && z < 3.5 + gap), 'holes').toEqual([]);
      expect(where(seen, (n, _, z) => n > 0 && (z < 3.3 || z > 3.7 + gap)), 'out on a road').toEqual([]);
      expect(twice(triangles(drawn(paths, link))), 'drawn twice').toBe(0);
    }
  });

  it('at the outside of a tight bend it ends at that round edge', () => {
    const round = path('round', [[-28, 0, 7], [0, 0, 0], [-28, 0, -7]], 'cobble', 5);
    const end = path('end', [[24, 0, 1], [1, 0, 0]], 'brick', 4);
    const [low, high] = [round, end].map((p) => over(triangles(drawn([round, end], p)))) as [Uint8Array, Uint8Array];
    expect(where(high.map((n, i) => n + low[i]!), (n, x, z) => !n && x > -1 && x < 20 && Math.abs(z - (x - 1) / 23) < 1.9)).toEqual([]);
    // (20 cm of it under the other's edge, 7.5 m long there, and a little more where that edge is round between two of its points.)
    expect(low.reduce((sum, n, i) => sum + (n && high[i] ? STEP * STEP : 0), 0)).toBeLessThan(7.5 * 0.4);
  });

  it('never lies on the other at that one’s height (they would flicker): at the round outside of its bend, where that bends out into its way, or cuts it off to a short end beside it', () => {
    const loop = { ...path('loop', [[5.74, 0, 10.85], [-21.25, 0, -2.24], [-42.4, 0, 7.25], [-61.69, 0, -14.57]], 'brick', 7), closed: true };
    for (const paths of [
      [path('bend', [[-20, 0, 0], [0, 0, 0], [9, 0, 18]], 'concrete', 5), path('on its outside', [[24, 0, -8], [2, 0, -1]], 'concrete', 5)],
      [loop, path('wide', [[-0.24, 0, 6.69], [10.07, 0, 26.03]], 'gravel', 13)],
      [path('short', [[-2.29, 0, 18.68], [0.43, 0, 11.4], [4.23, 0, 2.09], [22.24, 0, -4.03]], 'dirt', 7), path('over it', [[33.9, 0, 3.47], [8.44, 0, 1.03], [-9.8, 0, -21.99]], 'gravel', 13)],
    ]) {
      const levels = pathDrawLevels(paths);
      const [a, b] = paths.map((p) => heights(drawn(paths, p), levels.get(p.id)!.lift)) as [Float32Array, Float32Array];
      expect(a.reduce((n, y, i) => n + (Math.abs(y - b[i]!) < 0.001 ? 1 : 0), 0), paths[1]!.id).toBe(0);
    }
  });

  it('lies well under another that comes in over it at the same place: right up to the road’s edge it showed through that one', () => {
    const paths = [path('road', [[-30, 0, 0], [30, 0, 0]], 'concrete', 5), path('walk', [[0, 0, -30], [0, 0, 30]], 'cobble', 3), path('drive', [[8, 0, 27], [3, 0, 12], [1, 0, 2]], 'concrete', 5)];
    const levels = pathDrawLevels(paths);
    const [road, walk, drive] = paths.map((p) => heights(drawn(paths, p), levels.get(p.id)!.lift)) as [Float32Array, Float32Array, Float32Array];
    const both = Array.from(walk, (y, i) => (Number.isNaN(road[i]!) ? drive[i]! - y : NaN)).filter((d) => !Number.isNaN(d));
    expect(both.length * STEP * STEP).toBeGreaterThan(8);
    expect(Math.min(...both)).toBeGreaterThan(0.009);
    // Both are still under the road at its edge, and over the ground.
    for (const y of [walk, drive]) expect(Math.min(...Array.from(y).filter((v) => !Number.isNaN(v)))).toBeGreaterThan(0.009);
    expect(Math.max(...Array.from(drive, (y, i) => y - road[i]!).filter((d) => !Number.isNaN(d)))).toBeLessThan(-0.014);
  });

  it('the ground’s own plants keep off its corners as they do off the paths: half a metre', () => {
    const { road, end, paths } = mouth(90, 7, 7, 3.5, ['asphalt', 'asphalt']);
    const seen = over(triangles(drawn(paths, end)));
    const on = onDrawnPath(paths)!;
    expect(where(seen, (n, x, z) => n > 0 && !on(x, z))).toEqual([]);
    // (The corner's curve comes 1.45 m out from where the two edges meet.)
    const [corner, out] = [3.5, Math.SQRT1_2];
    expect([1.4, 1.8, 2.1].map((d) => on(corner + d * out, corner + d * out))).toEqual([true, true, false]);
    // As it was on a map where they don't meet.
    expect(onDrawnPath([road, path('far', [[0, 0, 18], [0, 0, 9]], 'asphalt', 7)])!(corner + 1.4 * out, corner + 1.4 * out)).toBe(false);
  });

  it('where two cross, the one that isn’t the greater road opens into the other on both sides of it', () => {
    const [walk, road] = [path('walk', [[-15, 0, -20], [-2, 0, 0], [6, 0, 20]], 'cobble', 3), path('road', [[-30, 0, 0], [30, 0, 0]], 'concrete', 5)];
    for (const paths of [[walk, road], [road, walk]]) {
      const seen = over(triangles(drawn(paths, walk)));
      expect(where(seen, (n, _, z) => n > 0 && Math.abs(z) < 2.3)).toEqual([]);
      const { samples } = pathGeometry(walk);
      expect(where(seen, (n, x, z) => !n && Math.abs(z) > 2.5 && samples.some((q) => Math.hypot(q.x - x, q.z - z) < 1.4 && Math.abs(q.z) < 18))).toEqual([]);
      expect(drawn(paths, road)).toEqual(drawn([road], road));
    }
  });

  it('where two cross right on a line of the 4 m squares they are looked up by (a road drawn on the grid): joined too, whichever is first in the list', () => {
    const road = path('road', [[-30, 0, 0], [30, 0, 0]], 'concrete', 5);
    for (const [x, z] of [[0, 25], [-8, 15], [-7, 11], [-8, 27]] as const) {
      const walk = path('walk', [[x, 0, z], [x + 1, 0, -12]], 'cobble', 3);
      for (const paths of [[road, walk], [walk, road]]) expect(pathJoins(paths).mouths.get('walk')?.flat().map((m) => m.way), `${x}, ${z}`).toEqual([1, -1]);
    }
  });
});

describe('a path that bends tighter than it is wide', () => {
  const bend = (degrees: number, width: number) => {
    const a = (degrees * Math.PI) / 180;
    return path('bend', [[-28, 0, -10], [-14, 0, -10], [0, 0, -10], [Math.cos(a) * 14, 0, Math.sin(a) * 14 - 10], [Math.cos(a) * 28, 0, Math.sin(a) * 28 - 10]], 'dirt', width);
  };
  /** Its outside's points: the right edge's, as it turns left. */
  const outside = (plan: RibbonPlan) => plan.rows.map((r) => [r.at(-2)!, r.at(-1)!] as const);

  it.each([[100, 10], [120, 8], [140, 5], [155, 3]] as const)('at %i degrees, %i m wide: its arms meet along a line, nothing is drawn twice and the outside is round', (degrees, width) => {
    const p = bend(degrees, width);
    const [half, cols] = [width / 2, Math.ceil(width)];
    const [now, was] = [bentRows(p, -half, half, cols)!, plain(p, -half, half, cols)];
    expect(twice(triangles(now))).toBe(0);
    expect(twice(triangles(was))).toBeGreaterThan(0);
    // All of it within half its width of its line, and nothing further off (its outside goes round in straight pieces, a little within the true round).
    const line = pathRing(pathGeometry(p));
    const off = (x: number, z: number) => {
      let least = Infinity;
      for (let i = 0; i + 1 < line.length; i++) {
        const [a, b] = [line[i]!, line[i + 1]!];
        const [vx, vz] = [b.x - a.x, b.z - a.z];
        const t = Math.max(0, Math.min(1, ((x - a.x) * vx + (z - a.z) * vz) / (vx * vx + vz * vz)));
        least = Math.min(least, Math.hypot(a.x + vx * t - x, a.z + vz * t - z));
      }
      return least;
    };
    const near = (x: number, z: number) => Math.hypot(x, z + 10) < 12;
    expect(where(over(triangles(now)), (n, x, z) => near(x, z) && n > 0 !== off(x, z) < half && Math.abs(off(x, z) - half) > 0.05)).toEqual([]);
    expect(Math.max(...turns(outside(now)))).toBeLessThan(Math.min(20, Math.max(...turns(outside(was)))));
  });

  it('a closed one with its first point in such a bend: the same there', () => {
    const p = { ...path('closed', [[-20, 0, 0], [16, 0, 12], [20, 0, -12]], 'dirt', 7), closed: true };
    const now = bentRows(p, -3.5, 3.5, 7)!;
    const seen = over(triangles(now));
    // (A hair's breadth along the line its arms meet at, as that isn't quite straight.)
    expect(twice(triangles(now))).toBeLessThan(0.1);
    expect(twice(triangles(plain(p, -3.5, 3.5, 7)))).toBeGreaterThan(1);
    const { samples } = pathGeometry(p);
    expect(where(seen, (n, x, z) => !n && samples.some((q) => Math.hypot(q.x - x, q.z - z) < 3.2))).toEqual([]);
    expect(now.rows.at(-1)).toEqual(now.rows[0]);
  });

  it('is the very ribbon it was where it bends gently', () => {
    for (const p of [bend(30, 6), bend(60, 3), path('straight', [[0, 0, 0], [30, 0, 0]], 'dirt', 9)]) expect(bentRows(p, -p.width / 2, p.width / 2, 4)).toBeNull();
    const p = bend(60, 3);
    const rows = plain(p, -1.5, 1.5, 3);
    expect(joinedPlan(p, pathJoins([p]), () => 0.04, rows, -1.5, 1.5, 'paving').plan).toBe(rows);
  });
});

it('joins and bends are reckoned with sums, products and square roots alone: every browser has the same numbers (Math.tan and the like may differ in the last bit)', () => {
  const { paths } = mouth(60, 7, 5, 3);
  const all = [...paths, path('across', [[-20, 0, -15], [-16, 0, 15]], 'concrete', 5), path('sharp', [[30, 0, 20], [44, 0, 20], [30, 0, 24]], 'dirt', 6)];
  const asked = (['hypot', 'acos', 'asin', 'atan', 'atan2', 'sin', 'cos', 'tan', 'pow', 'exp', 'log'] as const).map((f) => vi.spyOn(Math, f));
  const made = all.map((p) => drawn(all, p));
  const calls = asked.map((f) => f.mock.calls.length);
  for (const f of asked) f.mockRestore();
  expect(made.map((m) => m.gaps?.size ?? 0)).toEqual([0, 1, 1, 0]);
  expect(calls).toEqual(asked.map(() => 0));
});
