// Drawn paths that run into one another (shared pathJoins.ts), on uneven ground: the one that ends comes level with the
// other's edge and hides under it there, the ground comes through neither, and moved with the ground they are the very
// meshes building them on it makes. (The trial of docs/design/2026-12-24-path-junctions; the shapes: shared's pathJoins.test.ts.)
import { describe, expect, it } from 'vitest';
import { NullEngine } from '@babylonjs/core/Engines/nullEngine';
import { Scene } from '@babylonjs/core/scene';
import type { Mesh } from '@babylonjs/core/Meshes/mesh';
import { PATH_LOOKS, coreMaterials, newMapDocument, newTerrain, pathGeometry, pathJoins, terrainHeightAt, type MapDocument, type MapPath, type TerrainData } from '@tiletrigger/shared';
import { MapStyler } from '../src/mapMeshes.ts';
import { buildPathMeshes, mergePathMeshes, movePathMeshes } from '../src/pathMeshes.ts';
import { buildRoadMeshes } from '../src/roadMeshes.ts';

const path = (id: string, points: [number, number][], style: MapPath['style'], width: number): MapPath => ({ id, points: points.map(([x, z]) => [x, 0, z]), closed: false, uses: ['road'], width, style, lay: false }) as unknown as MapPath;

/** A street with a second one, a drive and a walk that end on it, a drive across it, a walk ending on the drive, one walk far from all of them; and two streets that end by one another with a lane that goes on from the second. */
const PATHS = [
  path('street', [[-50, 0], [0, 3], [50, 0]], 'asphalt', 7),
  path('second', [[-20, 45], [-18, 2]], 'asphalt', 7),
  path('drive', [[8, -40], [5, 1]], 'concrete', 5),
  path('walk', [[45, 30], [22, 4]], 'cobble', 3),
  path('across', [[30, -40], [36, 0], [34, 40]], 'concrete', 5),
  path('side', [[-10, -30], [7, -28]], 'brick', 3),
  path('alone', [[-50, -45], [-30, -40], [-50, -30]], 'cobble', 3),
  path('first', [[-56, 16], [-36, 14]], 'asphalt', 7),
  path('then', [[-35.5, 14.5], [-40, 42]], 'asphalt', 7),
  path('lane', [[-40.2, 43], [-39, 56]], 'concrete', 5),
];
const doc = (paths = PATHS): MapDocument => {
  const t = newTerrain(120, 2.5);
  const up = (c: number, r: number) => 60 * Math.sin(c * 0.9 + 1) + 50 * Math.cos(r * 1.1) + 25 * Math.sin((c + r) * 0.7);
  return { ...newMapDocument('Joins'), terrain: { ...t, heights: t.heights.map((_, i) => Math.round(up(i % t.cols, Math.floor(i / t.cols)))) }, paths };
};
const build = (d: MapDocument, ground: TerrainData = d.terrain!) => buildPathMeshes(new Scene(new NullEngine()), d, ground, new MapStyler(new Scene(new NullEngine())), 'p');
/** Every ribbon with something to draw: its corners, normals, texture places and triangles. */
const full = (ms: readonly Mesh[]) => ms.filter((m) => m.getTotalVertices()).map((m) => [m.name, ...['position', 'normal', 'uv'].map((k) => Array.from(m.getVerticesData(k) ?? [])), Array.from(m.getIndices() ?? [])]);

/** The height of a ribbon at a place (undefined: none of it is there). */
function heights(m: Mesh): (x: number, z: number) => number | undefined {
  const [p, index] = [m.getVerticesData('position')!, m.getIndices()!];
  const cells = new Map<string, number[]>();
  const cell = (v: number) => Math.floor(v / 2);
  const at = (t: number, k: number, a: number) => p[index[t + k]! * 3 + a]!;
  for (let t = 0; t < index.length; t += 3) {
    const [xs, zs] = [0, 2].map((a) => [0, 1, 2].map((k) => at(t, k, a))) as [number[], number[]];
    for (let i = cell(Math.min(...xs)); i <= cell(Math.max(...xs)); i++) for (let k = cell(Math.min(...zs)); k <= cell(Math.max(...zs)); k++) cells.set(`${i},${k}`, [...(cells.get(`${i},${k}`) ?? []), t]);
  }
  return (x, z) => {
    for (const t of cells.get(`${cell(x)},${cell(z)}`) ?? []) {
      const [ax, az, bx, bz, cx, cz] = [at(t, 0, 0), at(t, 0, 2), at(t, 1, 0), at(t, 1, 2), at(t, 2, 0), at(t, 2, 2)];
      const all = (bx - ax) * (cz - az) - (cx - ax) * (bz - az);
      if (Math.abs(all) < 1e-9) continue;
      const u = ((bx - ax) * (z - az) - (x - ax) * (bz - az)) / all;
      const v = ((x - ax) * (cz - az) - (cx - ax) * (z - az)) / all;
      if (u >= -1e-7 && v >= -1e-7 && u + v <= 1 + 1e-7) return at(t, 0, 1) * (1 - u - v) + at(t, 1, 1) * v + at(t, 2, 1) * u;
    }
    return undefined;
  };
}

