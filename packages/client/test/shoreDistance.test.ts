import { describe, expect, it } from 'vitest';
import { shoreDistances } from '../src/game/shoreDistance.ts';

/** A grid from a rule: `cols` × `rows` points, 2 m apart. */
const grid = (cols: number, rows: number, depth: (i: number, j: number) => number) => Array.from({ length: cols * rows }, (_, n) => depth(n % cols, Math.floor(n / cols)));

describe('how far water is from a shore (SHALLOW-WHITE)', () => {
  it('grows away from a beach, and the first wet point counts as on it', () => {
    // Dry at column 0, then 0.1 m deeper a column; the far edges are deep enough to be no shore.
    const d = shoreDistances(grid(12, 9, (i, j) => (i === 0 ? 0 : j === 0 || j === 8 || i === 11 ? 3 : i * 0.1)), 12, 9, 2, 2, 0.45);
    const row = Array.from(d.slice(4 * 12, 5 * 12));
    expect(row.slice(0, 5)).toEqual([0, 0, 2, 4, 6]);
  });

  it('is far from everywhere in the middle of a wide shallow sheet, and none at its own shallow edge', () => {
    const d = shoreDistances(grid(21, 21, () => 0.15), 21, 21, 2, 2, 0.45);
    expect(d[10 * 21 + 10]).toBeGreaterThan(15);
    expect(d[10 * 21]).toBe(0);
  });

  it("takes a sea's deep edge for no shore, and stays a plain number where there is none", () => {
    const d = shoreDistances(grid(6, 6, () => 4), 6, 6, 4, 4, 0.45);
    expect(Array.from(d).every((x) => x === 1000)).toBe(true);
  });

  it('measures round a rock standing in it, slantwise too', () => {
    const d = shoreDistances(grid(11, 11, (i, j) => (i === 5 && j === 5 ? 0 : 1)), 11, 11, 2, 2, 0.45);
    expect(d[5 * 11 + 7]).toBeCloseTo(2);
    expect(d[7 * 11 + 7]).toBeCloseTo(Math.hypot(2, 2));
    expect(d[3 * 11 + 3]).toBeCloseTo(d[7 * 11 + 7]!);
  });

  it("counts metres from a sheet's own shallow edge, whatever the grid's cells measure", () => {
    // 4 m along, 1 m across: Shingle Point's sea.
    const d = shoreDistances(grid(9, 12, (_i, j) => (j === 11 ? 5 : 0.1)), 9, 12, 4, 1, 0.45);
    expect(Array.from({ length: 5 }, (_, j) => d[j * 9 + 4])).toEqual([0, 1, 2, 3, 4]);
  });
});
