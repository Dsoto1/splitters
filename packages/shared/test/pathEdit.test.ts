// pathWithLength (MapMaker's Paths pane, "Length"): a path made longer or shorter at its last point. pathEndJoin: what an end in hand is joined to.
import { describe, expect, it } from 'vitest';
import { MapPath, endJoin, newTerrain, pathEndJoin, pathGeometry, pathJoins, pathWithLength, terrainHeightAt, type MapPath as Path } from '../src/index.ts';

const path = (points: [number, number, number][], extra: Partial<Path> = {}): Path => MapPath.parse({ id: 'p', points, ...extra });
const len = (p: Path) => pathGeometry(p).length;
const ok = (r: Path | { error: string }): Path => {
  if ('error' in r) throw new Error(r.error);
  return r;
};

describe('pathWithLength', () => {
  const bend = path([[0, 0, 0], [20, 0, 0], [40, 0, 10], [60, 0, 30], [60, 0, 60]]);

  it('makes a path shorter along its own line: the points past the cut go, the start stays', () => {
    const before = len(bend);
    const r = ok(pathWithLength(bend, 35));
    expect(len(r)).toBeCloseTo(35, 0);
    expect(r.points[0]).toEqual(bend.points[0]);
    expect(r.points[1]).toEqual(bend.points[1]);
    expect(r.points.length).toBeLessThan(bend.points.length);
    // The new end is near where the old line was 35 m along.
    const cut = pathGeometry(bend).at(35);
    const end = r.points[r.points.length - 1]!;
    expect(Math.hypot(end[0] - cut.x, end[2] - cut.z)).toBeLessThan(3);
    expect(before).toBeGreaterThan(35);
  });

  it('makes a path longer straight on from its end, keeping every point it had', () => {
    const before = len(bend);
    const r = ok(pathWithLength(bend, before + 40));
    expect(len(r)).toBeCloseTo(before + 40, 0);
    expect(r.points.slice(0, bend.points.length)).toEqual(bend.points);
    expect(r.points).toHaveLength(bend.points.length + 1);
    const end = r.points[r.points.length - 1]!;
    // It ran on north (+z), the way the last stretch ran.
    expect(end[2]).toBeGreaterThan(90);
    expect(Math.abs(end[0] - 60)).toBeLessThan(8);
  });

  it('moves the last point for a small change, and leaves the path alone when the length is the same', () => {
    const before = len(bend);
    const r = ok(pathWithLength(bend, before + 1));
    expect(r.points).toHaveLength(bend.points.length);
    expect(len(r)).toBeCloseTo(before + 1, 0);
    expect(pathWithLength(bend, before)).toBe(bend);
  });

  it('works on a path of two points, and shortens down to two', () => {
    const straight = path([[0, 0, 0], [30, 0, 0]]);
    expect(len(ok(pathWithLength(straight, 12)))).toBeCloseTo(12, 1);
    expect(len(ok(pathWithLength(straight, 80)))).toBeCloseTo(80, 1);
    const short = ok(pathWithLength(bend, 5));
    expect(short.points).toHaveLength(2);
    expect(len(short)).toBeCloseTo(5, 0);
  });

  it('sets the new end on the ground', () => {
    const t = newTerrain(200);
    const hill = { ...t, heights: t.heights.map((_, i) => (i % t.cols) * 0.5) };
    const r = ok(pathWithLength(path([[0, 0, 0], [20, 0, 0]]), 50, hill));
    const end = r.points[r.points.length - 1]!;
    expect(end[1]).toBeCloseTo(terrainHeightAt(hill, end[0], end[2])!, 1);
    expect(end[1]).not.toBe(0);
  });

  it('refuses a loop, and a length under two metres', () => {
    expect(pathWithLength(path([[0, 0, 0], [20, 0, 0], [20, 0, 20]], { closed: true }), 30)).toHaveProperty('error');
    expect(pathWithLength(bend, 1)).toHaveProperty('error');
    expect(pathWithLength(bend, Number.NaN)).toHaveProperty('error');
  });
});