describe('paths that run into one another, on uneven ground', () => {
  const d = doc();
  const ribbons = build(d);
  const top = new Map(ribbons.map((m) => [m.name.slice(2), heights(m)]));

  it.each([['second', 'street'], ['drive', 'street'], ['walk', 'street'], ['across', 'street'], ['side', 'drive']])('the %s comes level with the %s along its edge and hides under it', (end, on) => {
    const [low, high] = [top.get(end)!, top.get(on)!];
    let [under, least, most] = [0, Infinity, 0];
    for (let x = -30; x < 50; x += 0.07)
      for (let z = -32; z < 14; z += 0.07) {
        const [a, b] = [low(x, z), high(x, z)];
        if (a === undefined || b === undefined) continue;
        under++;
        [least, most] = [Math.min(least, b - a), Math.max(most, b - a)];
      }
    // Along its whole mouth, 20 cm wide: from a centimetre and a half under it at the edge to three (less where the ground is rough: each ribbon is up to one off it).
    expect(under).toBeGreaterThan(((d.paths!.find((p) => p.id === end)!.width * 0.2) / 0.07 ** 2) * 0.9);
    expect(least).toBeGreaterThan(0.005);
    expect(most).toBeLessThan(0.04);
  });

  it.each([['first', 'then'], ['lane', 'then']])('the %s and the %s go on into one another at one height, the one hidden under the end of the other', (low, high) => {
    const line = pathJoins(d.paths).lines.get(low)!;
    const seam = line.seams.find((m) => m.with.id === high)!;
    // (Right by the row they share the two are at one height, each up to a centimetre off the rough ground.)
    let [step, over] = [0, -Infinity];
    for (let off = -line.half + 0.02; off < line.half; off += 0.05) {
      const [before, after] = [line.at(seam.s - seam.way * 0.02, off), line.at(seam.s + seam.way * 0.02, off)];
      const up = (id: string, q: { x: number; z: number }) => top.get(id)!(q.x, q.z)! - terrainHeightAt(d.terrain!, q.x, q.z)!;
      step = Math.max(step, Math.abs(up(low, before) - up(high, after)));
      for (let by = 0.06; by < 0.2; by += 0.02) {
        const q = line.at(seam.s + seam.way * by, off);
        const [a, b] = [top.get(low)!(q.x, q.z), top.get(high)!(q.x, q.z)];
        if (a !== undefined && b !== undefined) over = Math.max(over, a - b);
      }
    }
    expect(step).toBeLessThan(0.012);
    expect(over).toBeLessThan(0);
    // Their paving goes on: the same place of it at the corners they share.
    const corners = [low, high].map((id) => {
      const m = ribbons.find((r) => r.name === `p_${id}`)!;
      const [p, uv] = [m.getVerticesData('position')!, m.getVerticesData('uv')!];
      const all = Array.from({ length: p.length / 3 }, (_, i) => ({ x: p[i * 3]!, y: p[i * 3 + 1]!, z: p[i * 3 + 2]!, uv: [uv[i * 2]!, uv[i * 2 + 1]!] }));
      // (Its paving's, not the feet of its sides, straight under them: pathSkirt.ts.)
      return all.filter((a) => !all.some((b) => b.x === a.x && b.z === a.z && b.y > a.y));
    });
    const shared = corners[0]!.flatMap((a) => corners[1]!.filter((b) => Math.hypot(a.x - b.x, a.z - b.z) < 1e-4).map((b) => [a.uv, b.uv] as const));
    expect(shared.length).toBeGreaterThan(5);
    if (low === 'first') for (const [a, b] of shared) expect(Math.hypot(a[0]! - b[0]!, a[1]! - b[1]!)).toBeLessThan(1e-4);
  });

  it('the ground comes through none of them', () => {
    for (const [id, y] of top) {
      if (/_(edge|centre)/.test(id)) continue;
      let least = Infinity;
      for (let x = -55; x < 55; x += 0.31) for (let z = -48; z < 48; z += 0.31) {
        const at = y(x, z);
        // (Its last 20 cm lie under the other path, as near as a centimetre over the ground.)
        if (at !== undefined && ![...top].some(([o, h]) => o !== id && !/_(edge|centre)/.test(o) && (h(x, z) ?? -Infinity) > at)) least = Math.min(least, at - terrainHeightAt(d.terrain!, x, z)!);
      }
      expect(least, id).toBeGreaterThan(0.018);
      expect(least, id).toBeLessThan(0.041);
    }
  });

  it('are moved with the ground where they are: the same meshes as building them on it', () => {
    const t = d.terrain!;
    const moved = { ...t, heights: t.heights.slice() };
    // The ground raised about the drive's end, the second street's, and where the two streets make a bend.
    for (const [x, z] of [[5, -2], [-18, 6], [-37, 16]]) for (let r = 0; r < t.rows; r++) for (let c = 0; c < t.cols; c++) if (Math.hypot(t.origin[0] + c * t.spacing - x!, t.origin[1] + r * t.spacing - z!) < 7) moved.heights[r * t.cols + c] = moved.heights[r * t.cols + c]! + 40;
    const again = build(d);
    movePathMeshes(again, moved, (x, z) => Math.hypot(x - 5, z + 2) < 11 || Math.hypot(x + 18, z - 6) < 11 || Math.hypot(x + 37, z - 16) < 11);
    expect(full(again)).toEqual(full(build(d, moved)));
    expect(full(again)).not.toEqual(full(ribbons));
  });

  it('one that meets nothing is the very ribbon it is on a map of its own', () => {
    const alone = full(ribbons).filter(([name]) => name === 'p_alone');
    expect(alone).toEqual(full(build(doc(PATHS.filter((p) => p.id === 'alone')))));
  });

  it('one draw a paving in the game: all at one height', () => {
    const near = mergePathMeshes(buildPathMeshes(new Scene(new NullEngine()), d, d.terrain!, new MapStyler(new Scene(new NullEngine())), 'p')).map((m) => m.material!.name);
    expect(new Set(near)).toEqual(new Set(['p_ribbon_asphalt', 'p_ribbon_concrete', 'p_ribbon_cobble', 'p_ribbon_brick', 'p_paint']));
  });
});

