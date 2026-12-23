// Walks and roads end at the floor they run in under (docs/LOOK.md, "No flicker: walks and roads"): what lies inside a floor
// isn't drawn, and nothing opens between what is left.
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { NullEngine } from '@babylonjs/core/Engines/nullEngine';
import { Scene } from '@babylonjs/core/scene';
import type { Mesh } from '@babylonjs/core/Meshes/mesh';
import { applyBrush, buildMapGeometry, loadMap, newMapDocument, newTerrain, type MapDocument, type MapPath, type WorldBox } from '@tiletrigger/shared';
import { MapStyler } from '../src/mapMeshes.ts';
import { buildPathMeshes } from '../src/pathMeshes.ts';
import { buildRoadMeshes } from '../src/roadMeshes.ts';
import { FloorsOverWalks, type RibbonMesh } from '../src/underFloors.ts';

type V = [number, number, number];
/** A flat walk 4 m wide from x -8 to 8 (as roadMeshes.ts lays one: a square a metre, two triangles each), its height by place. */
function walk(y: (x: number, z: number) => number = () => 0): RibbonMesh {
  const r: RibbonMesh = { positions: [], normals: [], uvs: [], indices: [] };
  for (let i = 0; i < 16; i++) {
    const base = r.positions.length / 3;
    for (const x of [i - 8, i - 7]) for (let c = 0; c <= 4; c++) {
      r.positions.push(x, y(x, 2 - c), 2 - c);
      r.normals.push(0, 1, 0);
      r.uvs.push(c, x + 8);
    }
    for (let c = 0; c < 4; c++) r.indices.push(base + c, base + c + 1, base + c + 6, base + c, base + c + 6, base + c + 5);
  }
  return r;
}
const floor = (min: V, max: V, more: Partial<WorldBox> = {}): WorldBox => ({ min, max, kind: 'floor', sourceId: 'f', ...more });

const corners = (r: RibbonMesh): [V, V, V][] => {
  const at = (i: number): V => [r.positions[i * 3]!, r.positions[i * 3 + 1]!, r.positions[i * 3 + 2]!];
  return Array.from({ length: r.indices.length / 3 }, (_, t) => [at(r.indices[t * 3]!), at(r.indices[t * 3 + 1]!), at(r.indices[t * 3 + 2]!)]);
};
/** Its area seen from above, each triangle's with its sign: one laid over another, or wound the wrong way, doesn't add up. */
const area = (r: RibbonMesh): number => corners(r).reduce((sum, [a, b, c]) => sum + ((b[0] - a[0]) * (c[2] - a[2]) - (b[2] - a[2]) * (c[0] - a[0])) / 2, 0);
/** How long its outline is: the edges only one of its triangles has. (A seam between two, or a corner on another's edge, adds to it.) */
function outline(r: RibbonMesh): number {
  const edges = new Map<string, { n: number; long: number }>();
  for (const t of corners(r)) for (let k = 0; k < 3; k++) {
    const [a, b] = [t[k]!, t[(k + 1) % 3]!];
    const id = [a.map(Math.fround).join(), b.map(Math.fround).join()].sort().join('|');
    edges.set(id, { n: (edges.get(id)?.n ?? 0) + 1, long: Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]) });
  }
  return [...edges.values()].reduce((sum, e) => sum + (e.n % 2 ? e.long : 0), 0);
}
/** The least a place of it is outside of a box seen from above (its middle and corners). */
const nearest = (r: RibbonMesh, b: WorldBox): number =>
  Math.min(...corners(r).flatMap((t) => [[0, 1, 2].map((k) => (t[0][k]! + t[1][k]! + t[2][k]!) / 3), ...t]).map((p) => {
    const [x, z] = [p[0]! - (b.min[0] + b.max[0]) / 2, p[2]! - (b.min[2] + b.max[2]) / 2];
    const [c, s] = [Math.cos(b.yaw ?? 0), Math.sin(b.yaw ?? 0)];
    return Math.max(Math.abs(x * c - z * s) - (b.max[0] - b.min[0]) / 2, Math.abs(x * s + z * c) - (b.max[2] - b.min[2]) / 2);
  }));

