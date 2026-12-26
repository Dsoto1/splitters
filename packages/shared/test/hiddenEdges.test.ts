import { describe, expect, it } from 'vitest';
import { updateVisibleFaces, visibleFaces, type RenderFace, type WorldBox } from '../src/index.ts';
import { planeGeometry } from '../src/map/faces.ts';
import { block, dice, doubled, rayFault, shines, turned, type V } from './drawnFaces.ts';

// HIDDEN-EDGES. A curve is made of straight pieces that reach into one another. The end of each lies hidden in the next, and
// came through it as a line one pixel wide (docs/LOOK.md, "No flicker: coplanar faces").

/** A block of this size round a point, turned, tilted and rolled. */
const piece = (at: V, size: V, yaw = 0, pitch = 0, roll = 0, kind: WorldBox['kind'] = 'solid'): WorldBox => ({
  min: at.map((v, k) => v - size[k]! / 2) as V,
  max: at.map((v, k) => v + size[k]! / 2) as V,
  kind,
  sourceId: 't',
  ...(yaw ? { yaw } : {}),
  ...(pitch ? { pitch } : {}),
  ...(roll ? { roll } : {}),
});
/** Pieces round a circle: each `long` m along it. */
const ring = (n: number, radius: number, size: V, step = (2 * Math.PI) / n): WorldBox[] =>
  Array.from({ length: n }, (_, i) => piece([Math.sin(i * step) * radius, 1.5, Math.cos(i * step) * radius], size, i * step));

/** A slab of a roof, 20 cm thick, down from a ridge along x at y 3: its upper edge right on it. */
const slope = (down: number, side: 1 | -1): WorldBox => {
  const up: V = [0, Math.sin(down), -side * Math.cos(down)];
  const out: V = [0, Math.cos(down), side * Math.sin(down)];
  return piece([0, 1, 2].map((k) => (k === 1 ? 3 : 0) - up[k]! * 1.6 - out[k]! * 0.1) as V, [8, 0.2, 3.2], 0, -side * down);
};

const CURVES: Record<string, WorldBox[]> = {
  // Eight slabs of a road's deck, ten degrees on each, their ends lapping.
  'a bent deck': ring(8, 30, [6.2, 0.4, 7], Math.PI / 18),
  'a round wall': ring(16, 5, [2.05, 3, 0.3]),
  // Eleven stones over an opening of 4 m, each turned a tenth of the half circle on.
  'an arch': Array.from({ length: 11 }, (_, i) => {
    const a = (i / 10) * Math.PI;
    return piece([Math.cos(a) * 2.1, 2 + Math.sin(a) * 2.1, 0], [0.2, 0.7, 0.3], 0, 0, a);
  }),
  'a ridge': [slope(0.6, 1), slope(0.6, -1)],
  'two squares crossed': [piece([0, 0.5, 0], [2, 1, 2]), piece([0, 0.5, 0], [2, 1, 2], Math.PI / 4)],
};

/** Every box's six sides, as if it stood alone. */
const alone = (boxes: readonly WorldBox[]): RenderFace[] => boxes.flatMap((b, box) => visibleFaces([b]).map((f) => ({ ...f, box })));