describe('pathEndJoin', () => {
  const road = path([[0, 0, 0], [30, 0, 0], [60, 0, 0]], { id: 'road', width: 6, style: 'asphalt' });
  /** A walk (`width`) that comes straight down to the road's side and ends `gap` (m) short of its edge. */
  const walk = (gap: number, width = 2, extra: Partial<Path> = {}) => path([[20, 0, 40], [20, 0, 3 + gap]], { id: 'walk', width, ...extra });

  it('is within a metre of the edge, or half the width of the path that ends, and not a hair further', () => {
    for (const [width, reach] of [[1.2, 1], [2, 1], [3, 1.5], [5, 2.5]] as const) {
      const to = pathEndJoin([road], walk(reach - 0.01, width), 1)!;
      expect(to.on).toBe(road);
      expect(to.at[2]).toBeCloseTo(3, 2);
      expect(to.path.points[1]).toEqual(to.at);
      expect(pathEndJoin([road], walk(reach + 0.01, width), 1)).toBeNull();
    }
    // An end on the road, or a little past it, is joined at the edge it comes to; one well past it crosses.
    for (const z of [2, 0, -3, -3.9]) expect(pathEndJoin([road], walk(z - 3), 1)!.at[2]).toBeCloseTo(3, 2);
    expect(pathEndJoin([road], walk(-4.1 - 3), 1)).toBeNull();
  });

  it('is an open end of a drawn path, and what it joins is drawn too', () => {
    const at = walk(0.5);
    expect(pathEndJoin([road], at, 0)).toBeNull();
    expect(pathEndJoin([road], { ...at, uses: ['route'] }, 1)).toBeNull();
    expect(pathEndJoin([{ ...road, uses: ['route'] }], at, 1)).toBeNull();
    const loop = path([[20, 0, 40], [10, 0, 40], [20, 0, 3.5]], { closed: true, width: 2 });
    expect(pathEndJoin([road], loop, 2)).toBeNull();
  });

  it('sits on the ground', () => {
    const t = newTerrain(200);
    const hill = { ...t, heights: t.heights.map((_, i) => (i % t.cols) * 5) };
    const to = pathEndJoin([road], walk(0.5), 1, hill)!;
    expect(to.at[1]).toBeCloseTo(terrainHeightAt(hill, 20, 3)!, 1);
  });

  it('is what the map is drawn with, wherever an end is put; and put there it is drawn joined there', () => {
    let v = 7;
    const next = (a: number, b: number) => a + ((b - a) * (v = (v * 1103515245 + 12345) % 2147483648)) / 2147483648;
    const styles = ['asphalt', 'cobble', 'dirt', 'planks'] as const;
    let [joined, moved] = [0, 0];
    for (let n = 0; n < 60; n++) {
      const paths = Array.from({ length: 5 }, (_, i) => {
        let [x, z, turn] = [next(-40, 40), next(-40, 40), next(0, 6)];
        const points = Array.from({ length: 3 }, (): [number, number, number] => {
          turn += next(-0.9, 0.9);
          return [(x += 14 * Math.sin(turn)), 0, (z += 14 * Math.cos(turn))];
        });
        return path(points, { id: `p${i}`, width: [1.5, 3, 5, 8][Math.floor(next(0, 4))]!, style: styles[Math.floor(next(0, 4))]! });
      });
      for (const [i, p] of paths.entries()) {
        const q = paths[(i + 1) % 5]!.points[Math.floor(next(0, 3))]!;
        const put = { ...p, points: [...p.points.slice(0, 2), [q[0] + next(-4, 4), 0, q[2] + next(-4, 4)] as [number, number, number]] };
        const list = (as: Path) => paths.map((o) => (o === p ? as : o));
        const [to, drawn] = [pathEndJoin(paths, put, 2), endJoin(put, 1, pathJoins(list(put)))];
        expect(to?.on.id).toBe(drawn?.on.id);
        if (!to || !drawn) continue;
        joined++;
        expect(Math.hypot(to.at[0] - drawn.at[0], to.at[2] - drawn.at[2])).toBeLessThan(0.01);
        if (to.path === put) continue;
        moved++;
        const then = endJoin(to.path, 1, pathJoins(list(to.path)))!;
        expect([then.on.id, then.end]).toEqual([to.on.id, to.end]);
        expect(Math.hypot(then.at[0] - to.at[0], then.at[2] - to.at[2])).toBeLessThan(0.3);
      }
    }
    expect([joined > 100, moved > 0.8 * joined]).toEqual([true, true]);
  });
});