describe("a street's middle line", () => {
  /** Each dash of the middle line of these paths (all of them along z), from and to; one that goes on from one path into the next is one. */
  const spans = (paths: MapPath[], ...ids: string[]): [number, number][] => {
    const lines = build({ ...newMapDocument('Dashes'), paths }, undefined).filter((m) => ids.some((id) => m.name === `p_${id}_centre`));
    // (Each piece of a line is a square of its own, two triangles.)
    const pieces = lines.flatMap((m) => {
      const [p, index] = [m.getVerticesData('position')!, Array.from(m.getIndices()!)];
      return Array.from({ length: index.length / 6 }, (_, t) => index.slice(t * 6, t * 6 + 6).map((i) => p[i * 3 + 2]!)).map((z) => [Math.min(...z), Math.max(...z)] as [number, number]);
    });
    const out: [number, number][] = [];
    for (const [a, b] of pieces.sort((p, q) => p[0] - q[0])) {
      if (out.length && a - out.at(-1)![1] < 0.02) out.at(-1)![1] = Math.max(out.at(-1)![1], b);
      else out.push([a, b]);
    }
    return out;
  };
  const dashes = (paths: MapPath[], ...ids: string[]) => spans(paths, ...ids).map(([a, b]) => b - a);
  const across = path('across', [[-40, 0], [40, 0]], 'asphalt', 7);

  it('is three metres drawn and three not, up to the street it ends on, with no stub of a dash left there', () => {
    const at: number[] = [];
    for (let far = 24; far < 30.5; far += 0.25) {
      const [last, ...more] = dashes([across, path('ends', [[0, far], [0, 0]], 'asphalt', 7)], 'ends');
      expect(more.every((d) => d > 2.4), `${far} m: ${more.map((d) => d.toFixed(2))}`).toBe(true);
      at.push(last!);
    }
    // (Every length from there on comes: only the stubs are left out.)
    expect(Math.min(...at)).toBeGreaterThan(0.5);
    expect(Math.min(...at)).toBeLessThan(0.8);
    expect(Math.max(...at)).toBeGreaterThan(2.4);
  });

  it.each([['on', [[0, 1], [0, 1]]], ['away from one another', [[1, 0], [0, 1]]], ['towards one another', [[0, 1], [1, 0]]]])('goes on into the street its own goes on into (drawn %s): the dash across the two is whole', (_, [first, then]) => {
    for (let long = 20; long < 26.5; long += 0.05) {
      const [one, two] = [[[0, 0], [0, long]], [[0, long + 0.4], [0, long + 30]]] as [number, number][][];
      const all = dashes([path('one', first!.map((i) => one![i]!), 'asphalt', 7), path('two', then!.map((i) => two![i]!), 'asphalt', 7)], 'one', 'two');
      // (A dash begins and ends at one of its line's points, about a metre apart: the least across the two is 2.36 m.)
      expect(Math.min(...all.slice(1, -1)), `${long} m: ${all.map((d) => d.toFixed(2))}`).toBeGreaterThan(2.3);
    }
  });

  it.each([[7, 0.25], [5, 0.05]])('stops on either side of the street it crosses (%i m wide)', (wide, step) => {
    for (let far = 24; far < 30.5; far += step) {
      const all = spans([path('under', [[0, far], [0, -far]], 'asphalt', 7), path('across', [[-40, 0], [40, 0]], 'asphalt', wide)], 'under');
      expect(all.some(([a]) => a > 0) && all.some(([a]) => a < 0)).toBe(true);
      expect(all.filter(([a, b]) => b > -wide / 2 - 0.2 && a < wide / 2 + 0.2), `${far} m`).toEqual([]);
      expect(Math.min(...all.map(([a, b]) => b - a)), `${far} m`).toBeGreaterThan(0.5);
    }
  });

  it('moved with the ground it is the very one building it there makes', () => {
    const d = doc([across, path('ends', [[0, 28], [0, 0]], 'asphalt', 7)]);
    const [was, up] = [build(d), { ...d.terrain!, heights: d.terrain!.heights.map((h) => h + 40) }];
    movePathMeshes(was, up, () => true);
    expect(full(was)).toEqual(full(build(d, up)));
  });
});

