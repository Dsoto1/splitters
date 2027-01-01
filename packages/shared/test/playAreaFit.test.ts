import { readFileSync, readdirSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { PLAY_RING_POINTS, PlayAreaIndex, boxBounds, buildMapGeometry, drawnAreaIssues, fitOutline, loadMap, rectRing, ringArea, ringHolds, ringProblems, type MapDocument } from '../src/index.ts';

const open = (id: string): MapDocument => {
  const r = loadMap(readFileSync(new URL(`../../../maps/${id}.json`, import.meta.url), 'utf8'));
  if (!r.ok) throw new Error(id);
  return r.map;
};

describe('an outline fitted round a map', () => {
  for (const id of ['pump_tower', 'maple_court', 'sandfall_colosseum', 'twin_spires', 'st_johns', 'norman_shores']) {
    it(`${id}: holds every start and everything built, in few points`, () => {
      const map = open(id);
      const ring = fitOutline(map)!;
      expect(ring.length).toBeLessThanOrEqual(PLAY_RING_POINTS.max);
      expect(ringProblems(ring)).toEqual([]);
      expect(drawnAreaIssues(map, { outline: ring, closed: [] })).toEqual([]);
      const b = map.bounds;
      if (b) expect(Math.abs(ringArea(ring))).toBeLessThanOrEqual((b.max[0] - b.min[0]) * (b.max[1] - b.min[1]) + 1e-6);
      for (const box of buildMapGeometry({ ...map, bounds: null })) {
        if (box.kind === 'barrier') continue;
        const { min, max } = boxBounds(box);
        const [x, z] = [(min[0] + max[0]) / 2, (min[2] + max[2]) / 2];
        if (b && (x < b.min[0] || x > b.max[0] || z < b.min[1] || z > b.max[1])) continue;
        expect(ringHolds(ring, x, z), `${box.sourceId} at ${x.toFixed(1)}, ${z.toFixed(1)}`).toBe(true);
      }
    });
  }

  it('leaves the yard between two wings out', () => {
    const map = open('pump_tower');
    const wing = (id: string, x: number, z: number, w: number, d: number) => ({ id, kind: 'block', position: [x, 0, z], size: [w, 4, d] });
    const blocks = map.entities.filter((e) => e.kind === 'block');
    const proto = blocks[0]!;
    const entities = [wing('a', 0, 0, 60, 8), wing('b', -26, 30, 8, 60), wing('c', 26, 30, 8, 60)].map((w) => ({ ...proto, ...w, rotation: 0, yaw: undefined, pitch: undefined, roll: undefined }) as unknown as typeof proto);
    const ring = fitOutline({ ...map, bounds: null, terrain: null, classicStructure: { ...map.classicStructure, tiles: [] }, entities })!;
    expect(ringHolds(ring, 0, 0)).toBe(true);
    expect(ringHolds(ring, 26, 50)).toBe(true);
    expect(ringHolds(ring, 0, 40)).toBe(false);
    expect(ring.length).toBeLessThan(14);
  });
});

describe('what is wrong while drawing', () => {
  const map = open('pump_tower');
  const outline = rectRing(map.bounds!);
  it('nothing, with the rectangle there is', () => {
    expect(drawnAreaIssues(map, { outline, closed: [] })).toEqual([]);
  });
  it('agrees with what a match will ask', () => {
    const big = open('sandfall_colosseum');
    const ring = fitOutline(big)!.map(([x, z]): [number, number] => [x * 0.7, z * 0.7]);
    const points: [number, number][] = [[-20.3, -20.3], [20.3, -20.3], [20.3, 20.3], [-20.3, 20.3]];
    const closed = [{ points, from: -1, to: 4 }];
    const index = new PlayAreaIndex({ outline: ring, closed });
    const out = new Set(drawnAreaIssues(big, { outline: ring, closed }).flatMap((i) => ('ids' in i ? i.ids : [])));
    expect(out.size).toBeGreaterThan(3);
    for (const e of big.entities) if (out.has(e.id) || e.kind === 'spawn') expect(index.inside(e.position[0], e.position[1] + 0.05, e.position[2]), e.id).toBe(!out.has(e.id));
  });
  it('the starts a side leaves out, by kind (on the line counts as out)', () => {
    const half = outline.map(([x, z]): [number, number] => [Math.min(x, 0), z]);
    const issues = drawnAreaIssues(map, { outline: half, closed: [] });
    const starts = issues.find((i) => i.kind === 'outside' && i.what === 'spawn');
    expect(starts && 'ids' in starts ? starts.ids.length : 0).toBe(map.entities.filter((e) => e.kind === 'spawn' && e.position[0] >= 0).length);
  });
  it('a start in a closed area counts only between its heights', () => {
    const s = map.entities.find((e) => e.kind === 'spawn')!;
    const [x, y, z] = s.position;
    const points: [number, number][] = [[x - 3, z - 3], [x + 3, z - 3], [x + 3, z + 3], [x - 3, z + 3]];
    expect(drawnAreaIssues(map, { outline, closed: [{ points, from: y + 2.5, to: y + 6 }] }).filter((i) => i.kind === 'outside' && i.what === 'spawn')).toEqual([]);
    expect(drawnAreaIssues(map, { outline, closed: [{ points, from: y - 0.5, to: y + 3 }] })).toContainEqual(expect.objectContaining({ kind: 'outside', what: 'spawn' }));
    expect(drawnAreaIssues(map, { outline, closed: [{ points, from: y, to: y + 1 }] })).toContainEqual({ kind: 'height', area: 0 });
  });
  it('the lines that cross, and then nothing else', () => {
    const [a, b, c, d] = outline as [[number, number], [number, number], [number, number], [number, number]];
    expect(drawnAreaIssues(map, { outline: [a, c, b, d], closed: [] })).toEqual([expect.objectContaining({ kind: 'line', area: -1 })]);
  });
  it('is quick enough to ask at every step of a drag, on the largest map', () => {
    const big = open('st_johns');
    const ring = fitOutline(big)!;
    const times = Array.from({ length: 9 }, () => {
      const t = performance.now();
      drawnAreaIssues(big, { outline: ring, closed: [] });
      return performance.now() - t;
    }).sort((p, q) => p - q);
    expect(times[4]).toBeLessThan(16);
  });
});
