// A walk's sides go down to the grass (src/pathSkirt.ts): lying in the grass one looked in under its edge, 4 cm over the ground.
import { afterAll, describe, expect, it } from 'vitest';
import { NullEngine } from '@babylonjs/core/Engines/nullEngine';
import { Scene } from '@babylonjs/core/scene';
import type { Mesh } from '@babylonjs/core/Meshes/mesh';
import { applyBrush, newMapDocument, newTerrain, terrainHeightAt, type MapDocument, type MapPath, type TerrainData } from '@tiletrigger/shared';
import { MapStyler } from '../src/mapMeshes.ts';
import { lyingTriangles } from '../src/pathSkirt.ts';
import { buildPathMeshes, movePathMeshes } from '../src/pathMeshes.ts';

const scene = new Scene(new NullEngine());
afterAll(() => scene.dispose());
const walk = (id: string, points: MapPath['points'], style: MapPath['style'], width: number): MapPath =>
  ({ id, points, closed: false, uses: ['road'], width, style, layIntoTerrain: false, speed: 1, race: null }) as unknown as MapPath;
/** Uneven ground, and a hill one of the walks climbs. */
const ground = (() => {
  let t = newTerrain(80, 2);
  for (const [x, z, radius, strength] of [[-20, -8, 7, 0.4], [-12, 6, 9, 0.3], [18, 0, 16, 5]] as const) t = applyBrush(t, { brush: 'raise', x, z, radius, strength });
  return t;
})();
const doc = (style: MapPath['style'] = 'dirt'): MapDocument => ({ ...newMapDocument('Sides'), terrain: ground, paths: [walk('level', [[-30, 0, -8], [-4, 0, 6]], style, 5), walk('hill', [[2, 0, -3], [30, 0, 4]], style, 2.4)] });
const build = (d: MapDocument, t: TerrainData = ground): Mesh[] => buildPathMeshes(scene, d, t, new MapStyler(scene), 'p');

/** Whether somebody `out` of a side, `up` m over the ground there, looking level at it sees the walk's side (its outer face, as the graphics card asks). */
function seesSide(m: Mesh, t: TerrainData, at: { x: number; z: number }, out: { x: number; z: number }, up: number): boolean {
  const [p, idx] = [m.getVerticesData('position')!, m.getIndices()!];
  const from = [at.x + out.x, terrainHeightAt(t, at.x, at.z)! + up, at.z + out.z];
  for (let i = 0; i < idx.length; i += 3) {
    const [a, b, c] = [0, 1, 2].map((k) => [0, 1, 2].map((j) => p[idx[i + k]! * 3 + j]! - from[j]!)) as [number[], number[], number[]];
    // (The ray starts at 0 and runs along -out: its share of each corner by the three signed volumes.)
    const d = [-out.x, 0, -out.z];
    const vol = (u: number[], v: number[]) => d[0]! * (u[1]! * v[2]! - u[2]! * v[1]!) + d[1]! * (u[2]! * v[0]! - u[0]! * v[2]!) + d[2]! * (u[0]! * v[1]! - u[1]! * v[0]!);
    const [w0, w1, w2] = [vol(b, c), vol(c, a), vol(a, b)];
    const s = w0 + w1 + w2;
    // Up-facing triangles go round one way (roadMeshes.ts `upward`): seen from their front, all three are of one sign.
    if (s > 1e-12 && w0 >= -1e-12 && w1 >= -1e-12 && w2 >= -1e-12) {
      const far = (w0 * (a[0]! * d[0]! + a[2]! * d[2]!) + w1 * (b[0]! * d[0]! + b[2]! * d[2]!) + w2 * (c[0]! * d[0]! + c[2]! * d[2]!)) / s;
      if (far > 0 && far < 1.5) return true;
    }
  }
  return false;
}

