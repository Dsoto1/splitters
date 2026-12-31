// FACES-NEAR: blocks of a turned wall stand on whole millimetres, so two that are meant to touch miss each other by up to
// √2 mm. Their ends were both drawn, and the level's depth bias brought them through the wall's face as a dark line at
// every joint (St. Jasper's hall, 24 December 2026). They touch now: no end is drawn across a hair, and the surface goes on
// over it, so nobody sees through.
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { buildMapDecor, buildMapGeometry, coplanarOverlaps, isDrawnBox, loadMap, updateVisibleFaces, visibleFaces, type RenderFace, type WorldBox } from '../src/index.ts';
import { block, building, buried, facing, rayFault, seen, turned, YAW, type V } from './drawnFaces.ts';

/** How many random buildings (more by hand: FACES_BUILDINGS=2000). */
const BUILDINGS = Number(process.env.FACES_BUILDINGS ?? 12);

describe('blocks a hair apart touch (FACES-NEAR)', () => {
  const G = 0.0004;
  // Where the joint of the first two blocks lies, for one that is turned another way: 45° more, about its own middle.
  const [x, , z] = turned(-Math.PI / 4, [4, 0, 3]);
  // Each of the ways two blocks of a turned building meet across 0.4 mm.
  const cases: [string, WorldBox[]][] = [
    ['a wall that goes on', [block([0, 0, 0], [4, 3.5, 0.3]), block([4 + G, 0, 0], [8, 3.5, 0.3])]],
    ['its front a hair further out', [block([0, 0, 0], [4, 3.5, 0.3]), block([4 + G, 0, 0.0007], [8, 3.5, 0.3007])]],
    ['a taller wall beside it', [block([0, 0, 0], [4, 1.2, 0.3]), block([4 + G, 0, 0], [8, 3.5, 0.3])]],
    ['a crossing wall', [block([0, 0, 0], [4, 3.5, 0.3]), block([4 + G, 0, -2], [4.3 + G, 3.5, 3])]],
    ['a post at the edge of a floor', [block([0, -0.3, 0], [6, 0, 6], 'floor'), block([6 + G, -1, 2], [6.3 + G, 2.5, 2.3])]],
    ['a post that stands on the level of the floor', [block([0, -0.3, 0], [6, 0, 6], 'floor'), block([6 + G, -0.3, 0], [7, 0, 6], 'floor'), block([6 + G, 0, 2], [6.3 + G, 2.5, 2.3])]],
    ['one on top of the other', [block([0, 0, 0], [4, 2, 0.3]), block([0, 2 + G, 0], [4, 3.5, 0.3])]],
    ['a joint on the edge of a cell of the grid the boxes are looked up in', [block([4, 0, 0], [8 - G / 2, 3.5, 0.3]), block([8 + G / 2, 0, 0], [12, 3.5, 0.3])]],
    ['trim at the foot of a wall, on a floor that ends there', [block([0, 0, 0], [4, 3.5, 0.3]), block([0, -0.3, 0.3 + G], [4, 0, 3], 'floor'), block([0, 0, 0.3 + G], [4, 0.4, 0.36 + G], 'trim')]],
    ['a floor turned another way across the joint', [block([0, -0.3, 0], [4, 0, 6], 'floor'), block([4 + G, -0.3, 0], [8, 0, 6], 'floor'), block([x - 1, -0.3, z - 1], [x + 1, 0, z + 1], 'floor', false, YAW + Math.PI / 4)]],
    ['trim in the plane of the wall that ends at the joint', [block([0, 0, 0], [4, 3.5, 0.3]), block([4 + G, 0, 0], [8, 3.5, 0.3]), block([3, 0, -0.05], [4, 0.4, 0.3], 'trim')]],
    ['and that begins there', [block([0, 0, 0], [4, 3.5, 0.3]), block([4 + G, 0, 0], [8, 3.5, 0.3]), block([4 + G, 0, -0.05], [5, 0.4, 0.3], 'trim')]],
    ['four that meet in one point', [block([0, 0, 0], [4, 2, 0.3]), block([4 + G, 0, 0], [8, 2, 0.3]), block([0, 2 + G, 0], [4, 3.5, 0.3]), block([4 + G, 2 + G, 0], [8, 3.5, 0.3])]],
    ['four whose joints miss each other by half a millimetre, as on a hip roof', [block([0, 0, 0], [4.0005, 2, 0.3]), block([4.0005, 0, 0], [8, 2, 0.3]), block([0, 2 + G, 0], [4, 3.5, 0.3]), block([4, 2 + G, 0], [8, 3.5, 0.3])]],
    ['trim that ends at the joint', [block([0, 0, 0], [4, 3.5, 0.3]), block([4 + G, 0, 0], [8, 3.5, 0.3]), block([4 + G, 0, 0.3], [8, 0.4, 0.36], 'trim')]],
  ];

  it.each(cases)('%s: no end is drawn, and nobody sees through the gap', (_, boxes) => {
    for (const list of [boxes, [...boxes].reverse()]) {
      const faces = visibleFaces(list);
      expect(facing(list, faces)).toBe(0);
      expect(buried(list, faces)).toEqual([]);
      expect(coplanarOverlaps(list, { faces })).toEqual([]);
      expect(rayFault(list, faces, 5, 1500)).toBeNull();
    }
  });

  it('a gap of exactly 1.5 mm is closed wherever it lies, not by the last bit of a sum (HAIR-EDGE)', () => {
    const faces = (at: number, gap: number) => visibleFaces([block([at - 4, 0, 0], [at, 3.5, 0.3]), block([at + gap, 0, 0], [at + 4, 3.5, 0.3])]).length;
    const closed = faces(4, G);
    // (Each end left standing is one face more, each strip over the gap that is missing one less.)
    expect(new Set(Array.from({ length: 200 }, (_, i) => faces(Math.round((-60 + i * 0.613) * 1000) / 1000, 0.0015)))).toEqual(new Set([closed]));
  });

  it('the surface that goes on over the hair laps 0.4 mm over both edges, as over a join', () => {
    const boxes = [block([0, 0, 0], [4, 3.5, 0.3]), block([4 + G, 0, 0], [8, 3.5, 0.3])];
    // The front faces along the wall, whole and strip.
    const front = visibleFaces(boxes).filter((f) => turned(-YAW, f.normal)[2] > 0.5);
    const runs = front.map((f) => f.corners.map((c) => turned(-YAW, c)[0])).map((x) => [Math.min(...x), Math.max(...x)] as const).sort((a, b) => a[1] - a[0] - b[1] + b[0]);
    expect(runs.length).toBe(3);
    expect(runs[0]![0]).toBeCloseTo(4 - 0.0004, 6);
    expect(runs[0]![1]).toBeCloseTo(4 + G + 0.0004, 6);
  });

  // Spots a random ray hardly ever finds, looked at straight on: in the joint at (4, 2), above, below and beside it.
  const middle = 4 + G / 2;
  const cross = 2 + G / 2;
  const spots: [string, WorldBox[], [x: number, y: number][]][] = [
    ['between two ledges that end 1 mm short of it', [block([0, 0, 0], [4, 3.5, 0.3]), block([4 + G, 0, 0], [8, 3.5, 0.3]), block([1, 1, -0.05], [3.999, 1.3, 0.2]), block([4.001 + G, 1, -0.05], [7, 1.3, 0.2])], [[middle, 1.1], [middle, 1.2], [middle, 2.5]]],
    ['where it meets one that crosses it on the right only', [block([0, 0, 0], [8, 2, 0.3]), block([0, 2, 0], [4, 3.5, 0.3]), block([4 + G, 2 + G, 0], [8, 3.5, 0.3])], [[middle, cross], [middle, 2.5], [6, cross]]],
    ['on the left only', [block([0, 0, 0], [8, 2, 0.3]), block([0, 2 + G, 0], [4, 3.5, 0.3]), block([4 + G, 2, 0], [8, 3.5, 0.3])], [[middle, cross], [middle, 2.5], [2, cross]]],
    ['the same with the whole one on top', [block([0, 2 + G, 0], [8, 3.5, 0.3]), block([0, 0, 0], [4, 2, 0.3]), block([4 + G, 0, 0], [8, 2 + G, 0.3])], [[middle, cross], [middle, 1], [2, cross]]],
    ['in the corner of a ledge above and a pilaster beside', [block([0, 0, 0], [4, 2, 0.3]), block([0, 2 + G, -0.05], [4, 2.3, 0.3]), block([4 + G, 0, -0.05], [4.5, 2.3, 0.3])], [[middle, cross], [middle, 1], [2, cross], [middle, 2.2]]],
    ['beside a wall that a panel hides whole', [block([0, 0, -0.01], [4, 2, 0.2]), block([4 + G, 0, 0], [8, 2, 0.3]), block([0, 0, 0], [4, 2, 0.3])], [[middle, 0.5], [middle, 1.5]]],
  ];
  const orders = <T,>(list: readonly T[]): T[][] => (list.length < 2 ? [[...list]] : list.flatMap((x, i) => orders([...list.slice(0, i), ...list.slice(i + 1)]).map((rest) => [x, ...rest])));

  it.each(spots)('closed %s, whichever of them comes first', (_, boxes, looks) => {
    for (const list of orders(boxes)) {
      const faces = visibleFaces(list);
      expect(coplanarOverlaps(list, { faces })).toEqual([]);
      for (const [x, y] of looks) expect(seen(faces, turned(YAW, [x, y, -5]), turned(YAW, [0, 0, 1])), `${x}, ${y} of ${list.map((b) => boxes.indexOf(b))}`).toBeLessThan(5.002);
    }
  });

  it('a strip that ends where another box closes the hair laps 0.4 mm over that too', () => {
    // A ledge in the wall over the joint, from 1 m to 1.3 m up.
    const boxes = [block([0, 0, 0], [4, 3.5, 0.3]), block([4 + G, 0, 0], [8, 3.5, 0.3]), block([3, 1, -0.05], [5, 1.3, 0.2])];
    const front = visibleFaces(boxes).filter((f) => turned(-YAW, f.normal)[2] < -0.5).map((f) => f.corners.map((c) => turned(-YAW, c)));
    const strips = front.filter((c) => Math.max(...c.map((p) => p[0])) - Math.min(...c.map((p) => p[0])) < 0.002);
    const ends = strips.map((c) => [Math.min(...c.map((p) => p[1])), Math.max(...c.map((p) => p[1]))]).sort((a, b) => a[0]! - b[0]!);
    expect(ends.length).toBe(2);
    [0, 1 + 0.0004, 1.3 - 0.0004, 3.5].forEach((y, i) => expect(ends.flat()[i]).toBeCloseTo(y, 6));
  });

  it('a third block that ends in or at the hair, its front 0 to 2 mm before the others\': one of the three closes it', () => {
    const gap = 0.0008;
    for (const rise of [0, 0.00015, 0.0009, 0.002])
      for (const reach of [0, 0.0003, 0.0006, 0.0013])
        // On the first block's side, then on the other's.
        for (const [from, to] of [[-0.8, reach], [gap - reach, gap + 0.8]] as const) {
          const boxes = [block([-2, 0, 0], [0, 2, 0.3]), block([gap, 0, 0], [2 + gap, 2, 0.3]), block([from, 0.4, -rise], [to, 1.3, 0.2], 'trim')];
          for (const list of [boxes, [...boxes].reverse()]) {
            const where = `${rise} m before them, ${reach} m past ${from < 0 ? 'the first' : 'the second'}`;
            const faces = visibleFaces(list);
            expect(facing(list, faces), where).toBe(0);
            expect(coplanarOverlaps(list, { faces }), where).toEqual([]);
            expect(rayFault(list, faces, 7, 500), where).toBeNull();
          }
        }
  });

  it('whole buildings of blocks on whole millimetres, each turn: no end drawn, nobody sees through', () => {
    // (Found among 15,000: where a corner counted as a side, a hidden face closed nothing, two closed one hair, two hairs
    // crossed, a box 0.2 mm before the others counted as standing in front, and one closed a stretch shorter than a hair.)
    for (const seed of [...Array.from({ length: BUILDINGS }, (_, i) => i + 1), 50, 55, 63, 769, 623, 811, 1339, 2663, 10935]) {
      const { boxes } = building(seed);
      const faces = visibleFaces(boxes);
      expect(facing(boxes, faces), `building ${seed}`).toBe(0);
      expect(buried(boxes, faces), `building ${seed}`).toEqual([]);
      expect(coplanarOverlaps(boxes, { faces }), `building ${seed}`).toEqual([]);
      expect(rayFault(boxes, faces, seed, 600), `building ${seed}`).toBeNull();
    }
  });

  it('MapMaker cuts them after an edit as a whole pass does, to the last bit', () => {
    for (let seed = 5001; seed <= 5000 + BUILDINGS; seed++) {
      const { boxes, r } = building(seed);
      // Enough far away that the edit stays a partial pass.
      const far = Array.from({ length: 60 }, (_, i) => block([300 + i * 2, 0, 0], [301 + i * 2, 1, 1]));
      const before = [...boxes, ...far];
      const cache = updateVisibleFaces(null, before);
      const k = Math.floor(r() * boxes.length);
      const step = [Math.round(r() * 3) / 1000, 0, Math.round(r() * 3) / 1000];
      const b = before[k]!;
      const after = before.map((x, i) => (i === k ? { ...b, min: b.min.map((v, j) => v + step[j]!) as V, max: b.max.map((v, j) => v + step[j]!) as V } : x));
      const now = updateVisibleFaces(cache, after);
      expect(now.full).toBe(false);
      const text = (faces: readonly RenderFace[]) => faces.map((f) => JSON.stringify(f)).sort();
      expect(text(now.faces)).toEqual(text(visibleFaces(after)));
    }
  });

  it('a joint somebody meant (2 mm and more) stays open', () => {
    const faces = visibleFaces([block([0, 0, 0], [4, 3.5, 0.3]), block([4.002, 0, 0], [8, 3.5, 0.3])]);
    expect(faces.length).toBe(12);
  });

  it.each(['st_johns', 'diamond_park'])('%s: no two ends look at each other across a hair', (id) => {
    const loaded = loadMap(readFileSync(new URL(`../../../maps/${id}.json`, import.meta.url), 'utf8'));
    if (!loaded.ok) throw new Error(id);
    const boxes = [...buildMapGeometry(loaded.map), ...buildMapDecor(loaded.map)].filter(isDrawnBox);
    expect(facing(boxes, visibleFaces(boxes))).toBe(0);
  });
});