describe('a walk that runs in under a floor', () => {
  it('ends at its edge: across it, cut short, on one side, at a corner', () => {
    const whole = walk();
    expect([area(whole), outline(whole)]).toEqual([64, 40]);
    for (const [what, b, gone, round] of [
      ['a floor across it', floor([2.3, -0.2, -5], [4.55, 0.05, 5]), 2.25 * 4, 2 * (10.3 + 4) + 2 * (3.45 + 4)],
      ['one it stops in', floor([6.7, -0.2, -9], [12, 0.01, 9]), 1.3 * 4, 2 * (14.7 + 4)],
      ['one along its side', floor([-3.4, -0.1, 0.6], [2.2, 0.1, 7]), 5.6 * 1.4, 40 + 2 * 1.4],
      ['one inside it', floor([-0.35, -0.1, -0.85], [1.4, 0.15, 0.95]), 1.75 * 1.8, 40 + 2 * (1.75 + 1.8)],
      ['a grain of one', floor([0.21, -0.1, 0.33], [0.24, 0.02, 0.35]), 0.03 * 0.02, 40 + 0.1],
    ] as const) {
      const r = new FloorsOverWalks([b]).cut(whole);
      expect(area(r), what).toBeCloseTo(64 - gone, 3);
      expect(nearest(r, b), `${what}: nothing of it inside`).toBeGreaterThan(-1e-4);
      expect(outline(r), `${what}: no seam`).toBeCloseTo(round, 3);
    }
  });

  it('whichever way the floor is turned, and with several of them side by side or crossing', () => {
    const whole = walk();
    for (const yaw of [0.1, 0.5, Math.PI / 4, 1.1, 2.7, -0.35]) {
      const b = floor([-1.5, -0.1, -0.75], [1.5, 0.03, 0.75], { yaw });
      const r = new FloorsOverWalks([b]).cut(whole);
      expect(area(r), `turned by ${yaw}`).toBeCloseTo(64 - 4.5, 3);
      expect(nearest(r, b)).toBeGreaterThan(-1e-4);
      expect(outline(r), `turned by ${yaw}: no seam`).toBeCloseTo(40 + 9, 3);
    }
    const three = [floor([-5, -0.2, -3], [-1.7, 0.05, 0.3]), floor([-1.7, -0.2, -3], [2.6, 0.08, 0.3]), floor([-3.1, -0.2, 0.3], [0.9, 0.05, 3])];
    for (const list of [three, [...three].reverse(), [...three, floor([-3.3, -0.1, -1], [1.2, 0.06, 1.1])]]) {
      const r = new FloorsOverWalks(list).cut(whole);
      const gone = 7.6 * 2.3 + 4 * 1.7 + (list.length > 3 ? (1.2 + 3.3 - 4) * 0.8 : 0);
      expect(area(r), `${list.length} floors`).toBeCloseTo(64 - gone, 3);
      for (const b of list) expect(nearest(r, b)).toBeGreaterThan(-1e-4);
    }
    const turned = [0.2, 0.9, 1.7].map((yaw, i) => floor([-2 + i, -0.1, -0.5], [1 + i, 0.05, 0.5], { yaw }));
    const r = new FloorsOverWalks(turned).cut(whole);
    for (const b of turned) expect(nearest(r, b)).toBeGreaterThan(-1e-4);
    // (No seam: what is left has one outline round it and one round the hole, no longer than the three floors' own.)
    expect(outline(r)).toBeLessThan(40 + 3 * 8);
  });

  it('goes on where it comes out through the floor, and what is left keeps its texture and its slope', () => {
    // It climbs 1 cm a metre and comes out of a floor 2 cm high at x 2.
    const up = walk((x) => x / 100);
    const r = new FloorsOverWalks([floor([-6, -0.5, -4], [6, 0.02, 4])]).cut(up);
    expect(area(r)).toBeCloseTo(4 * (2 + 6), 1);
    expect(Math.min(...corners(r).flat().filter((p) => p[0] > -5.9).map((p) => p[0]))).toBeCloseTo(2, 1);
    for (let i = 0; i < r.positions.length / 3; i++) {
      expect(r.positions[i * 3 + 1]!).toBeCloseTo(r.positions[i * 3]! / 100, 4);
      expect([r.uvs[i * 2]!, r.uvs[i * 2 + 1]!, ...r.normals.slice(i * 3, i * 3 + 3)].map((v, k) => v - [2 - r.positions[i * 3 + 2]!, r.positions[i * 3]! + 8, 0, 1, 0][k]!).every((v) => Math.abs(v) < 1e-4)).toBe(true);
    }
    // Paint 2 cm over its road goes where the road does: on, over a floor 1 cm higher than the paint's road.
    const paint = walk(() => 0.02);
    const low = new FloorsOverWalks([floor([0, -0.5, -4], [4, 0.01, 4])]);
    expect(low.cut(paint)).toBe(paint);
    expect(area(low.cut(paint, 0.02))).toBeCloseTo(64 - 16, 3);
  });

  it('leaves no hair of itself where it only comes up to a floor\'s top', () => {
    // A ridge along its middle, down 2 cm a metre to both sides: under a floor as high as the ridge, then 1 cm lower.
    const ridge = walk((x) => -0.02 * Math.abs(x));
    const under = (top: number) => area(new FloorsOverWalks([floor([-3, -0.2, -4], [3, top, 4])]).cut(ridge));
    expect(under(0)).toBeCloseTo(64 - 6 * 4, 5);
    expect(under(-0.01)).toBeCloseTo(64 - 5 * 4, 1);
  });

  it('is the very same where nothing covers it: a floor under it or level with it, one well over it, a wall, what may go or can be seen through', () => {
    const whole = walk();
    const over = (max: number, more: Partial<WorldBox> = {}, min = -0.2) => new FloorsOverWalks([floor([-3, min, -1], [3, max, 1], more)]).cut(whole);
    for (const b of [over(-0.03), over(0), over(0.25), over(3), over(0.18, {}, 0.1), over(0.05, { kind: 'prop' }), over(0.05, { kind: 'barrier' }), over(0.05, { lattice: true }), over(0.05, { bodyOnly: true }), over(0.05, { breakWall: 2 }), over(0.05, { pitch: 0.1 })]) expect(b).toBe(whole);
    expect(new FloorsOverWalks([floor([-20, -1, -30], [20, 0.1, -2])]).cut(whole)).toBe(whole);
    // One that hovers a little over it covers it all the same.
    expect(area(over(0.1, {}, 0.03))).toBeCloseTo(64 - 12, 3);
  });
});

