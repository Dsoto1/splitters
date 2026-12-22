// A walk on uneven ground (St. Jasper's, 2026-12-22): between its points the ground folds along its own grid, and came up
// through the walk. ribbonTriangles cuts the triangles it bends under along those folds, and leaves every other as it was.
import { describe, expect, it } from 'vitest';
import { newTerrain, terrainHeightAt, type TerrainData } from '@tiletrigger/shared';
import { FOLD_BEND, ribbonTriangles, type RibbonRows, type RibbonTriangles } from '../src/ribbonTriangles.ts';

const LIFT = 0.03;
/** Uneven ground: `up(column, row)` in centimetres at each corner of a 60 m grid of 2.5 m cells. */
const ground = (up: (c: number, r: number) => number): TerrainData => {
  const t = newTerrain(60, 2.5);
  return { ...t, heights: t.heights.map((_, i) => Math.round(up(i % t.cols, Math.floor(i / t.cols)))) };
};
const rough = (seed: number) => ground((c, r) => 60 * Math.sin(c * 1.7 + seed) + 50 * Math.cos(r * 2.1 - seed) + 30 * Math.sin((c + r) * 0.9));

/** A walk `width` wide along a curve, its points on the ground as pathStrip puts them. */
function walk(t: TerrainData, width: number, curve: (k: number) => [number, number], n: number, cols = Math.max(2, Math.ceil(width))): RibbonRows {
  const rows: number[][] = [];
  const s: number[] = [];
  let far = 0;
  for (let k = 0; k <= n; k++) {
    const [x, z] = curve(k / n);
    const [ax, az] = curve(Math.max(0, k / n - 1e-4));
    const [bx, bz] = curve(Math.min(1, k / n + 1e-4));
    const long = Math.hypot(bx - ax, bz - az);
    const [dx, dz] = [(bx - ax) / long, (bz - az) / long];
    const row: number[] = [];
    for (let c = 0; c <= cols; c++) {
      const off = -width / 2 + (width * c) / cols;
      const [px, pz] = [x + dz * off, z - dx * off];
      row.push(px, terrainHeightAt(t, px, pz)! + LIFT, pz);
    }
    if (k) far += Math.hypot(x - curve((k - 1) / n)[0], z - curve((k - 1) / n)[1]);
    rows.push(row);
    s.push(far);
  }
  return { rows, s };
}
const bend = (k: number): [number, number] => [-22 + 44 * k, 12 * Math.sin(k * 5)];
const ring = (k: number): [number, number] => [15 * Math.cos(k * Math.PI * 2), 15 * Math.sin(k * Math.PI * 2)];

/** Its triangles' corners as points, those with no area left out. */
const triangles = (r: RibbonTriangles): [number, number, number][][] => {
  const out: [number, number, number][][] = [];
  for (let i = 0; i < r.indices.length; i += 3) {
    const t = [0, 1, 2].map((k) => r.positions.slice(r.indices[i + k]! * 3, r.indices[i + k]! * 3 + 3) as [number, number, number]);
    if (area(t) > 1e-9) out.push(t);
  }
  return out;
};
const area = ([a, b, c]: [number, number, number][]): number => Math.abs((b![0] - a![0]) * (c![2] - a![2]) - (c![0] - a![0]) * (b![2] - a![2])) / 2;
/** How far the ground stands over (or, `under`, how far below its lift) the ribbon at places all over it. */
function off(t: TerrainData, r: RibbonTriangles): { through: number; most: number } {
  let through = 0;
  let most = 0;
  for (const [a, b, c] of triangles(r) as [[number, number, number], [number, number, number], [number, number, number]][])
    for (let i = 0; i <= 6; i++)
      for (let j = 0; i + j <= 6; j++) {
        const [u, v] = [i / 6, j / 6];
        const at = (k: 0 | 1 | 2) => a[k] + (b[k] - a[k]) * u + (c[k] - a[k]) * v;
        const h = terrainHeightAt(t, at(0), at(2))!;
        through = Math.max(through, h - at(1));
        most = Math.max(most, Math.abs(h + LIFT - at(1)));
      }
  return { through, most };
}
/** How long its outline is: the edges an odd number of its triangles have. (A seam between two of them, or one lying over another, adds to it.) */
function outline(r: RibbonTriangles): number {
  const at = (i: number) => r.positions.slice(i * 3, i * 3 + 3).map((v) => Math.round(v * 1e5)).join(',');
  const edges = new Map<string, { n: number; long: number }>();
  for (let i = 0; i < r.indices.length; i += 3)
    for (let k = 0; k < 3; k++) {
      const [a, b] = [r.indices[i + k]!, r.indices[i + ((k + 1) % 3)]!];
      if (at(a) === at(b)) continue;
      const id = [at(a), at(b)].sort().join('|');
      const e = edges.get(id) ?? { n: 0, long: Math.hypot(r.positions[a * 3]! - r.positions[b * 3]!, r.positions[a * 3 + 2]! - r.positions[b * 3 + 2]!) };
      edges.set(id, { ...e, n: e.n + 1 });
    }
  return [...edges.values()].reduce((sum, e) => sum + (e.n % 2 ? e.long : 0), 0);
}

