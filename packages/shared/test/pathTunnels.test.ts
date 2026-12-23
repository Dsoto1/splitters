import { describe, expect, it } from 'vitest';
import {
  endAtTunnels,
  layPathsIntoTerrain,
  loadMap,
  mapGroundBores,
  newMapDocument,
  newTerrain,
  pathGeometry,
  pathRing,
  pathTunnels,
  rememberTerrainCuts,
  roadStrip,
  terrainHeightAt,
  terrainUnderFloors,
  type MapDocument,
  type MapPath,
  type RibbonPlan,
  type Rotation,
  type TerrainData,
  type TilePlacement,
} from '../src/index.ts';
import ironMaw from '../../../maps/iron_maw.json';

/**
 * Where a road runs through a buried tunnel the hill stays over it and the road is the tunnel's own floor, so nothing of
 * the path is drawn there (map/pathTunnels.ts). Drawn on the ground all the way it filled the mouths of Iron Maw's south
 * rim tunnel with what looked like earth, and ran on over the hill.
 */

type Point = [number, number, number];
const road = (points: Point[], extra: Partial<MapPath> = {}): MapPath => ({ id: 'road_t', points, closed: false, uses: ['road'], width: 6, style: 'dirt', lay: true, curve: 'smooth', ...extra }) as MapPath;

/** A road tunnel running north under an 8 m hill from z -28 to 20 (portals facing out), `at` metres to the east. */
const hillWithTunnel = (paths: MapPath[], at = 0): MapDocument => {
  const doc = newMapDocument('Road tunnel');
  const t = newTerrain(160, 2);
  t.heights.fill(800);
  const pieces: [string, number, Rotation][] = [['portal', -3, 0], ['straight', -2, 0], ['straight', -1, 0], ['straight', 0, 0], ['straight', 1, 0], ['portal', 2, 2]];
  const tiles = pieces.map(([shape, y, rotation], i) => ({ id: `tile_${i}`, tile: `core.tunnel_road_wide_${shape}`, x: at / 8, y, z: 0, rotation }) as TilePlacement);
  return { ...doc, terrain: t, paths, classicStructure: { ...doc.classicStructure, tiles } };
};
/** The ground as played, which remembers what the map's tunnels take out of it. */
const played = (doc: MapDocument): TerrainData => terrainUnderFloors({ ...doc, terrain: layPathsIntoTerrain(doc.terrain!, doc.paths!, mapGroundBores(doc).cuts) })!;

const line = (p: MapPath) => pathRing(pathGeometry(p));
/** A plain ribbon of a path: `cols + 1` points across, square to its line. */
const plan = (p: MapPath, cols = 6): RibbonPlan => ({
  s: line(p).map((q) => q.s),
  rows: line(p).map((q) => Array.from({ length: cols + 1 }, (_, c) => -p.width / 2 + (p.width * c) / cols).flatMap((off) => [q.x + q.dz * off, q.z - q.dx * off])),
});
const ended = (p: MapPath, t: TerrainData, cols = 6) => endAtTunnels(plan(p, cols), pathTunnels(line(p), t), p.width);
/** The squares of a ribbon that are drawn: their corners as seen from above. */
const squares = (r: RibbonPlan, step = 2): [number, number][][] => {
  const cols = r.rows[0]!.length / step;
  const at = (row: number, c: number): [number, number] => [r.rows[row]![c * step]!, r.rows[row]![(c + 1) * step - 1]!];
  return r.rows.slice(1).flatMap((_, i) => (r.gaps?.has(i) ? [] : Array.from({ length: cols - 1 }, (_, c) => [at(i, c), at(i, c + 1), at(i + 1, c + 1), at(i + 1, c)])));
};
const area = (all: readonly [number, number][][]) => all.reduce((sum, q) => sum + Math.abs(q.reduce((n, [x, z], i) => n + x * q[(i + 1) % 4]![1] - q[(i + 1) % 4]![0] * z, 0)) / 2, 0);
/** How far north the squares south of the tunnel's middle reach, and how far south those north of it. */
const reach = (all: readonly [number, number][][]) => {
  const zs = all.flat().map(([, z]) => z);
  return [Math.max(...zs.filter((z) => z < -4)), Math.min(...zs.filter((z) => z > -4))];
};