/** The share of places along both sides of the walk where one sees its side 1 and 3 cm over the grass. */
function shut(m: Mesh, t: TerrainData, w: MapPath): number {
  const [[ax, , az], [bx, , bz]] = [w.points[0]!, w.points[1]!] as [number[], number[]];
  const long = Math.hypot(bx! - ax!, bz! - az!);
  const n = { x: -(bz! - az!) / long, z: (bx! - ax!) / long };
  let [all, seen] = [0, 0];
  for (let u = 0.03; u < 0.98; u += 0.031)
    for (const side of [-1, 1])
      for (const up of [0.01, 0.03]) {
        const out = { x: n.x * side, z: n.z * side };
        const at = { x: ax! + (bx! - ax!) * u + (out.x * w.width) / 2, z: az! + (bz! - az!) * u + (out.z * w.width) / 2 };
        all++;
        if (seesSide(m, t, at, out, up)) seen++;
      }
  return seen / all;
}

describe("a walk's sides", () => {
  it('go down to the grass on level ground, over bumps and up a hill: nobody looks in under it', () => {
    const d = doc();
    const made = build(d);
    d.paths!.forEach((w, i) => expect(shut(made[i]!, ground, w), w.id).toBe(1));
  });

  it('go along when the ground under it is moved', () => {
    const d = doc();
    const made = build(d);
    const now = applyBrush(ground, { brush: 'raise', x: -16, z: 0, radius: 10, strength: 1 });
    movePathMeshes(made, now, () => true);
    expect(shut(made[0]!, now, d.paths![0]!)).toBe(1);
  });

  it('a boardwalk stands over the ground and has none', () => {
    const d = doc('planks');
    expect(shut(build(d)[0]!, ground, d.paths![0]!)).toBe(0);
  });

  it('are in its own mesh, and nothing of it lies outside where it lay', () => {
    const [made] = build(doc());
    const [p, n] = [made!.getVerticesData('position')!, made!.getVerticesData('normal')!];
    const over = Array.from({ length: p.length / 3 }, (_, v) => p[v * 3 + 1]! - terrainHeightAt(ground, p[v * 3]!, p[v * 3 + 2]!)!);
    expect(Math.min(...over)).toBeCloseTo(-0.004, 5);
    expect(Math.max(...over)).toBeCloseTo(0.04, 5);
    // (Lit as its top is, so there is no dark line along it either.)
    for (let v = 0; v < over.length; v++) expect(n[v * 3 + 1]!).toBeGreaterThan(0.9);
    expect(buildPathMeshes(scene, doc(), ground, new MapStyler(scene), 'q')).toHaveLength(2);
  });

  it("don't count when paths are put together into one draw: as many lie as a boardwalk there has", () => {
    const [with_, without] = [doc(), doc('planks')].map((d) => build(d).map((m) => lyingTriangles(m.getVerticesData('position')!, m.getIndices()!)));
    expect(with_).toEqual(without);
    expect(build(doc())[0]!.getTotalIndices() / 3).toBeGreaterThan(with_![0]!);
  });

  it("carry the paving's picture on down, not one drawn-out row of it", () => {
    const [m] = build(doc());
    const [p, uv, idx] = [m!.getVerticesData('position')!, m!.getVerticesData('uv')!, m!.getIndices()!];
    let sides = 0;
    for (let i = 0; i < idx.length; i++) {
      const [a, b] = [idx[i]!, idx[i % 3 === 2 ? i - 2 : i + 1]!];
      if (p[a * 3] !== p[b * 3] || p[a * 3 + 2] !== p[b * 3 + 2] || p[a * 3 + 1] === p[b * 3 + 1]) continue;
      sides++;
      // Three centimetres of it for each one down (4 m of dirt a repeat).
      const down = Math.abs(p[a * 3 + 1]! - p[b * 3 + 1]!);
      expect((Math.hypot(uv[a * 2]! - uv[b * 2]!, uv[a * 2 + 1]! - uv[b * 2 + 1]!) * 4) / down).toBeCloseTo(3, 0);
    }
    expect(sides).toBeGreaterThan(20);
  });
});