describe('a race road that others open into', () => {
  const race = { ...path('race', [[-50, 0], [0, 3], [50, 0]], 'asphalt', 10), uses: ['road', 'race'] } as MapPath;
  /** A street that ends half a metre before it, a walk that ends on it and a drive across it. */
  const others = [path('street', [[-20, 45], [-18, 8.2]], 'asphalt', 7), path('walk', [[22, -30], [20, -3]], 'cobble', 3), path('across', [[-1, -40], [3, 0], [2, 40]], 'concrete', 5)];
  const drawn = (paths: MapPath[]) => {
    const [d, scene] = [doc(paths), new Scene(new NullEngine())];
    const styler = new MapStyler(scene);
    return [...buildRoadMeshes(scene, d, styler, 'r', { arches: false }), ...buildPathMeshes(scene, d, d.terrain!, styler, 'p')].filter((m) => m.getTotalVertices());
  };
  const meshes = drawn([...others.slice(0, 1), race, ...others.slice(1)]);
  /** The stretches along the race road where one of these meshes is (or, `not`, where none of them is), `off` to its right. */
  const g = pathGeometry(race);
  const runs = (name: RegExp, off: number, not = false): [number, number][] => {
    const tops = meshes.filter((m) => name.test(m.name)).map(heights);
    const out: [number, number][] = [];
    for (let s = 5; s < g.length - 5; s += 0.05) {
      const q = g.at(s);
      if (tops.some((y) => y(q.x + q.dz * off, q.z - q.dx * off) !== undefined) === not) continue;
      if (out.length && s - out.at(-1)![1] < 0.06) out.at(-1)![1] = s;
      else out.push([s, s]);
    }
    return out;
  };

  it('keeps its paving whole; its kerbs stop at each mouth and nowhere else', () => {
    const alone = full(drawn([race]));
    expect(full(meshes).filter(([name]) => name === 'r_surface' || name === 'r_centre')).toEqual(alone.filter(([name]) => name === 'r_surface' || name === 'r_centre'));
    for (const [side, n] of [[-1, 2], [1, 2]] as const) {
      const [mouths, gaps] = [runs(/^p_(street|walk|across)$/, side * 5.02), runs(/curb/, side * 5.55, true)];
      expect([mouths.length, gaps.length]).toEqual([n, n]);
      gaps.forEach(([a, b], i) => {
        // (From where the one corner comes to its edge to where the other does: a round corner's last hand's breadth is thinner than the 2 cm looked at.)
        expect(mouths[i]![0] - a).toBeGreaterThan(0);
        expect(mouths[i]![0] - a).toBeLessThan(0.6);
        expect(b - mouths[i]![1]).toBeGreaterThan(0);
        expect(b - mouths[i]![1]).toBeLessThan(0.6);
      });
    }
  });

  it("its edge line opens for the street alone, and goes round into that one's own", () => {
    const street = runs(/^p_street$/, -5.02)[0]!;
    const open = runs(/^r_edge/, -4.35, true);
    expect(open).toHaveLength(1);
    // (It leaves its way as gently as the corner does: a metre on it still covers its middle.)
    expect(Math.abs(open[0]![0] - street[0] - 0.5)).toBeLessThan(0.6);
    expect(Math.abs(street[1] - open[0]![1] - 0.5)).toBeLessThan(0.6);
    expect(runs(/^r_edge/, 4.35, true)).toEqual([]);
    const corners = (name: RegExp) => meshes.filter((m) => name.test(m.name)).map((m) => Array.from({ length: m.getTotalVertices() }, (_, i) => [0, 1, 2].map((k) => m.getVerticesData('position')![i * 3 + k]!)));
    const [own, theirs] = [corners(/^r_edge_l/)[0]!, corners(/^p_street_edge/)];
    expect(theirs).toHaveLength(2);
    for (const line of theirs) expect(line.filter((a) => own.some((b) => Math.hypot(a[0]! - b[0]!, a[1]! - b[1]!, a[2]! - b[2]!) < 1e-4))).toHaveLength(2);
  });
});

