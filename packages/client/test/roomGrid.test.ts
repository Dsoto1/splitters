import { describe, expect, it } from 'vitest';
import type { WorldBox } from '@tiletrigger/shared';
import { RoomGrid } from '../src/game/roomGrid.ts';
import { RoomSpace } from '../src/game/roomSpace.ts';

const space = (boxes: WorldBox[]) => {
  const s = RoomSpace.of(boxes)!;
  return { s, at: (x: number, y: number, z: number, nx = 0, ny = 0, nz = 0) => s.at(x + nx, y + ny, z + nz) };
};

const box = (x0: number, y0: number, z0: number, x1: number, y1: number, z1: number, o: Partial<WorldBox> = {}): WorldBox => ({ min: [x0, y0, z0], max: [x1, y1, z1], kind: 'solid', sourceId: 'a', ...o });
/** A house 10 x 10 m, 3 m high, its roof 0.8 m over the walls, a 1.2 m door in the middle of its south (z 0) wall. */
const house = (o: { roof?: boolean; south?: boolean } = {}): WorldBox[] => [
  box(0, -0.2, 0, 10, 0, 10),
  ...(o.roof === false ? [] : [box(-0.8, 3, -0.8, 10.8, 3.2, 10.8)]),
  box(0, 0, 9.8, 10, 3, 10),
  box(0, 0, 0, 0.2, 3, 10),
  box(9.8, 0, 0, 10, 3, 10),
  ...(o.south === false ? [] : [box(0, 0, 0, 4.4, 3, 0.2), box(5.6, 0, 0, 10, 3, 0.2)]),
];

