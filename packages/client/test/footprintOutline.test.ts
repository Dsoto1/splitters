// A selected building's highlight is one outline of its footprint per level (owner, 2026-12-11), not a box per cell.
import { describe, expect, it } from 'vitest';
import { applyCommand, buildingsOn, newMapDocument, roomCommand, type MapDocument } from '@tiletrigger/shared';
import { aboveOutline, bayOutline, buildingBays, footprintOutline, outlineOf, type AboveBox } from '../src/editor/footprintOutline.ts';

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

// The levels above the one being edited are cut away and drawn as faint lines (owner, 2026-12-11: "make the upper
// level cages fainter"): one outline per building and level, not every box's twelve edges.
describe('aboveOutline', () => {
  const box = (sourceId: string, level: number, min: number[], max: number[]): AboveBox => ({ sourceId, level, min, max });
  // A 2 × 1 bay building ('b1'), three storeys (levels 0, 1, 2), edited on Ground: many wall boxes on levels 1 and 2.
  const bays: [number, number, number][] = [];
  for (const z of [0, 1, 2]) for (const x of [1, 2]) bays.push([x, 1, z]);
  const walls: AboveBox[] = [];
  for (const z of [1, 2]) for (let i = 0; i < 10; i++) walls.push(box(`sp_b1_${z * 10 + i}`, z, [i * 0.8, z * 4, 0], [i * 0.8 + 0.8, z * 4 + 4, 0.2]));
  const baysOf = (id: string) => (id === 'b1' ? bays : null);

  it("a building: its bays' outline on each cut-away level, whatever its box count", () => {
    const lines = aboveOutline(walls, 0, 4, baysOf);
    // A rectangle: 4 runs at each level's floor, one top line round level 2 (level 1's top is level 2's floor), 4 uprights a level.
    expect(lines).toHaveLength(4 * 2 + 4 + 4 * 2);
    expect(new Set(lines.map((l) => l.level))).toEqual(new Set([1, 2]));
    // Ground's bays (being edited) draw nothing: every line is at level 1's floor or above.
    for (const l of lines) expect(Math.min(l.a[1], l.b[1])).toBeGreaterThanOrEqual(4);
    // Each a line along one axis.
    for (const l of lines) expect([0, 1, 2].filter((i) => l.a[i] !== l.b[i])).toHaveLength(1);
    // Edited on level 1: only level 2's outline.
    expect(new Set(aboveOutline(walls.filter((w) => w.level === 2), 1, 4, baysOf).map((l) => l.level))).toEqual(new Set([2]));
  });

  it('pieces on a level the building has no bays on, and loose boxes: one box per piece and level', () => {
    const parapet = [box('sp_b1_90', 3, [0, 12, 0], [1, 12.5, 1]), box('sp_b1_91', 3, [6, 12, 6], [8, 12.6, 8])];
    const lines = aboveOutline([...walls, ...parapet, box('blk1', 1, [20, 4, 20], [21, 5, 21]), box('blk1', 1, [22, 4, 20], [23, 5, 21]), box('crate', 2, [30, 8, 30], [31, 9, 31])], 0, 4, baysOf);
    const extra = lines.filter((l) => l.level === 3 || Math.max(l.a[0], l.b[0]) >= 20);
    // The parapet: one box round both pieces (12 edges); the block's two pieces on level 1: one box; the crate: one.
    expect(extra).toHaveLength(36);
    const parapetLines = lines.filter((l) => l.level === 3);
    expect(Math.max(...parapetLines.flatMap((l) => [l.a[0], l.b[0]]))).toBe(8);
    expect(Math.min(...parapetLines.flatMap((l) => [l.a[0], l.b[0]]))).toBe(0);
  });
});
