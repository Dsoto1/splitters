// The board along a flight's open side (map/catalog.ts stairString): plumb ends, a mitre where two flights turn, drawn
// by itself and hiding nothing (St. Jasper's Pryce stair, owner 2027-01-01).
import { describe, expect, it } from 'vitest';
import { buildMapDecor, buildMapGeometry, updateVisibleFaces, visibleFaces, type RenderFace, type Rotation, type TilePlacement, type WorldBox } from '../src/index.ts';
import { makeMap } from './helpers.ts';

const stair = (rotation: Rotation): WorldBox[] => {
  const map = makeMap([{ id: 's', tile: 'core.stairs_side_left', x: 0, y: 0, z: 0, rotation } as TilePlacement], [[-4, 0, -4]]);
  return [...buildMapGeometry(map), ...buildMapDecor(map)];
};
const cross = (f: RenderFace) => {
  const [a, b, c] = f.corners as unknown as [number[], number[], number[]];
  const u = [0, 1, 2].map((i) => b[i]! - a[i]!);
  const v = [0, 1, 2].map((i) => c[i]! - a[i]!);
  return [u[1]! * v[2]! - u[2]! * v[1]!, u[2]! * v[0]! - u[0]! * v[2]!, u[0]! * v[1]! - u[1]! * v[0]!];
};

describe('a stair string', () => {
  it.each([0, 1, 2, 3] as Rotation[])('two flights meet in one mitre, level above and below (turned %i)', (rotation) => {
    const boxes = stair(rotation);
    const faces = visibleFaces(boxes);
    const cut = boxes.flatMap((b, i) => (b.cuts ? [i] : []));
    // Two climbs of two flights: a board and its level corner piece each.
    expect(cut).toHaveLength(8);
    for (const i of cut) expect(boxes[i]!.kind).toBe('trim');
    // One face in each mitre (45 degrees, upright): the two boards' tops run level to its two top corners.
    const mitres = faces.filter((f) => boxes[f.box]!.cuts && Math.abs(f.normal[1]) < 1e-9 && Math.abs(Math.abs(f.normal[0]) - Math.SQRT1_2) < 1e-6);
    expect(mitres).toHaveLength(2);
    for (const m of mitres) {
      const y = Math.max(...m.corners.map((p) => p[1]));
      const top = m.corners.filter((p) => p[1] > y - 1e-6);
      expect(top).toHaveLength(2);
      const level = faces.filter((f) => boxes[f.box]!.cuts && f.normal[1] > 1 - 1e-9 && top.every((p) => f.corners.some((r) => Math.hypot(p[0] - r[0], p[1] - r[1], p[2] - r[2]) < 1e-6)));
      expect(new Set(level.map((f) => f.box)).size).toBe(2);
    }
  });

  it('its faces turn the way they look, and it hides none of what is behind it', () => {
    const boxes = stair(0);
    const faces = visibleFaces(boxes);
    for (const f of faces.filter((g) => boxes[g.box]!.cuts)) {
      const n = cross(f);
      expect(n[0]! * f.normal[0] + n[1]! * f.normal[1] + n[2]! * f.normal[2]).toBeGreaterThan(0);
    }
    const bare = boxes.map((b) => (b.cuts ? { ...b, kind: 'barrier' as const } : b));
    expect(faces.filter((f) => !boxes[f.box]!.cuts)).toEqual(visibleFaces(bare));
  });

  it('an edit redraws it as a whole pass would', () => {
    const was = stair(0);
    const next = was.filter((_, i) => i !== was.findIndex((b) => b.cuts));
    const flatten = (boxes: readonly WorldBox[], faces: readonly RenderFace[]) => faces.map((f) => JSON.stringify([boxes[f.box]!.min, f.corners, f.flat])).sort();
    const got = updateVisibleFaces(updateVisibleFaces(null, was), next);
    expect(flatten(next, got.faces)).toEqual(flatten(next, visibleFaces(next)));
  });
});
