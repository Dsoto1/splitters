// A selected building's highlight is one outline of its footprint per level (owner, 2026-12-11), not a box per cell.
import { describe, expect, it } from 'vitest';
import { applyCommand, buildingsOn, newMapDocument, roomCommand, type MapDocument } from '@tiletrigger/shared';
import { bayOutline, buildingBays, footprintOutline, outlineOf } from '../src/editor/footprintOutline.ts';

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

  it('a building is outlined round its 4 m bays on the map, not its grid cells', () => {
    const d = newMapDocument('L');
    let doc: MapDocument = { ...d, classicStructure: { ...d.classicStructure, tiles: [] } };
    const run = (r: ReturnType<typeof roomCommand>) => {
      if ('error' in r) throw new Error(r.error);
      doc = applyCommand(doc, r.command);
    };
    run(roomCommand(doc, { x0: 1, y0: 1, x1: 3, y1: 1 }, 0));
    run(roomCommand(doc, { x0: 1, y0: 2, x1: 1, y1: 3 }, 0));
    const b = buildingsOn(doc)[0]!;
    const bays = buildingBays(b.placement, b.def)!;
    expect(bays.map(([x, y, z]) => `${x},${y},${z}`).sort()).toEqual(['1,1,0', '1,2,0', '1,3,0', '2,1,0', '3,1,0']);
    const boxes = bayOutline(bays, 4);
    // An L: 6 runs × (floor, top) + 6 uprights; map bay 1 spans world 0..4, so the outline reaches 0..12 (and the offset).
    expect(boxes).toHaveLength(6 * 2 + 6);
    expect(Math.min(...boxes.map((q) => q.min[0]))).toBeCloseTo(-0.22 - 0.07, 5);
    expect(Math.max(...boxes.map((q) => q.max[0]))).toBeCloseTo(12 + 0.22 + 0.07, 5);
    expect(Math.max(...boxes.map((q) => q.max[2]))).toBeCloseTo(12 + 0.22 + 0.07, 5);
  });
});
