// Where drawn paths run into one another, and where one bends tighter than it is wide (pathJoins.ts), seen from above:
// a path that ended on another's side lay over it up to its middle, cut off square, its edge line across the other's
// lanes; the inside of a tight bend was drawn twice (docs/design/2026-12-24-path-junctions).
import { describe, expect, it, vi } from 'vitest';
import { onDrawnPath, pathDrawLevels, pathGeometry, pathJoins, pathRibbon, pathRing, ribbonInputs, type MapPath, type RibbonPart, type RibbonPlan } from '../src/index.ts';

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
  const levels = pathDrawLevels(paths);
  return pathRibbon(p, pathJoins(paths), (id) => levels.get(id)!.lift, [], from, to, cols, part).plan;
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

  it('two streets that come in side by side share an opening: the edge line runs across neither', () => {
    const road = path('road', [[-40, 0, 0], [40, 0, 0]], 'asphalt', 8);
    // (Six metres wide with corners of three: the ways in are 12 m each, and share the four from 2 to 6.)
    const [one, two] = [path('one', [[0, 0, 30], [0, 0, 3]], 'asphalt', 6), path('two', [[8, 0, 3], [8, 0, 30]], 'asphalt', 6)];
    for (const paths of [[road, one, two], [two, one, road]]) {
      const edges = ([-1, 1] as const).flatMap((side) => triangles(drawn(paths, road, 'edge', side)));
      const line = over(edges);
      expect(where(line, (n, x, z) => n > 0 && z > 3.45 && z < 3.75 && x > -4.5 && x < 12.5)).toEqual([]);
      expect(where(line, (n, x, z) => !n && Math.abs(z - 3.6) < 0.05 && (x < -6.1 || x > 14.1) && Math.abs(x) < 39)).toEqual([]);
    }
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
    const [now, was] = [drawn([p], p), plain(p, -half, half, cols)];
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
    const now = drawn([p], p);
    const seen = over(triangles(now));
    // (A hair's breadth along the line its arms meet at, as that isn't quite straight.)
    expect(twice(triangles(now))).toBeLessThan(0.1);
    expect(twice(triangles(plain(p, -3.5, 3.5, 7)))).toBeGreaterThan(1);
    const { samples } = pathGeometry(p);
    expect(where(seen, (n, x, z) => !n && samples.some((q) => Math.hypot(q.x - x, q.z - z) < 3.2))).toEqual([]);
    expect(now.rows.at(-1)).toEqual(now.rows[0]);
  });

  it('is the very ribbon it was where it bends gently', () => {
    for (const p of [bend(30, 6), bend(60, 3), path('straight', [[0, 0, 0], [30, 0, 0]], 'dirt', 9)]) {
      const { rows, s, col, along, up, gaps } = drawn([p], p);
      expect({ rows, s }).toEqual(plain(p, -p.width / 2, p.width / 2, p.width));
      expect([col, along, up, gaps]).toEqual([undefined, undefined, undefined, undefined]);
    }
  });
});