describe('how large a paving is drawn', () => {
  /** The metres one repeat of its texture covers, across it and along it, measured on the ribbon. */
  const repeat = (m: Mesh): number[] => {
    const [at, uv] = [m.getVerticesData('position')!, m.getVerticesData('uv')!];
    const far = (k: number) => Array.from({ length: at.length / 3 }, (_, i) => i).reduce((best, i) => (uv[i * 2 + k]! > uv[best * 2 + k]! ? i : best), 0);
    const [u, v, o] = [far(0), far(1), Array.from({ length: at.length / 3 }, (_, i) => i).find((i) => !uv[i * 2] && !uv[i * 2 + 1])!];
    return [Math.abs(at[u * 3 + 2]! - at[o * 3 + 2]!) / uv[u * 2]!, Math.abs(at[v * 3]! - at[o * 3]!) / uv[v * 2 + 1]!].map((x) => Math.round(x * 1e4) / 1e4);
  };
  const straight = (style: MapPath['style']) => path('one', [[-40, 0], [40, 0]], style, 6);

  it('a brick or a sett underfoot is about as small as a real one, half as large as on a wall; every other paving as on a floor', () => {
    for (const style of Object.keys(PATH_LOOKS) as MapPath['style'][]) {
      const metres = coreMaterials.get(PATH_LOOKS[style].surface)!.scale * (style === 'brick' || style === 'cobble' ? 0.5 : 1);
      expect(repeat(build(doc([straight(style)]))[0]!), style).toEqual([metres, metres]);
    }
  });

  it('on a race road as on a walk', () => {
    const scene = () => new Scene(new NullEngine());
    for (const style of ['brick', 'cobble', 'concrete'] as const) {
      const d = doc([{ ...straight(style), uses: ['race', 'road'] }]);
      const road = buildRoadMeshes(scene(), d, new MapStyler(scene()), 'r', { arches: false }).find((m) => m.name === 'r_surface')!;
      expect(repeat(road), style).toEqual(repeat(build(doc([straight(style)]))[0]!));
    }
  });
});