/** Square metres of the drawn ribbons (their triangles' middles) that lie in one of these boxes, at most 13 cm under its top (a kerb's road: 19). */
function buried(meshes: readonly Mesh[], boxes: readonly WorldBox[]): number {
  let sum = 0;
  for (const m of meshes) {
    const [p, i] = [m.getVerticesData('position') ?? [], m.getIndices() ?? []];
    for (const t of corners({ positions: [...p], normals: [], uvs: [], indices: [...i] })) {
      const [x, y, z] = [0, 1, 2].map((k) => (t[0][k]! + t[1][k]! + t[2][k]!) / 3) as V;
      const under = boxes.some((b) => {
        if (b.kind === 'prop' || b.kind === 'barrier' || b.pitch || b.roll || b.max[1] < y + 0.001 || b.max[1] > y + 0.13 || b.min[1] > y) return false;
        const [dx, dz] = [x - (b.min[0] + b.max[0]) / 2, z - (b.min[2] + b.max[2]) / 2];
        const [c, s] = [Math.cos(b.yaw ?? 0), Math.sin(b.yaw ?? 0)];
        return Math.abs(dx * c - dz * s) < (b.max[0] - b.min[0]) / 2 && Math.abs(dx * s + dz * c) < (b.max[2] - b.min[2]) / 2;
      });
      if (under) sum += Math.abs((t[1][0] - t[0][0]) * (t[2][2] - t[0][2]) - (t[2][0] - t[0][0]) * (t[1][2] - t[0][2])) / 2;
    }
  }
  return sum;
}