describe('RoomGrid (LOW-SUN-INDOORS prototype)', () => {
  it('a room is indoors, the wall outside under its eaves is not', () => {
    const g = space(house());
    expect(g.at(2, 0.6, 5)).toBeGreaterThan(0.9);
    expect(g.at(0.2 + 0.6, 1.5, 5)).toBeGreaterThan(0.9);
    expect(g.at(-0.6, 1.5, 5)).toBeLessThan(0.1);
    expect(g.at(5, 3.8, 5)).toBeLessThan(0.1);
    expect(g.at(-20, 1, 5)).toBeLessThan(0.1);
  });

  it('fades in through a doorway within two metres, never up and down again', () => {
    const g = space(house());
    const way = Array.from({ length: 13 }, (_, i) => g.at(5, 0.6, -1.5 + i * 0.5));
    expect(way[0]).toBeLessThan(0.1);
    expect(way[12]).toBeGreaterThan(0.9);
    for (let i = 1; i < way.length; i++) expect(way[i]).toBeGreaterThanOrEqual(way[i - 1]!);
    expect(way.some((v) => v > 0 && v < 1)).toBe(true);
  });

  it('a window lets nothing in over its sill', () => {
    const wall = [box(0, 0, 0, 4.4, 3, 0.2), box(5.6, 0, 0, 10, 3, 0.2), box(4.4, 0, 0, 5.6, 1, 0.2)];
    const g = space([...house({ south: false }), ...wall]);
    expect(g.at(5, 0.6, 1)).toBeGreaterThan(0.9);
    expect(g.at(5, 1.5, 0.8)).toBeGreaterThan(0.9);
    expect(g.at(5, 0.6, -0.6)).toBeLessThan(0.1);
  });

  it("a window's sill holds wherever the grid's cells happen to fall, a doorstep never does", () => {
    for (let k = 0; k < 10; k++) {
      const up = k / 20, at = (b: WorldBox): WorldBox => ({ ...b, min: [b.min[0], b.min[1] + up, b.min[2]], max: [b.max[0], b.max[1] + up, b.max[2]] });
      const low = box(-3, -2, -3, -2, -1.9, -2);
      const front = (sill: number) => [low, ...[...house({ south: false }), box(0, 0, 0, 4.4, 3, 0.2), box(5.6, 0, 0, 10, 3, 0.2), box(4.4, 0, 0, 5.6, sill, 0.2)].map(at)];
      expect(space(front(0.9)).at(5, 1.6 + up, 0.8), `sill, ${up} m up`).toBeGreaterThan(0.9);
      expect(space(front(0.2)).at(5, 1.6 + up, 0.4), `doorstep, ${up} m up`).toBeLessThan(0.8);
    }
  });

  it('is as far in along a slant as straight ahead: an edge of light runs round, not in a diamond', () => {
    // A canopy 12 m square on nothing: from a side's middle and from the corner the same way in gives the same light.
    const g = space([box(-10, -0.2, -10, 22, 0, 22), box(0, 3, 0, 12, 3.2, 12)]);
    for (const d of [1, 1.25, 1.5, 1.75, 2]) expect(Math.abs(g.at(6, 0.6, d) - g.at(d, 0.6, 6))).toBeLessThan(0.01);
    const row = Array.from({ length: 21 }, (_, i) => g.at(6, 0.6, i * 0.125));
    for (let i = 1; i < row.length; i++) expect(row[i]! - row[i - 1]!).toBeLessThan(0.2);
    for (let x = 3; x < 9; x += 0.1) expect(g.at(x, 0.6, 1.5)).toBeCloseTo(g.at(6, 0.6, 1.5), 5);
  });

  it('without a roof it is outdoors; with a side open only the edge is', () => {
    expect(space(house({ roof: false })).at(5, 0.6, 5)).toBeLessThan(0.1);
    const barn = space(house({ south: false }));
    expect(barn.at(5, 0.6, -0.6)).toBeLessThan(0.1);
    expect(barn.at(5, 0.6, 5)).toBeGreaterThan(0.9);
  });

  it('a turned house keeps the sun out too', () => {
    const turn = (b: WorldBox): WorldBox => {
      const a = 0.6, cx = (b.min[0] + b.max[0]) / 2 - 5, cz = (b.min[2] + b.max[2]) / 2 - 5;
      const x = cx * Math.cos(a) + cz * Math.sin(a), z = -cx * Math.sin(a) + cz * Math.cos(a);
      const hx = (b.max[0] - b.min[0]) / 2, hz = (b.max[2] - b.min[2]) / 2;
      return { ...b, min: [x - hx, b.min[1], z - hz], max: [x + hx, b.max[1], z + hz], yaw: a };
    };
    const g = space(house().map(turn));
    for (const [x, z] of [[0, 0], [2.5, 1], [-2.5, 1], [1, 3], [-1, 3]] as const) {
      const a = 0.6;
      expect(g.at(x * Math.cos(a) + z * Math.sin(a), 0.6, -x * Math.sin(a) + z * Math.cos(a))).toBeGreaterThan(0.9);
    }
  });

  it('the wall between a room and the open blends in nothing from its other side', () => {
    const g = space(house());
    for (let y = 0.7; y < 2.4; y += 0.3) for (let z = 1; z < 9; z += 0.7) {
      expect(g.at(0.2 + 0.6, y, z), `inside ${y} ${z}`).toBeGreaterThan(0.93);
      expect(g.at(-0.6, y, z), `outside ${y} ${z}`).toBeLessThan(0.08);
    }
    expect(g.at(2, 3 - 0.6, 5)).toBeGreaterThan(0.93);
    expect(g.at(5, 3.2 + 0.6, 5)).toBeLessThan(0.08);
    expect(g.at(500, 1, -300)).toBe(0);
    expect(RoomSpace.of([])).toBe(null);
  });

  it('in blocks it says what the whole picture says, everywhere, and is smaller', () => {
    const far = house().map((b) => ({ ...b, min: [b.min[0] + 70, b.min[1] + 6, b.min[2] + 40] as [number, number, number], max: [b.max[0] + 70, b.max[1] + 6, b.max[2] + 40] as [number, number, number] }));
    const boxes = [...house(), ...far, box(20, 0, 20, 60, 20, 60)];
    const v = new RoomGrid(boxes).volume()!;
    const s = RoomSpace.of(boxes)!;
    const [w, h, d] = v.size;
    const whole = (x: number, y: number, z: number): number => {
      const c = [(y - v.origin[1]) / v.cell[1] - 0.5, (z - v.origin[2]) / v.cell[2] - 0.5, (x - v.origin[0]) / v.cell[0] - 0.5];
      let sum = 0;
      for (let k = 0; k < 8; k++) {
        const at = c.map((q, a) => Math.floor(q) + ((k >> a) & 1));
        const share = c.reduce((m, q, a) => m * ((k >> a) & 1 ? q - Math.floor(q) : 1 - (q - Math.floor(q))), 1);
        if (at[0]! >= 0 && at[1]! >= 0 && at[2]! >= 0 && at[0]! < w && at[1]! < h && at[2]! < d) sum += share * v.data[(at[2]! * h + at[1]!) * w + at[0]!]!;
      }
      return sum / 255;
    };
    let seed = 7, off = 0;
    const r = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    for (let i = 0; i < 40000; i++) {
      const p = [v.origin[0] + r() * d * 0.5, v.origin[1] + r() * w * 0.5, v.origin[2] + r() * h * 0.5] as const;
      off = Math.max(off, Math.abs(whole(...p) - s.at(...p)));
    }
    expect(off).toBeLessThan(0.02);
    expect(s.bytes).toBeLessThan(v.data.length / 2);
  });
});