/** A path `wide` m wide from a place out at an angle (degrees), its first point there. */
const ray = (id: string, degrees: number, style: MapPath['style'], wide: number, from: readonly [number, number] = [0, 0]): MapPath => {
  const [dx, dz] = [Math.cos((degrees * Math.PI) / 180), Math.sin((degrees * Math.PI) / 180)];
  return path(id, [0, 11, 24].map((by) => [from[0] + dx * by, 0, from[1] + dz * by]), style, wide);
};
const backwards = (p: MapPath): MapPath => ({ ...p, points: p.points.slice().reverse() });
/** The rows two paths drawn as one share, each from its left edge to its right. */
const seams = (paths: readonly MapPath[]) => [...pathJoins(paths).lines.values()].flatMap((l) => l.seams.map((m) => [l.at(m.s, -l.half), l.at(m.s, l.half)] as const));
/** How far a place is from the line between two others. */
function off([a, b]: readonly [{ x: number; z: number }, { x: number; z: number }], x: number, z: number): number {
  const [vx, vz] = [b.x - a.x, b.z - a.z];
  const t = Math.max(0, Math.min(1, ((x - a.x) * vx + (z - a.z) * vz) / (vx * vx + vz * vz || 1)));
  return Math.hypot(a.x + vx * t - x, a.z + vz * t - z);
}
/** The ground these paths' ribbons lie on, how much of it (m²) under more than one, and where two lie at all but one height (they would flicker): not by the row two share, where the one goes down under the other. */
function together(paths: readonly MapPath[]): { any: Uint8Array; more: number; flicker: string[] } {
  const levels = pathDrawLevels(paths);
  const all = paths.map((p) => heights(drawn(paths, p), levels.get(p.id)!.lift));
  const any = Uint8Array.from({ length: SIZE * SIZE }, (_, i) => all.reduce((n, h) => n + (Number.isNaN(h[i]!) ? 0 : 1), 0));
  // (Of those seen: the two highest.)
  const close = Uint8Array.from(any, (n, i) => {
    const [a, b] = n > 1 ? all.map((h) => h[i]!).filter((y) => !Number.isNaN(y)).sort((a, b) => b - a) : [];
    return a !== undefined && a - b! < 0.011 ? 1 : 0;
  });
  const rows = seams(paths);
  return { any, more: any.reduce((sum, n) => sum + (n > 1 ? STEP * STEP : 0), 0), flicker: where(close, (n, x, z) => n > 0 && !rows.some((r) => off(r, x, z) < 0.1)) };
}
/** Squares of ground covered with the one list of paths and not with the other. */
const other = (a: Uint8Array, b: Uint8Array) => a.reduce((n, v, i) => n + (v > 0 !== b[i]! > 0 ? 1 : 0), 0);
/** The last row of a line or a ribbon by where the paths meet: its middle, its two ends, and how far along it is. */
const inner = (plan: RibbonPlan) => {
  const of = (r: number) => {
    const row = plan.rows[r]!;
    return { at: [(row[0]! + row.at(-2)!) / 2, (row[1]! + row.at(-1)!) / 2] as const, ends: [[row[0]!, row[1]!], [row.at(-2)!, row.at(-1)!]] as const, s: plan.s[r]! };
  };
  const [a, b] = [of(0), of(plan.rows.length - 1)];
  return Math.hypot(...a.at) < Math.hypot(...b.at) ? a : b;
};
const between = (a: readonly number[], b: readonly number[]) => Math.hypot(a[0]! - b[0]!, a[1]! - b[1]!);

describe('a path that comes near another beside its own mouth in it', () => {
  it.each([
    [[[-8, 0, 1], [-3.5, 0, 5], [3.5, 0, 5], [8, 0, 1]]],
    [[[-7, 0, 3], [-1.5, 0, 5.5], [1.5, 0, 5.5], [7, 0, 3]]],
  ] as [number, number, number][][][])('a lay-by: one that leaves a road’s side and comes back to it a few metres on goes round on its far side', (points) => {
    const paths = [path('road', [[-40, 0, 0], [40, 0, 0]], 'asphalt', 7), path('bay', points, 'concrete', 4)];
    expect(pathJoins(paths).mouths.get('bay')!.length).toBe(2);
    const { any, flicker } = together(paths);
    const line = pathGeometry(paths[1]!).samples;
    expect([flicker, where(any, (n, x, z) => !n && z > 3.5 && line.some((q) => Math.hypot(q.x - x, q.z - z) < 1.9))]).toEqual([[], []]);
  });

  it.each([
    ['a wide one’s side lies a little over the road’s on its way there', [path('road', [[-40, 0, 0], [40, 0, 0]], 'asphalt', 6), path('wide', [[-22.5, 0, 17.5], [-14.5, 0, 9.2], [-4, 0, 9.2], [9, 0, 0]], 'dirt', 13)]],
    ['one comes in at a flat angle, its long side under one that ends beside it', [path('on', [[2, 0, -5], [-6, 0, -3], [-25, 0, -4]], 'cobble', 5), path('flat', [[-5, 0, 21], [-8, 0, 7], [2, 0, -6]], 'dirt', 4), path('beside', [[-2, 0, 18], [2, 0, -5]], 'brick', 4), path('by', [[5, 0, 3], [-5, 0, 20]], 'gravel', 3)]],
  ])('%s: never at one height (they would flicker)', (_, paths) => {
    // (A few of those squares of 10 cm, where one goes down through the other to the road's edge.)
    for (const list of [paths, paths.slice().reverse(), paths.map(backwards)]) expect(together(list).flicker.length).toBeLessThan(8);
  });
});

