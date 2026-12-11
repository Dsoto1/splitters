// A selected building's highlight is one outline of its footprint per level (owner, 2026-12-11), not a box per cell.
import { describe, expect, it } from 'vitest';
import { footprintOutline, outlineOf } from '../src/editor/footprintOutline.ts';

const set = (cells: [number, number][]) => new Set(cells.map(([x, y]) => `${x},${y}`));

describe('footprintOutline', () => {
  it('a 3 × 2 rectangle: four runs and four corners, whatever its cell count', () => {
    const o = outlineOf(set([[0, 0], [1, 0], [2, 0], [0, 1], [1, 1], [2, 1]]));
    expect(o.runs).toHaveLength(4);
    expect(o.corners).toHaveLength(4);
    expect(o.runs.map((r) => r.to - r.from).sort()).toEqual([2, 2, 3, 3]);
  });

  it('an L: six runs and six corners (one inner), the inner corner set into the notch', () => {
    const o = outlineOf(set([[0, 0], [1, 0], [0, 1]]));
    expect(o.runs).toHaveLength(6);
    expect(o.corners).toHaveLength(6);
    // The inner corner at grid (1, 1): its way out points into the empty cell (1, 1).
    expect(o.corners.find((c) => c.i === 1 && c.j === 1)).toMatchObject({ nx: 1, ny: 1 });
    // The outer corner at (0, 0): out toward -x, -z.
    expect(o.corners.find((c) => c.i === 0 && c.j === 0)).toMatchObject({ nx: -1, ny: -1 });
  });

  it('two storeys alike: one floor line each, one top line, uprights only at the corners', () => {
    const cells: [number, number, number][] = [];
    for (const z of [0, 1]) for (const [x, y] of [[0, 0], [1, 0], [0, 1]] as const) cells.push([x, y, z]);
    const boxes = footprintOutline(cells, 4, 4);
    // 6 runs × (Ground's floor, Level 1's floor, Level 1's top) + 6 corners × 2 levels.
    expect(boxes).toHaveLength(6 * 3 + 6 * 2);
    // Every line sits outside the footprint or on its outline's offset (none inside a cell's middle).
    for (const b of boxes) {
      const cx = (b.min[0] + b.max[0]) / 2;
      const cz = (b.min[2] + b.max[2]) / 2;
      expect(Math.abs(cx - 0) < 1.5 && Math.abs(cz - 0) < 1.5).toBe(false);
    }
    // The outline reaches just past the footprint (x -2..6 for cells 0..1 at 4 m), by the offset.
    expect(Math.min(...boxes.map((b) => b.min[0]))).toBeCloseTo(-2 - 0.22 - 0.07, 5);
    expect(Math.max(...boxes.map((b) => b.max[0]))).toBeCloseTo(6 + 0.22 + 0.07, 5);
  });

  it('a level smaller than the one below gets its own outline and the lower one its top', () => {
    const cells: [number, number, number][] = [[0, 0, 0], [1, 0, 0], [0, 0, 1]];
    const boxes = footprintOutline(cells, 4, 4);
    // Ground: 4 runs × 2 (floor and top, the level above differs) + 4 uprights; Level 1: 4 × 2 + 4.
    expect(boxes).toHaveLength(12 + 12);
  });
});