describe('the walks and roads of a match', () => {
  const path = (id: string, points: V[], style: MapPath['style'], width: number, uses: MapPath['uses'] = ['road']): MapPath =>
    ({ id, points, closed: false, uses, width, style, layIntoTerrain: true, speed: 1, race: null }) as unknown as MapPath;
  const lay = (doc: MapDocument, boxes: readonly WorldBox[] | null): Mesh[] => {
    const scene = new Scene(new NullEngine());
    const floors = boxes ? new FloorsOverWalks(boxes) : undefined;
    const styler = new MapStyler(scene);
    return [...buildRoadMeshes(scene, doc, styler, 'r', { arches: false, floors }), ...buildPathMeshes(scene, doc, doc.terrain, styler, 'p', undefined, floors)];
  };

  it('a walk, a road with its lines and a race track with its kerbs end at the floors on uneven ground', () => {
    let terrain = newTerrain(80, 2);
    for (let i = 0; i < 12; i++) terrain = applyBrush(terrain, { brush: i % 2 ? 'raise' : 'lower', x: Math.sin(i * 2.4) * 25, z: Math.cos(i * 1.7) * 25, radius: 7, strength: 0.12 });
    const doc: MapDocument = { ...newMapDocument('Ends'), terrain, paths: [path('walk', [[-30, 0, 6], [0, 0, 2], [30, 0, 9]], 'cobble', 3), path('road', [[-30, 0, -8], [30, 0, -12]], 'asphalt', 7), path('race', [[-30, 0, 22], [0, 0, 26], [30, 0, 22]], 'asphalt', 8, ['road', 'race'])] };
    const boxes = [floor([-6, -3, -30], [3, 0.12, 40]), floor([12, -3, -20], [20, 0.1, 30], { yaw: 0.3 })];
    const [before, after] = [lay(doc, null), lay(doc, boxes)];
    expect(buried(before, boxes)).toBeGreaterThan(20);
    expect(buried(after, boxes)).toBeLessThan(0.01);
    // Nothing else goes: the rest is what it was.
    const all = (list: Mesh[]) => list.reduce((sum, m) => sum + m.getTotalIndices(), 0);
    expect(all(after)).toBeGreaterThan(all(before) / 2);
  });

  it('a kerb goes on over a slab that covers only the road beneath it', () => {
    const doc: MapDocument = { ...newMapDocument('Kerb'), terrain: newTerrain(80, 2), paths: [path('race', [[-30, 0, 0], [30, 0, 0]], 'asphalt', 8, ['road', 'race'])] };
    const [before, after] = [lay(doc, null), lay(doc, [floor([-5, -1, 3], [5, 0.07, 6])])];
    const triangles = (list: Mesh[], name: string) => corners({ positions: [...(list.find((m) => m.name === name)!.getVerticesData('position') ?? [])], normals: [], uvs: [], indices: [...(list.find((m) => m.name === name)!.getIndices() ?? [])] });
    for (const m of before.filter((q) => q.name.includes('curb'))) expect(triangles(after, m.name), m.name).toEqual(triangles(before, m.name));
    // (The road's own edge, 4 cm over the ground, does end at the slab, and its white line with it.)
    for (const name of ['r_surface', 'r_edge_l']) expect(triangles(after, name), name).not.toEqual(triangles(before, name));
  });

  it('on Backwoods, whose porch stands in a trail', () => {
    const loaded = loadMap(readFileSync(new URL('../../../maps/backwoods.json', import.meta.url), 'utf8'));
    if (!loaded.ok) throw new Error('backwoods');
    const boxes = buildMapGeometry(loaded.map);
    expect(buried(lay(loaded.map, null), boxes)).toBeGreaterThan(3);
    expect(buried(lay(loaded.map, boxes), boxes)).toBeLessThan(0.01);
  });
});
