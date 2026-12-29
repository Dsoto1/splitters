// Bots climb a straight stair wherever a map puts it. Their map is a grid of 0.2 m that starts at the lowest corner of
// what a map has built, and a square between two rises (more than a step in all) reads as a ledge. With treads under
// 0.4 m no bot takes the stair (2026-12-23: a hall's middle stair with 0.3 m ones; bots went 72 m round to the floor
// above); at just 0.4 m the treads' edges can fall on the grid's own lines, and rounding decides: the same stair is a way
// up on one cell of a map and none on the next. From 0.41 m on it holds (lane A, 2026-12-24, 0.41 to 0.50 m tried).
// Nothing else reports it: players climb it, and there is a way round. (Winding stairs: windingStairs.test.ts.)
import { readFileSync } from 'node:fs';
import { beforeAll, describe, expect, it } from 'vitest';
import { buildMapGeometry, initPhysics, rotateXZ, type MapDocument, type Rotation, type Vec3 } from '../src/index.ts';
import { NavWorld, initNavigation } from '../src/match.ts';
import { makeMap } from './helpers.ts';

beforeAll(() => Promise.all([initPhysics(), initNavigation()]));

type P3 = [number, number, number];
type Placed = MapDocument['classicStructure']['tiles'][number];
const ROTATIONS = [0, 1, 2, 3] as Rotation[];

it('a tile has no flight with treads under 0.42 m: bots would climb it on some cells of a map and not on others', () => {
  const { tiles } = JSON.parse(readFileSync(new URL('../../../content/tiles/core.json', import.meta.url), 'utf8')) as { tiles: { id: string }[] };
  const shallow: string[] = [];
  let flights = 0;
  const walk = (id: string, part: unknown): void => {
    if (!part || typeof part !== 'object') return;
    const flight = (part as { flight?: { run?: number; steps?: number } }).flight;
    if (flight) flights++;
    if (flight && (flight.run ?? 0.5) < 0.42 - 1e-9) shallow.push(`${id}: ${flight.steps} steps of ${flight.run} m`);
    for (const inner of Object.values(part)) walk(id, inner);
  };
  for (const tile of tiles) walk(tile.id, tile);
  expect(flights).toBeGreaterThan(20);
  expect(shallow).toEqual([]);
});

describe("the side stair's two flights, on whole cells of a map", () => {
  const OPEN = Object.fromEntries(['N', 'S', 'E', 'W'].map((s) => [`0,0,0:${s}`, 'open'])) as Placed['edges'];
  /** From the foot of a flight to its head: in the stair's own frame, x to the east, the flights climb west. */
  const WAYS: [string, P3, P3][] = [
    ['to the first floor', [5.5, 0, -2.4], [-3.4, 4, -2.4]],
    ['to the second floor', [5.5, 4, -2.4], [-3.4, 8, -2.4]],
  ];
  /**
   * The stair on cell (cx, cy), turned, a hall's open floors beside its foot and its head on every storey, and a room two
   * cells off to the south-west: its walls are the map's lowest corner, where the bots' grid starts. `out`: how far past
   * the cell's edge that corner lies (a post there, 0 for the room's own walls).
   */
  function cut(r: Rotation, cx: number, cy: number, out: number): string[] {
    const beside = (dx: number, z: number): Placed => {
      const [x, y] = rotateXZ(dx, 0, r);
      return { id: `tile_${dx > 0 ? 'e' : 'w'}${z}`, tile: 'core.room', x: cx + Math.round(x), y: cy + Math.round(y), z, rotation: 0, edges: OPEN } as Placed;
    };
    const map = makeMap([
      { id: 'home', tile: 'core.room', x: cx - 3, y: cy - 3, z: 0, rotation: 0 } as Placed,
      { id: 'stair', tile: 'core.stairs_side', x: cx, y: cy, z: 0, rotation: r } as Placed,
      ...[0, 1, 2].flatMap((z) => [beside(1, z), beside(-1, z)]),
    ], [[cx * 8 - 24, 0, cy * 8 - 24]]);
    // (Without the flat ground under a map: the way up is the stair or none.)
    const boxes = buildMapGeometry(map).filter((b) => b.sourceId !== 'ground');
    const [x0, z0] = [Math.min(...boxes.map((b) => b.min[0])), Math.min(...boxes.map((b) => b.min[2]))];
    const nav = NavWorld.build(out ? [...boxes, { ...boxes[0]!, sourceId: 'post', min: [x0 - out, 0, z0 - out], max: [x0 + 0.1, 0.5, z0 + 0.1] }] : boxes, null);
    const at = ([x, y, z]: P3): Vec3 => {
      const [wx, wz] = rotateXZ(x, z, r);
      return { x: cx * 8 + wx, y, z: cy * 8 + wz };
    };
    const missing: string[] = [];
    for (const [name, foot, head] of WAYS) {
      for (const [way, a, b] of [['up', at(foot), at(head)], ['down', at(head), at(foot)]] as const) {
        const end = nav.findPath(a, b)?.at(-1);
        if (!end || Math.hypot(end.x - b.x, end.y - b.y, end.z - b.z) > 1.2) missing.push(`${way} ${name}, turn ${r}, cell ${cx}, ${cy}, corner ${out} m out`);
      }
    }
    nav.destroy();
    return missing;
  }
  // With 0.40 m treads 184 of these 352 ways are missing where the corner lies 0.1 m past a cell's edge, as many walls'
  // outer faces do (the treads' edges fall on the grid's lines there), and none where it lies on the edge.
  for (const out of [0, 0.05, 0.1, 0.15]) {
    it(`bots go up and down both, in every turn, wherever along the map it stands, its lowest corner ${out} m past a cell's edge`, { timeout: 60_000 }, () => {
      const cells = [-20, -17, -13, -9, -6, -2, 1, 5, 10, 14, 19];
      const missing = ROTATIONS.flatMap((r) => cells.flatMap((k) => [...cut(r, k, 3, out), ...cut(r, -7, k, out)]));
      expect(missing).toEqual([]);
    });
  }
});