describe('the end of a piece inside the next one', () => {
  for (const [name, boxes] of Object.entries(CURVES)) {
    it(`doesn't come through: ${name}`, () => {
      const faces = visibleFaces(boxes);
      const lines = shines(boxes, alone(boxes), 7, 6000).length;
      expect(lines).toBeGreaterThan(30);
      // (A pixel or two at a corner may be left.)
      expect(shines(boxes, faces, 7, 6000).length).toBeLessThanOrEqual(lines / 40);
      expect(rayFault(boxes, faces, 11, 3000)).toBeNull();
      expect(doubled(boxes, faces)).toEqual([]);
    });
  }

  it('is cut half a millimetre under the surface it ends at, and the pieces of one face lap', () => {
    // A slab 20 cm deep lies across the end of one turned 30 degrees, their tops level.
    const boxes = [piece([0, 0, 0], [6, 0.2, 2]), piece([2.5, 0, 1.5], [1, 0.2, 3], 0.5)];
    const faces = visibleFaces(boxes).filter((f) => f.box === 1 && Math.abs(f.normal[1]) < 0.1);
    const inside = faces.flatMap((f) => f.corners).filter((p) => Math.abs(p[0]) < 3 - 1e-6 && Math.abs(p[2]) < 1 - 1e-6);
    // What still lies in the first slab lies right at its front, and somebody's edge does.
    expect(inside.length).toBeGreaterThan(1);
    for (const p of inside) expect(1 - Math.abs(p[2])).toBeLessThan(0.00075);
    for (const p of inside) expect(1 - Math.abs(p[2])).toBeGreaterThan(0.00025);
    // One that stands up out of the slab as well is cut along its top and its front: what is left of a side is in pieces.
    const { planeOf, to2, intersect, width, area2 } = planeGeometry;
    const byPlane = new Map<string, RenderFace[]>();
    for (const f of visibleFaces([boxes[0]!, piece([2, 0.2, 1.5], [1, 0.6, 3], 0.5)]).filter((g) => g.box === 1)) {
      const key = f.normal.map((v) => v.toFixed(6)).join();
      byPlane.set(key, [...(byPlane.get(key) ?? []), f]);
    }
    let laps = 0;
    for (const list of byPlane.values()) {
      const pl = planeOf(list[0]!.normal, list[0]!.corners[0]!);
      const flat = list.map((f) => f.corners.map((c) => to2(pl, c)));
      flat.forEach((p, i) =>
        flat.slice(i + 1).forEach((q) => {
          const hit = intersect(p, q);
          if (hit.length < 3 || Math.abs(area2(hit)) < 1e-6) return;
          laps++;
          expect(width(hit)).toBeGreaterThan(0.0003);
          expect(width(hit)).toBeLessThan(0.0005);
        }),
      );
    }
    expect(laps).toBeGreaterThan(0);
  });

  it('leaves no strip along a joint that two boxes hide together, and no sliver beside what it cuts off', () => {
    const { planeOf, to2, width } = planeGeometry;
    // The narrowest piece of the last box.
    const least = (boxes: WorldBox[]) =>
      Math.min(...visibleFaces(boxes).filter((f) => f.box === boxes.length - 1).map((f) => width(f.corners.map((c) => to2(planeOf(f.normal, f.corners[0]!), c)))));
    // Two boards side by side; a turned one in both of them, 1 cm short of their tops, that comes out below.
    const boards = [-1, 1].map((x) => piece([x, 1, 0], [2, 2, 0.4]));
    expect(least([...boards, piece([0, 0.745, 0], [1, 2.49, 0.1], 0.3)])).toBeGreaterThan(0.09);
    // A tilted slab, half of it in a block tilted alike and half in an upright one, whose front it ends 1.5 cm short of.
    const end: V = [0, 1.3 - Math.sin(0.3) * 1.5, 0.47 - Math.cos(0.3) * 1.5];
    const alike = piece([-1, end[1] + Math.sin(0.3) * 0.2, end[2] + Math.cos(0.3) * 0.2], [2, 0.6, 3], 0, 0.3);
    expect(least([alike, piece([1, 1, 0], [2, 2, 1]), piece(end, [2, 0.1, 3], 0, 0.3)])).toBeGreaterThan(0.09);
    // One whose top is cut near a corner: by the shorter cut first, a strip 0.8 mm wide stayed beside it.
    expect(least([piece([0, 0, 0], [3.5, 0.9, 3.5]), piece([-0.7, 0.1, 1.9], [2.5, 0.7, 0.5], 0.8)])).toBeGreaterThan(0.09);
  });

  it('stays where it shows nowhere: deeper in, or right under where the piece itself comes out', () => {
    const floor = piece([0, -0.2, 0], [8, 0.4, 8]);
    const sides = (b: WorldBox) => visibleFaces([floor, b]).filter((f) => f.box === 1 && Math.abs(f.normal[1]) < 0.1);
    // A wall that stands 3 mm deep in a floor turned another way: its sides whole, its foot gone.
    const wall = piece([0, 1.497, 0], [3, 3, 0.2], 0.4, 0, 0, 'wall');
    expect(sides(wall).map((f) => f.corners.length)).toEqual([4, 4, 4, 4]);
    expect(Math.min(...sides(wall).flatMap((f) => f.corners.map((p) => p[1])))).toBeCloseTo(-0.003, 6);
    expect(visibleFaces([floor, wall]).some((f) => f.box === 1 && f.normal[1] < -0.9)).toBe(false);
    // A beam end 10 cm deep in the side of a turned block.
    const beam = piece([5.9, -0.2, 0], [4, 0.1, 0.1], 0.3);
    const ends = visibleFaces([floor, beam]).filter((f) => f.box === 1);
    expect(ends.every((f) => f.corners.length === 4)).toBe(true);
  });

  it("isn't drawn at all where it is hidden whole, by one or by two together", () => {
    const big = piece([0, 0, 0], [4, 4, 4], 0.3);
    expect(visibleFaces([big, piece([0.2, 0.1, 0], [1, 1, 1])]).some((f) => f.box === 1)).toBe(false);
    // Two halves side by side, neither of which holds it alone.
    const halves = [-1, 1].map((x) => piece(turned(0.3, [x, 0, 0]), [2, 4, 4], 0.3));
    expect(visibleFaces([...halves, piece([0, 0, 0], [1, 1, 1])]).some((f) => f.box === 2)).toBe(false);
    expect(visibleFaces([halves[0]!, piece([0, 0, 0], [1, 1, 1])]).some((f) => f.box === 1)).toBe(true);
    // Standing on it isn't inside it: only the foot goes.
    expect(visibleFaces([big, piece([0, 2.5, 0], [1, 1, 1])]).filter((f) => f.box === 1)).toHaveLength(5);
  });

  it('leaves no hole and nothing standing out in blocks thrown together at any turn', () => {
    for (let seed = 1; seed <= 60; seed++) {
      const r = dice(seed * 101);
      const some = (lo: number, hi: number) => lo + r() * (hi - lo);
      const boxes = Array.from({ length: 6 }, () => {
        const tilt = r() < 0.4;
        return piece([some(-1, 1), some(-0.6, 0.6), some(-1, 1)], [some(0.2, 3), some(0.1, 1.5), some(0.2, 3)], some(0, 3), tilt ? some(-0.7, 0.7) : 0, tilt && r() < 0.5 ? some(-0.7, 0.7) : 0);
      });
      expect(rayFault(boxes, visibleFaces(boxes), seed, 900), `seed ${seed}`).toBeNull();
    }
  });

  it('comes out the same where only one piece of a curve moved', () => {
    const key = (faces: readonly RenderFace[]) => faces.map((f) => `${f.box} ${f.corners.map((c) => c.map((v) => v.toFixed(9)).join()).join(' ')}`).sort();
    const far = Array.from({ length: 40 }, (_, i) => block([40 + i * 3, 0, 0], [42 + i * 3, 2, 1], 'wall', false, 0));
    const before = [...far, ...CURVES['a round wall']!];
    const moved = before.map((b, i) => (i === 45 ? { ...b, min: [b.min[0], b.min[1] + 1, b.min[2]] as V, max: [b.max[0], b.max[1] + 1, b.max[2]] as V } : b));
    const gone = moved.filter((_, i) => i !== 50);
    const first = updateVisibleFaces(null, before);
    const second = updateVisibleFaces(first, moved);
    const third = updateVisibleFaces(second, gone);
    expect([second.full, third.full]).toEqual([false, false]);
    expect(key(second.faces)).toEqual(key(visibleFaces(moved)));
    expect(key(third.faces)).toEqual(key(visibleFaces(gone)));
  });
});
