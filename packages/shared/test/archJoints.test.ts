import { describe, expect, it } from 'vitest';
import { EDGE_SHAPES } from '../src/content/edgeStyles.generated.ts';
import { blockDoorwayPieces } from '../src/map/blockDoorways.ts';
import { archTrim, edgeArches, edgeTrimBoxes, type ResolvedEdge, type SideTrim } from '../src/map/edgeShapes.ts';

/** The styles with an arch. (A `closed` ring has no joints: test/madeDoors.test.ts looks at the Chapel door's two for gaps.) */
const ARCHED = (Object.keys(EDGE_SHAPES) as ResolvedEdge[]).filter((s) => edgeArches(s).some((a) => !a.closed));

/** Whether a trim box covers the point (u, y) of the side's plane. */
function covers(b: SideTrim, u: number, y: number): boolean {
  const [du, dy] = [u - (b.u0 + b.u1) / 2, y - (b.y0 + b.y1) / 2];
  const [c, s] = [Math.cos(b.tilt ?? 0), Math.sin(b.tilt ?? 0)];
  return Math.abs(du * c + dy * s) <= (b.u1 - b.u0) / 2 && Math.abs(dy * c - du * s) <= (b.y1 - b.y0) / 2;
}

/** Points in the middle of every joint of an arch, from just over its underside to just under the stones' tops. */
function joints(a: { u: readonly [number, number]; y: readonly [number, number]; count: number; band: number }): [number, number][] {
  const [c, rise] = [(a.u[1] - a.u[0]) / 2, a.y[1] - a.y[0]];
  const r = (c * c + rise * rise) / (2 * rise);
  const sweep = Math.asin(Math.min(1, c / r));
  const out: [number, number][] = [];
  for (let i = 1; i < a.count; i++) {
    const at = -sweep + (i * 2 * sweep) / a.count;
    for (let up = 0.01; up < a.band - 0.03; up += 0.02) out.push([(a.u[0] + a.u[1]) / 2 + (r + up) * Math.sin(at), a.y[1] - r + (r + up) * Math.cos(at)]);
  }
  return out;
}

describe('the joints between an arch’s stones', () => {
  it.each(ARCHED)('%s: closed close behind the stones’ faces, on both sides of the wall', (style) => {
    const boxes = edgeTrimBoxes(style, 4, 8, true);
    for (const a of edgeArches(style)) {
      const depth = a.depth ?? 0.06;
      const face = Math.max(...boxes.filter((b) => b.depth !== undefined && b.tilt).map((b) => b.v0));
      for (const [u, y] of joints(a)) {
        const there = boxes.filter((b) => covers(b, u, y));
        // (Seen from the one side and from the other: how far behind the stones' faces the joint ends.)
        const inside = face + depth - Math.max(...there.map((b) => b.v1));
        const outside = Math.min(...there.map((b) => b.v0)) + depth;
        expect(inside, `${style} at ${u.toFixed(2)}, ${y.toFixed(2)}, inside`).toBeLessThan(0.0201);
        expect(outside, `${style} at ${u.toFixed(2)}, ${y.toFixed(2)}, outside`).toBeLessThan(0.0201);
        // It stays a joint: nothing of the arch in it reaches the faces themselves. (The Grand arch's piers stand before its first joints.)
        const own = there.filter((b) => b.tilt);
        expect(face + depth - Math.max(...own.map((b) => b.v1))).toBeGreaterThan(0.01);
        expect(Math.min(...own.map((b) => b.v0)) + depth).toBeGreaterThan(0.01);
      }
    }
  });

  it.each([
    ['too low', [8, 3.45, 0.5] as [number, number, number]],
    ['too narrow', [4.4, 4, 0.5] as [number, number, number]],
  ])('in a block %s for all the stones the underside stays whole, and alone inside the wall where no stone is', (_name, size) => {
    const block = { id: 'b', kind: 'block', shape: 'box', position: [0, 0, 0], size, yaw: 0, material: null, tint: null, behaviour: 'solid', doorways: [{ style: 'arch_segmental', at: 0 }] } as unknown as Parameters<typeof blockDoorwayPieces>[0];
    const { trim } = blockDoorwayPieces(block);
    const [arch] = edgeArches('arch_segmental');
    const r = (2.5 * 2.5 + 0.6 * 0.6) / 1.2;
    let bare = 0;
    for (let u = -Math.min(2.4, size[0] / 2 - 0.15); u <= Math.min(2.4, size[0] / 2 - 0.15); u += 0.1) {
      const y = arch!.y[1] - r + Math.sqrt(r * r - u * u) + 0.03;
      const there = trim.filter((b) => covers(b, u, y));
      const plates = there.filter((b) => b.v0 <= 0 && b.v1 >= 0.5);
      expect(plates.length, `the underside at ${u.toFixed(1)}`).toBeGreaterThan(0);
      if (there.length > plates.length) continue;
      bare++;
      for (const b of plates) if (b.v0 < 0) expect(trim.some((s) => s.v1 <= 0 && Math.abs((s.u0 + s.u1) / 2 - (b.u0 + b.u1) / 2) < 0.3), `a stone beside the bed at ${u.toFixed(1)}`).toBe(true);
    }
    expect(bare).toBeGreaterThan(size[1] < 4 ? 8 : -1);
  });

  it('are bedded with the pieces the arch has already, and nothing lies under its curve', () => {
    for (const style of ARCHED) for (const a of edgeArches(style)) {
      const boxes = archTrim(a, 0.5, false, 0.5, {}, { both: true });
      expect(boxes).toHaveLength(a.count * 2);
      const [c, rise] = [(a.u[1] - a.u[0]) / 2, a.y[1] - a.y[0]];
      const r = (c * c + rise * rise) / (2 * rise);
      const sweep = Math.asin(Math.min(1, c / r));
      // 3 cm under the chords between the joints the way is free, right up to the springing.
      for (let at = -sweep + 0.02; at < sweep; at += 0.01) {
        const under = r * Math.cos(sweep / a.count) - 0.03;
        expect(boxes.some((b) => covers(b, (a.u[0] + a.u[1]) / 2 + under * Math.sin(at), a.y[1] - r + under * Math.cos(at))), `${style} at ${at.toFixed(2)}`).toBe(false);
      }
    }
  });
});