describe('two paths that end by one another', () => {
  // Straight on, a bend, a corner, nearly back: the turn from the one to the other.
  const turned = [0, 20, 45, 90, 110, 130, 148] as const;
  const streets = (turn: number) => [ray('a', 180, 'asphalt', 7), ray('b', turn, 'asphalt', 7)] as const;

  it.each(turned)('two streets that turn by %i degrees are one street that bends there: no hole in it, nothing of it twice, its outside round', (turn) => {
    const paths = streets(turn);
    const { any, more, flicker } = together(paths);
    expect(paths.map((p) => pathDrawLevels(paths).get(p.id)!.rank)).toEqual([0, 0]);
    expect(flicker).toEqual([]);
    // (The one goes on 20 cm under the other's end.)
    expect(more).toBeLessThan(0.21 * Math.hypot(seams(paths)[0]![0].x - seams(paths)[0]![1].x, seams(paths)[0]![0].z - seams(paths)[0]![1].z));
    const [a, b] = paths.map((p) => drawn(paths, p)) as [RibbonPlan, RibbonPlan];
    // From far along the one to far along the other: what was the left of a is the right of b.
    const rows = [...a.rows.slice(1).reverse(), ...b.rows.slice(1).map((r) => [r.at(-2)!, r.at(-1)!, ...r.slice(2, -2), r[0]!, r[1]!])];
    const line = rows.map((r) => [(r[0]! + r.at(-2)!) / 2, (r[1]! + r.at(-1)!) / 2] as const);
    const by = (x: number, z: number) => Math.min(...line.slice(1).map((q, i) => { const p = line[i]!; const [vx, vz] = [q[0] - p[0], q[1] - p[1]]; const t = Math.max(0, Math.min(1, ((x - p[0]) * vx + (z - p[1]) * vz) / (vx * vx + vz * vz || 1))); return Math.hypot(p[0] + vx * t - x, p[1] + vz * t - z); }));
    if (turn < 120) expect(where(any, (n, x, z) => Math.hypot(x, z) < 12 && (n > 0) !== by(x, z) < 3.5 && Math.abs(by(x, z) - 3.5) > 0.06)).toEqual([]);
    const [one, two] = [rows.map((r) => [r[0]!, r[1]!] as const), rows.map((r) => [r.at(-2)!, r.at(-1)!] as const)];
    expect(Math.max(...turns(turn ? (Math.max(...turns(one)) < Math.max(...turns(two)) ? one : two) : one))).toBeLessThan(13);
  });

  it.each(turned)('… its edge lines and the line along its middle go round (%i degrees), the dashes and the paving in step', (turn) => {
    for (const paths of [streets(turn), [backwards(streets(turn)[0]), streets(turn)[1]] as const, [streets(turn)[0], backwards(streets(turn)[1])] as const]) {
      const [a, b] = paths;
      const [p, q] = [a, b].map((o) => inner(drawn(paths, o, 'middle'))) as [ReturnType<typeof inner>, ReturnType<typeof inner>];
      expect(between(p.at, q.at)).toBeLessThan(0.001);
      expect(Math.abs(p.s - q.s)).toBeLessThan(1e-6);
      // An edge line of the one ends right where one of the other's begins, 40 cm in from the paving's edge.
      const ends = [a, b].map((o) => ([1, -1] as const).map((side) => inner(drawn(paths, o, 'edge', side)).at)) as [(readonly [number, number])[], (readonly [number, number])[]];
      for (const e of ends[0]) expect(Math.min(...ends[1].map((o) => between(e, o)))).toBeLessThan(0.001);
      // (Round a corner tighter than it is wide the inside ones end further out, where they meet one another.)
      for (const e of ends.flat()) expect(turn < 120 ? Math.abs(between(e, p.at) - 3.1) : 3.1 - between(e, p.at)).toBeLessThan(0.01);
      // The paving's pattern: as far along and as far across on both, at each point of the row they share.
      const [f, g] = [a, b].map((o) => { const plan = drawn(paths, o); const r = plan.s.findIndex((s) => Math.abs(s - p.s) < 1e-6); return plan.rows[r]!.flatMap((x, i, row) => (i % 2 ? [] : [{ x, z: row[i + 1]!, along: plan.along?.[r]?.[i / 2] ?? plan.s[r]!, col: plan.col?.[r]?.[i / 2] ?? i / 2 }])); }) as { x: number; z: number; along: number; col: number }[][];
      for (const c of f!) {
        const same = g!.reduce((m, o) => (Math.hypot(o.x - c.x, o.z - c.z) < Math.hypot(m.x - c.x, m.z - c.z) ? o : m));
        expect([same.x - c.x, same.z - c.z, same.along - c.along, same.col - c.col].map((v) => Math.abs(v) < 1e-6)).toEqual([true, true, true, true]);
      }
    }
  });

  it('the same whichever is first in the list and whichever way each was drawn', () => {
    for (const turn of [30, 90, 140]) {
      const [a, b] = streets(turn);
      const was = together([a, b]).any;
      for (const paths of [[b, a], [backwards(a), b], [a, backwards(b)], [backwards(b), backwards(a)]]) {
        const now = together(paths);
        expect([other(was, now.any), now.flicker]).toEqual([0, []]);
      }
    }
  });

  it('a narrower one of its kind widens to the wider on the way into the bend, its paving not stretched', () => {
    for (const turn of [0, 60, 90]) {
      const paths = [ray('wide', 180, 'asphalt', 7), ray('narrow', turn, 'asphalt', 5)] as const;
      const { flicker, more } = together(paths);
      expect(flicker).toEqual([]);
      expect(more).toBeLessThan(1.7);
      const [wide, narrow] = paths.map((p) => inner(drawn(paths, p, 'paving'))) as [ReturnType<typeof inner>, ReturnType<typeof inner>];
      for (const e of [wide, narrow]) expect(between(e.ends[0]!, e.ends[1]!)).toBeCloseTo(7, 1);
      const { rows, col } = drawn(paths, paths[1]);
      rows.forEach((row, r) => {
        const wide = between([row[0]!, row[1]!], [row.at(-2)!, row.at(-1)!]);
        // (A column is a metre of it.)
        if (turn < 90) expect(Math.abs((col?.[r]?.at(-1) ?? 5) - (col?.[r]?.[0] ?? 0))).toBeCloseTo(wide, 5);
      });
      // Little by little: no step in its side.
      const side = rows.map((r) => [r[0]!, r[1]!] as const);
      expect(Math.max(...turns(side))).toBeLessThan(25);
      expect(between([rows.at(-1)![0]!, rows.at(-1)![1]!], [rows.at(-1)!.at(-2)!, rows.at(-1)!.at(-1)!])).toBeCloseTo(5, 5);
    }
  });

  it('a walk that ends by a street’s end ends on its side: the street runs straight on as far as the walk is wide, no corner of the ground open between them', () => {
    const paths = [ray('street', 180, 'asphalt', 7), ray('walk', 90, 'cobble', 3)];
    for (const list of [paths, paths.slice().reverse(), paths.map(backwards)]) {
      const [street, walk] = ['street', 'walk'].map((id) => list.find((p) => p.id === id)!) as [MapPath, MapPath];
      expect(together(list).flicker).toEqual([]);
      const [road, side] = [over(triangles(drawn(list, street))), over(triangles(drawn(list, walk)))];
      expect(where(road, (n, x, z) => (x < 1.5 && x > -10 && Math.abs(z) < 3.49 ? !n : n > 0 && x > 1.6))).toEqual([]);
      expect(where(side, (n, x, z) => (z > 3.5 && z < 12 && Math.abs(x) < 1.49 ? !n : n > 0 && z < 3.29))).toEqual([]);
    }
  });

  it('one of another kind that goes straight on from a street’s end begins at it, all across', () => {
    const paths = [ray('street', 180, 'asphalt', 7), ray('drive', 12, 'concrete', 5)];
    const { any, more, flicker } = together(paths);
    expect([flicker, more < 1.7]).toEqual([[], true]);
    const [street, drive] = paths.map((p) => inner(drawn(paths, p, 'paving'))) as [ReturnType<typeof inner>, ReturnType<typeof inner>];
    for (const e of street.ends) expect(Math.min(...drive.ends.map((o) => between(e, o)))).toBeLessThan(0.35);
    expect(where(any, (n, x, z) => !n && Math.abs(z) < 3.2 && Math.abs(x) < 1)).toEqual([]);
  });

  it('three and four streets that end at one point: the two that run most nearly straight on are one, the others open into its side', () => {
    const all = [ray('a', 180, 'asphalt', 7), ray('b', 85, 'asphalt', 7), ray('c', 3, 'asphalt', 7), ray('d', -100, 'asphalt', 7)];
    for (const paths of [all.slice(0, 3), [all[1]!, all[2]!, all[0]!], [backwards(all[2]!), all[1]!, backwards(all[0]!)], all, all.slice().reverse()]) {
      const { mouths } = pathJoins(paths);
      expect(paths.map((p) => `${p.id}${mouths.get(p.id)?.flat().length ?? 0}`).sort().join(' ')).toBe(paths.length > 3 ? 'a0 b1 c0 d1' : 'a0 b1 c0');
      const { any, flicker } = together(paths);
      expect(flicker).toEqual([]);
      expect(paths.map((p) => pathDrawLevels(paths).get(p.id)!.rank)).toEqual(paths.map(() => 0));
      const lines = paths.map((p) => pathGeometry(p).samples);
      expect(where(any, (n, x, z) => !n && Math.hypot(x, z) < 14 && lines.some((l) => l.some((q) => Math.hypot(q.x - x, q.z - z) < 3.3)))).toEqual([]);
      // Their edge lines open on both sides, and each other's lines never run over them.
      const lined = paths.flatMap((p) => ([1, -1] as const).map((side) => triangles(drawn(paths, p, 'edge', side))));
      expect(where(over(lined.flat()), (n, x, z) => n > 0 && Math.abs(z) < 2.4 && Math.abs(x) < 2.4)).toEqual([]);
    }
    // Which two are one where all turn alike goes by the list; there is no hole and no flicker with any.
    const three = [180, 60, -60].map((turn, i) => ray(`${i}`, turn, 'cobble', 4));
    for (const paths of [three, [three[1]!, three[2]!, three[0]!], [three[2]!, three[0]!, three[1]!]]) {
      const { any, flicker } = together(paths);
      expect(flicker).toEqual([]);
      const lines = paths.map((p) => pathGeometry(p).samples);
      expect(where(any, (n, x, z) => !n && Math.hypot(x, z) < 10 && lines.some((l) => l.some((q) => Math.hypot(q.x - x, q.z - z) < 1.5)))).toEqual([]);
    }
  });

  it('an end a hair further off than its reach stays as it was: half its own width, at least a metre, from the other’s end or its side', () => {
    const far = (paths: readonly MapPath[]) => {
      for (const p of paths) expect(drawn(paths, p)).toEqual(drawn([p], p));
      expect(pathJoins(paths).mouths.size + pathJoins(paths).lines.size).toBe(0);
    };
    for (const [wide, reach] of [[7, 3.5], [3, 1.5], [1.5, 1]] as const) {
      const facing = (gap: number) => [ray('a', 180, 'dirt', wide), ray('b', 0, 'dirt', wide, [gap, 0])];
      expect(pathJoins(facing(reach - 0.001)).lines.size).toBe(2);
      far(facing(reach + 0.01));
      const beside = (gap: number) => [path('road', [[-20, 0, 0], [20, 0, 0]], 'concrete', 6), ray('b', 90, 'dirt', wide, [0, 3 + gap])];
      expect(pathJoins(beside(reach - 0.001)).mouths.size).toBe(1);
      far(beside(reach + 0.01));
    }
    // And one well over the other (a bridge's road and the one under it).
    const [a, b] = [ray('a', 180, 'dirt', 7), ray('b', 0, 'dirt', 7)];
    const over = { ...b, points: b.points.map(([x, , z]) => [x, 2.1, z]) } as MapPath;
    expect(pathJoins([a, over]).lines.size).toBe(0);
    expect(pathJoins([a, { ...b, points: b.points.map(([x, , z]) => [x, 1.9, z]) } as MapPath]).lines.size).toBe(2);
  });

  it('one that goes on into another at its one end still runs on to the road it ends a little short of at its other', () => {
    const paths = [path('a', [[-28, 0, 4], [0, 0, 0]], 'dirt', 5), path('b', [[0, 0, 0], [12, 0, 1], [24, 0, 0]], 'dirt', 5), path('across', [[29, 0, -20], [29, 0, 20]], 'concrete', 6)];
    for (const list of [paths, paths.map(backwards)]) {
      expect([pathJoins(list).lines.size, pathJoins(list).mouths.size]).toEqual([2, 1]);
      const { any, flicker } = together(list);
      expect([flicker, where(any, (n, x, z) => !n && x > 20 && x < 32 && Math.abs(z) < 2)]).toEqual([[], []]);
    }
  });

  it('two that are too short for a bend as wide as they are stay as they were', () => {
    const paths = [path('a', [[-10, 0, 0], [0, 0, 0]], 'dirt', 12), path('b', [[3, 0, 4], [-6, 0, 5]], 'dirt', 10)];
    for (const p of paths) expect(drawn(paths, p)).toEqual(drawn([p], p));
  });

  it('its own two ends: a path that comes back to where it began goes round there', () => {
    const p = path('round', [[0, 0, 0], [14, 0, 8], [18, 0, -8], [2, 0, -16], [-10, 0, -9], [-1, 0, 1]], 'dirt', 3);
    const { any, more, flicker } = together([p]);
    expect([more < 0.8, flicker]).toEqual([true, []]);
    // (Between its two ends.)
    expect(where(any, (n, x, z) => !n && Math.hypot(x + 0.5, z - 0.5) < 1)).toEqual([]);
    expect(twice(triangles(drawn([p], p)))).toBeLessThan(0.9);
  });

  it('the ground’s own plants keep off the bend, and grow up to it on its outside', () => {
    const paths = streets(110);
    const on = onDrawnPath(paths)!;
    const { any } = together(paths);
    expect(where(any, (n, x, z) => n > 0 && !on(x, z))).toEqual([]);
    // (The two lines' corner lies at the paving's outer edge: a round of bare ground 4 m out from there was kept free.)
    const out = [Math.cos((-35 * Math.PI) / 180), Math.sin((-35 * Math.PI) / 180)] as const;
    expect([1, 3].map((d) => on(out[0] * d, out[1] * d))).toEqual([false, false]);
  });
});