describe('a ribbon on the ground', () => {
  it('follows the ground between its points: none of it comes through, and its corners meet', () => {
    for (const [name, t, road] of [
      ['a bend', rough(1), walk(rough(1), 4, bend, 40)],
      ['a wide road', rough(2), walk(rough(2), 7, bend, 24, 3)],
      ['a narrow line of paint', rough(3), walk(rough(3), 0.2, bend, 40, 1)],
      ['a closed walk', rough(4), walk(rough(4), 3, ring, 60)],
      ['a walk along the folds themselves', rough(7), walk(rough(7), 5, (k) => [-22.5 + 45 * k, 0], 18, 2)],
    ] as const) {
      const plain = ribbonTriangles(road);
      const laid = ribbonTriangles(road, undefined, undefined, { terrain: t, lift: LIFT });
      expect(off(t, plain).through, `${name}: the ground came through it`).toBeGreaterThan(0.05);
      const now = off(t, laid);
      expect(now.through, `${name}: the ground through it now`).toBe(0);
      expect(now.most, `${name}: how far from its lift`).toBeLessThan(FOLD_BEND * 2);
      expect(outline(laid), `${name}: its outline, with no seam inside it`).toBeCloseTo(outline(plain), 4);
      // The same ribbon seen from above: no hole, nothing twice.
      const sum = (r: RibbonTriangles) => triangles(r).reduce((n, x) => n + area(x), 0);
      expect(sum(laid), `${name}: its area`).toBeCloseTo(sum(plain), 4);
    }
  });

  it('leaves no seam however near its points and edges run to the folds', () => {
    // (St. Jasper's has a walk with points 0.4 mm from the ground's own corners.)
    const t = rough(5);
    for (const beside of [0, 1e-2, 4e-4, 1e-5, 1e-6, 1e-7])
      for (const slant of [0, 1e-2, -1e-3, 3e-4, -1e-5, 1e-6])
        for (const [width, n, cols] of [
          [4, 45, 4],
          [5, 18, 4],
        ] as const) {
          const road = walk(t, width, (k) => [-22.5 + 45 * k + beside, 2.5 + beside + slant * (k - 0.4)], n, cols);
          const laid = ribbonTriangles(road, undefined, undefined, { terrain: t, lift: LIFT });
          expect(outline(laid), `${beside} m beside a fold, ${slant} m across it, ${width} m wide`).toBeCloseTo(outline(ribbonTriangles(road)), 3);
        }
  });

  it('is the ribbon it always was on even ground, on a slope, and with no ground', () => {
    for (const t of [ground(() => 0), ground((c, r) => 8 * c - 5 * r)]) {
      const road = walk(t, 4, bend, 40);
      expect(ribbonTriangles(road, undefined, undefined, { terrain: t, lift: LIFT })).toEqual(ribbonTriangles(road));
    }
    const road = walk(rough(1), 4, bend, 40);
    expect(ribbonTriangles(road, undefined, undefined, null)).toEqual(ribbonTriangles(road));
  });

  it('cuts only where the ground bends: a walk over one bump keeps its other triangles', () => {
    const t = ground((c, r) => (c === 12 && r === 12 ? 40 : 0));
    const road = walk(t, 4, (k) => [-25 + 50 * k, 0], 50);
    const plain = ribbonTriangles(road).indices.length / 3;
    const laid = ribbonTriangles(road, undefined, undefined, { terrain: t, lift: LIFT }).indices.length / 3;
    expect(laid).toBeGreaterThan(plain);
    expect(laid).toBeLessThan(plain * 1.4);
  });

  it('keeps its texture where it was, and its gaps (dashes, curb stripes)', () => {
    const t = rough(5);
    const road = walk(t, 4, (k) => [-22 + 44 * k, 3], 44);
    const uv = (c: number, s: number): [number, number] => [c, s];
    const laid = ribbonTriangles(road, uv, undefined, { terrain: t, lift: LIFT });
    // This walk is straight: a corner's texture place is where it is, along it and across it.
    for (let i = 0; i < laid.uvs.length / 2; i++) {
      expect(laid.uvs[i * 2]!).toBeCloseTo(3 - laid.positions[i * 3 + 2]! + 2, 5);
      expect(laid.uvs[i * 2 + 1]!).toBeCloseTo(laid.positions[i * 3]! + 22, 5);
    }
    const dashes = (s: number) => Math.floor(s / 3) % 2 === 0;
    const sum = (r: RibbonTriangles) => triangles(r).reduce((n, x) => n + area(x), 0);
    expect(sum(ribbonTriangles(road, uv, dashes, { terrain: t, lift: LIFT }))).toBeCloseTo(sum(ribbonTriangles(road, uv, dashes)), 4);
  });

  it('leaves a road in a tunnel under the ground, and one past the map’s ground, alone', () => {
    const t = rough(6);
    const road = walk(t, 4, bend, 40);
    const deep = { rows: road.rows.map((row) => row.map((v, i) => (i % 3 === 1 ? v - 6 : v))), s: road.s };
    expect(ribbonTriangles(deep, undefined, undefined, { terrain: t, lift: LIFT })).toEqual(ribbonTriangles(deep));
    const away = { rows: road.rows.map((row) => row.map((v, i) => (i % 3 === 0 ? v + 500 : v))), s: road.s };
    expect(ribbonTriangles(away, undefined, undefined, { terrain: t, lift: LIFT })).toEqual(ribbonTriangles(away));
  });
});
