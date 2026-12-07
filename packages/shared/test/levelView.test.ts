import { describe, expect, it } from 'vitest';
import { LEVEL_GLIDE_SECONDS, LEVEL_GRID_FADE, dashSegments, glideAt, gridFade, outlineCentre, previewOutline } from '../src/editor/levelView.ts';

describe("MapMaker's level view (editor/levelView.ts)", () => {
  it('fades the grid a few bays from the pointer, smoothly', () => {
    expect(gridFade(0)).toBe(1);
    expect(gridFade(LEVEL_GRID_FADE.solid)).toBe(1);
    expect(gridFade(LEVEL_GRID_FADE.gone)).toBe(0);
    expect(gridFade(100)).toBe(0);
    const mid = gridFade((LEVEL_GRID_FADE.solid + LEVEL_GRID_FADE.gone) / 2);
    expect(mid).toBeCloseTo(0.5, 5);
    // Never rises going out.
    let last = 1;
    for (let d = 0; d < 30; d += 0.5) {
      const v = gridFade(d);
      expect(v).toBeLessThanOrEqual(last + 1e-9);
      last = v;
    }
  });

  it("outlines a drag's bays, a wall run's edges, one edge and one bay on the floor", () => {
    // Bays 1..3 × 1..2: x 0..12, z 0..8, drawn either way round.
    const r = previewOutline({ rect: { x0: 3, y0: 2, x1: 1, y1: 1 } });
    expect(r).toHaveLength(4);
    const xs = r.flatMap(([a, , b]) => [a, b]);
    const zs = r.flatMap(([, a, , b]) => [a, b]);
    expect([Math.min(...xs), Math.max(...xs), Math.min(...zs), Math.max(...zs)]).toEqual([0, 12, 0, 8]);
    expect(previewOutline({ edges: [{ bay: [1, 1], side: 'N' }, { bay: [2, 1], side: 'N' }] })).toEqual([
      [0, 4, 4, 4],
      [4, 4, 8, 4],
    ]);
    expect(previewOutline({ edge: { bay: [2, 3], side: 'E' } })).toEqual([[8, 8, 8, 12]]);
    expect(previewOutline({ edge: { bay: [2, 3], side: 'W' } })).toEqual([[4, 8, 4, 12]]);
    expect(previewOutline({ bay: [0, 0] })).toHaveLength(4);
    expect(previewOutline({})).toEqual([]);
    expect(outlineCentre(r)).toEqual([6, 4]);
    expect(outlineCentre([])).toBeNull();
  });

  it('cuts hidden parts into dashes', () => {
    const d = dashSegments([[0, 0, 4, 0]], 0.6, 0.4);
    expect(d).toHaveLength(4);
    expect(d[0]).toEqual([0, 0, 0.6, 0]);
    expect(d[3]![2]).toBeCloseTo(3.6, 6);
    // Each dash on the line and no longer than a dash.
    for (const [ax, az, bx, bz] of d) {
      expect(az).toBe(0);
      expect(bz).toBe(0);
      expect(bx - ax).toBeLessThanOrEqual(0.6 + 1e-9);
    }
  });

  it('glides a storey in a third of a second, eased', () => {
    expect(glideAt(0)).toBe(0);
    expect(glideAt(LEVEL_GLIDE_SECONDS)).toBe(1);
    expect(glideAt(LEVEL_GLIDE_SECONDS / 2)).toBeCloseTo(0.5, 6);
    expect(glideAt(LEVEL_GLIDE_SECONDS * 0.1)).toBeLessThan(0.1);
  });
});