describe('what is kept of a map’s joins from one edit to the next', () => {
  /** Every path's ribbons, and what they are made from (ribbonInputs), by its id. */
  const all = (paths: readonly MapPath[]) => {
    const [joins, levels] = [pathJoins(paths), pathDrawLevels(paths)];
    const lift = (id: string) => levels.get(id)!.lift;
    const parts = (p: MapPath): [RibbonPart, number, number, number][] => [['paving', -p.width / 2, p.width / 2, 3], ['edge', p.width / 2 - 0.5, p.width / 2 - 0.3, 1], ['edge', 0.3 - p.width / 2, 0.5 - p.width / 2, 1], ['middle', -0.1, 0.1, 1]];
    return new Map(paths.map((p) => [p.id, { from: ribbonInputs(p, joins, lift), drawn: parts(p).map(([part, from, to, cols]) => pathRibbon(p, joins, lift, [], from, to, cols, part)) }]));
  };

  it('is never out of date: after any edits every ribbon is as it is worked out from nothing, and one made from the same things as before the edit is the same', () => {
    // (The same numbers each time.)
    let last = 29;
    const some = (n: number) => ((last = (last * 48271) % 2147483647) / 2147483647) * n;
    const pick = <T>(l: readonly T[]): T => l[Math.floor(some(l.length))]!;
    let paths: readonly MapPath[] = [
      path('street', [[-40, 0, 0], [0, 0, 3], [40, 0, 0]], 'asphalt', 8),
      path('side', [[10, 0, 5], [12, 0, 30]], 'asphalt', 6),
      path('walk', [[-20, 0, 30], [-20, 0, 4]], 'cobble', 3),
      path('across', [[-30, 0, 20], [0, 0, 18], [30, 0, 22]], 'cobble', 2),
      path('one', [[-40, 0, -20], [0, 0, -18]], 'dirt', 3),
      path('two', [[0, 0, -18], [24, 0, -36]], 'dirt', 5),
      path('three', [[-40, 0, -20], [-46, 0, -36]], 'dirt', 3),
      path('by', [[42, 0, 2], [44, 0, 20]], 'cobble', 3),
      path('planks', [[-30, 0, -30], [-10, 0, -30]], 'planks', 3),
    ];
    const lists = [paths];
    let was = all(paths);
    let kept = 0;
    for (let k = 0; k < 90; k++) {
      const p = pick(paths);
      const how = some(1);
      const put = (q: Partial<MapPath>) => paths.map((o) => (o === p ? { ...o, ...q } : o));
      const near = pick([pick(paths).points[0]!, pick(paths).points.at(-1)!, pick(p.points)]);
      const next =
        !k ? [...paths].reverse()
        : how < 0.6 ? put({ points: p.points.map((q, i) => (i === (how < 0.3 ? 0 : p.points.length - 1) ? [near[0] + some(8) - 4, q[1], near[2] + some(8) - 4] : q)) })
        : how < 0.7 ? put({ width: pick([2, 4, 7]) })
        : how < 0.8 ? put({ style: pick(['asphalt', 'planks', 'dirt'] as const) })
        : how < 0.9 ? [p, ...paths.filter((o) => o !== p)]
        : pick(lists);
      const now = all(next);
      expect(now, `edit ${k}`).toEqual(new Map([...all(structuredClone([...next]))].map(([id, o]) => [id, { from: now.get(id)!.from, drawn: o.drawn }])));
      for (const [id, { from, drawn }] of now) {
        const before = was.get(id)!;
        if (from.length !== before.from.length || from.some((v, i) => v !== before.from[i])) continue;
        kept++;
        expect(drawn, `edit ${k}: ${id}`).toEqual(before.drawn);
      }
      [paths, was] = [next, now];
      lists.push(next);
    }
    // (Of nine paths, most of them each time.)
    expect(kept).toBeGreaterThan(90 * 5);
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
