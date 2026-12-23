// Bots climb a winding stair wherever it lies on the navmesh's 20 cm grid (STAIR-SPIRAL-GRID; the owner, 2026-12-23, for
// St. Jasper's chapel). The grid starts at the lowest corner of the map's built geometry, so any piece set down further
// out moves it under the stair: at 12 of 100 places the spiral stair was cut in two on its way up, its lane one cell wide
// and joined only by a corner. A small box past the map's corner stands for that piece here.
import { beforeAll, describe, expect, it } from 'vitest';
import { buildMapGeometry, type Rotation, type Vec3, type WorldBox } from '../src/index.ts';
import { NavWorld, initNavigation } from '../src/match.ts';
import { makeMap } from './helpers.ts';

beforeAll(() => initNavigation());

type P3 = [number, number, number];
const tile = (id: string, name: string, x: number, y: number, z: number) => ({ id: `tile_${id}`, tile: name, x, y, z, rotation: 0 as Rotation });

/** Each tile with a winding flight: with the floors it leads from and to, and a place on each to walk between. */
const STAIRS: { name: string; tiles: ReturnType<typeof tile>[]; foot: P3; head: P3 }[] = [
  { name: 'core.stair_spiral', tiles: [tile('s', 'core.stair_spiral', 0, 0, 0), tile('a', 'core.room', 0, 1, 0), tile('b', 'core.room', 0, 1, 1)], foot: [0, 0, 8], head: [0, 4, 8] },
];

/** A quarter turn clockwise (the tiles' own rotation rule), for grid cells and world points alike. */
const turn = (x: number, z: number, r: number): [number, number] => {
  let [a, b] = [x, z];
  for (let i = 0; i < r; i++) [a, b] = [b, -a];
  return [a + 0, b + 0];
};

/** The built boxes with a small one past their lowest corner, `x` and `z` metres further out: it moves the navmesh's grid by as much. */
function shifted(boxes: readonly WorldBox[], x: number, z: number): WorldBox[] {
  const low = [0, 1, 2].map((a) => Math.min(...boxes.map((b) => b.min[a as 0 | 1 | 2]))) as P3;
  const at: P3 = [low[0] - 2 - x, low[1], low[2] - 2 - z];
  return [...boxes, { min: at, max: [at[0] + 0.1, at[1] + 0.1, at[2] + 0.1], kind: 'solid', sourceId: 'further_out' }];
}

describe('winding stairs on the navmesh', () => {
  for (const stair of STAIRS) {
    it(`bots go up and down ${stair.name} wherever it lies on the grid, in every turn`, { timeout: 60_000 }, () => {
      const cut: string[] = [];
      for (const r of [0, 1, 2, 3] as Rotation[]) {
        const tiles = stair.tiles.map((t) => {
          const [x, y] = turn(t.x, t.y, r);
          return { ...t, x, y, rotation: r };
        });
        const at = ([x, y, z]: P3): Vec3 => {
          const [tx, tz] = turn(x, z, r);
          return { x: tx, y, z: tz };
        };
        const [foot, head] = [at(stair.foot), at(stair.head)];
        const boxes = buildMapGeometry(makeMap(tiles, [[foot.x, foot.y, foot.z]])).filter((b) => b.sourceId !== 'ground');
        for (let i = 0; i < 5; i++) {
          for (let k = 0; k < 5; k++) {
            const nav = NavWorld.build(shifted(boxes, i * 0.04, k * 0.04));
            for (const [way, a, b] of [['up', foot, head], ['down', head, foot]] as const) {
              const end = nav.findPath(a, b)?.at(-1);
              if (!end || Math.hypot(end.x - b.x, end.y - b.y, end.z - b.z) > 1.2) cut.push(`${way}, turn ${r}, grid ${i * 4} and ${k * 4} cm`);
            }
            nav.destroy();
          }
        }
      }
      expect(cut).toEqual([]);
    });
  }
});