describe('a path through a buried tunnel', () => {
  it('has one stretch in it, from mouth to mouth', () => {
    const p = road([[0, 0, -60], [0, 0, 0], [0, 0, 60]]);
    const t = played(hillWithTunnel([p]));
    expect(terrainHeightAt(t, 0, -4)).toBeCloseTo(8, 1);
    const [one, ...rest] = pathTunnels(line(p), t);
    expect(rest).toEqual([]);
    expect(one!.in).toEqual({ x: 0, z: -28, dx: 0, dz: 1 });
    expect(one!.out).toEqual({ x: 0, z: 20, dx: 0, dz: -1 });
    const zs = line(p).map((q) => q.z);
    expect([zs[one!.first - 1]! < -28, zs[one!.first]! >= -28.01, zs[one!.last]! <= 20.01, zs[one!.last + 1]! > 20]).toEqual([true, true, true, true]);
  });

  it('is drawn up to the mouths and no further, whole up to there', () => {
    const p = road([[0, 0, -60], [0, 0, 0], [0, 0, 60]]);
    const r = ended(p, played(hillWithTunnel([p])));
    expect(reach(squares(r)).map((z) => Math.round(z * 1e6) / 1e6)).toEqual([-28, 20]);
    expect(area(squares(r))).toBeCloseTo(6 * (32 + 40), 3);
  });

  it('ends along the mouth however slanting it comes in, each point along it at its own length', () => {
    // In from the south west at 30 degrees, a bend in the tunnel, out to the north west.
    const p = road([[-20, 0, -64], [0, 0, -28], [1.5, 0, -4], [0, 0, 20], [-24, 0, 60]], { width: 7 });
    const t = played(hillWithTunnel([p]));
    const r = ended(p, t, 7);
    const all = squares(r);
    expect(reach(all).map((z) => Math.round(z * 1e6) / 1e6)).toEqual([-28, 20]);
    // Every point across both ends is on the mouth, not only the middle.
    const [one] = pathTunnels(line(p), t);
    const ends = [...r.gaps!].sort((a, b) => a - b);
    const [last, next] = [r.rows[ends[0]!]!, r.rows[ends.at(-1)! + 1]!];
    for (let c = 0; c <= 7; c++) expect([last[c * 2 + 1], next[c * 2 + 1]].map((z) => Math.round(z! * 1e6) / 1e6)).toEqual([-28, 20]);
    // The same land as the whole ribbon's that lies outside the tunnel: cut square by square at the two mouths.
    const outside = (q: [number, number][]) => {
      const [south, north] = [clip(q, (z) => -28 - z), clip(q, (z) => z - 20)];
      return [south, north].reduce((n, c) => n + Math.abs(c.reduce((m, [x, z], i) => m + x * c[(i + 1) % c.length]![1] - c[(i + 1) % c.length]![0] * z, 0)) / 2, 0);
    };
    expect(area(all)).toBeCloseTo(squares(plan(p, 7)).reduce((n, q) => n + outside(q), 0), 1);
    // Its texture isn't squeezed at the end: every held point knows how far along it is.
    expect(new Set(r.along![ends[0]!]!.map((v) => Math.round(v * 100))).size).toBe(8);
    expect(r.along![one!.first - 12]).toEqual(Array.from({ length: 8 }, () => r.s[one!.first - 12]));
  });

  it('that begins or ends inside is drawn from the mouth on; one that never comes out not at all', () => {
    const from = road([[0, 0, -4], [0, 0, 60]]);
    const to = road([[0, 0, -60], [0, 0, -4]]);
    const within = road([[0, 0, -16], [0, 0, 8]]);
    const t = played(hillWithTunnel([from]));
    expect(pathTunnels(line(from), t)).toMatchObject([{ in: null, out: { z: 20 } }]);
    expect(area(squares(ended(from, t)))).toBeCloseTo(6 * 40, 3);
    expect(pathTunnels(line(to), t)).toMatchObject([{ in: { z: -28 }, out: null }]);
    expect(area(squares(ended(to, t)))).toBeCloseTo(6 * 32, 3);
    expect(pathTunnels(line(within), t)).toMatchObject([{ in: null, out: null }]);
    expect(squares(ended(within, t))).toEqual([]);
  });

  it('goes round: a loop with its first point outside, and one with its first point in the tunnel', () => {
    const loop: Point[] = [[0, 0, -4], [0, 0, 40], [50, 0, 40], [50, 0, -48], [0, 0, -48]];
    const drawn = [0, 2].map((k) => {
      const p = road([...loop.slice(k), ...loop.slice(0, k)], { closed: true });
      const t = played(hillWithTunnel([p]));
      const all = squares(ended(p, t));
      expect(pathTunnels(line(p), t).length).toBe(k ? 1 : 2);
      // (Its other side, 50 m to the east, is a road on the hill as before.)
      expect(reach(all.filter((q) => q.every(([x]) => x < 10))).map((z) => Math.round(z * 1e6) / 1e6)).toEqual([-28, 20]);
      return area(all);
    });
    expect(drawn[0]).toBeCloseTo(drawn[1]!, 0);
  });

  it("isn't one that crosses over it on the hill, nor one beside or over a cellar", () => {
    const over = road([[-40, 8, -4], [40, 8, -4]]);
    const t = played(hillWithTunnel([over]));
    expect(pathTunnels(line(over), t)).toEqual([]);
    const whole = plan(over);
    expect(endAtTunnels(whole, [], over.width)).toBe(whole);
    // A walk on level ground across the cut a cellar makes: the ground is no hill over it.
    const flat = newTerrain(64, 2);
    rememberTerrainCuts(flat, [{ min: [-4, -4.5, -4], max: [4, 1000, 4] }]);
    expect(pathTunnels(line(road([[-20, 0, 0], [20, 0, 0]])), flat)).toEqual([]);
    // And no ground at all, or ground nothing was cut out of.
    expect(pathTunnels(line(over), null)).toEqual([]);
    expect(pathTunnels(line(over), newTerrain(64, 2))).toEqual([]);
  });

  it('a race road ends at the mouths too, its curbs with it', () => {
    const race = { curbs: true, laps: 3, gridSlots: 4, checkpoints: 6, startIndex: 0, ambient: 0, ambientSpeed: 20, ambientVehicle: 'speeder' };
    const p = { ...road([[0, 0, -4], [0, 0, 40], [50, 0, 40], [50, 0, -48], [0, 0, -48]], { closed: true, uses: ['road', 'race'], width: 7, lay: false }), race } as unknown as MapPath;
    const doc = hillWithTunnel([p]);
    const map = { ...doc, terrain: played(doc) };
    for (const [from, to, cols] of [[-3.5, 3.5, 7], [3.5, 4.3, 1]] as const) {
      const r = roadStrip(map, from, to, cols);
      const near = squares(r, 3).filter((q) => q.every(([x]) => x < 10));
      expect(reach(near).map((z) => Math.round(z * 1e6) / 1e6)).toEqual([-28, 20]);
    }
  });
});

describe('Iron Maw', () => {
  const r = loadMap(ironMaw);
  if (!r.ok) throw new Error(r.issues.map((i) => i.message).join('; '));
  const map = r.map;

  it("has one road in a tunnel, the haul road under the south rim, drawn up to its two mouths", () => {
    const through = map.paths!.flatMap((p) => pathTunnels(line(p), map.terrain).map((s) => ({ id: p.id, in: s.in, out: s.out })));
    expect(through).toEqual([{ id: 'rim_haul_road', in: { x: -92, z: expect.closeTo(-152, 1), dx: 1, dz: 0 }, out: { x: -44, z: expect.closeTo(-152, 1), dx: -1, dz: 0 } }]);
    const p = map.paths!.find((x) => x.id === 'rim_haul_road')!;
    const all = squares(ended(p, map.terrain!, 13));
    // Nothing of it between the mouths, along the tunnel's whole width and more.
    const inside = all.filter((q) => q.every(([, z]) => Math.abs(z + 152) < 8) && q.some(([x]) => x > -91.999 && x < -44.001));
    expect(inside).toEqual([]);
    // And up to them it is whole: no gap in front of either.
    for (const x of [-92, -44]) expect(all.flat().filter(([px, pz]) => Math.abs(px - x) < 1e-6 && Math.abs(pz + 152) < 7).length).toBeGreaterThan(20);
  });
});

/** A square's part where `inside(z)` is at least 0. */
function clip(q: readonly [number, number][], inside: (z: number) => number): [number, number][] {
  return q.flatMap(([x, z], i) => {
    const [x2, z2] = q[(i + 1) % q.length]!;
    const [a, b] = [inside(z), inside(z2)];
    const cross: [number, number][] = a * b < 0 ? [[x + ((x2 - x) * a) / (a - b), z + ((z2 - z) * a) / (a - b)]] : [];
    return a >= 0 ? [[x, z] as [number, number], ...cross] : cross;
  });
}
