/**
 * The Riot Shield's window in first person (owner, 2026-12-06: held alone its view window "looks jagged"). The build
 * glazes the triangles it finds painted as window, so the glass's edge is a saw of whole triangles; the view covers the
 * window with its outline (shieldView.ts windowOutline: the convex hull of the window's panes), and specks of glass
 * elsewhere on the face are told apart from it. Measured on the shipped models, every copy.
 */
import { join } from 'node:path';
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { MeshoptDecoder } from 'meshoptimizer';
import { describe, expect, it } from 'vitest';
import { convexHull, windowOutline } from '../src/game/shieldView.ts';

async function glassOf(file: string) {
  await MeshoptDecoder.ready;
  const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.decoder': MeshoptDecoder });
  const doc = await io.read(join(__dirname, '../public/models/guns', file));
  const mesh = doc.getRoot().listMeshes().find((m) => m.getName() !== 'lod')!;
  const prim = mesh.listPrimitives().find((p) => p.getMaterial()?.getName() === 'glass')!;
  const a = prim.getAttribute('POSITION')!;
  const pos = new Float32Array(a.getCount() * 3);
  const e: number[] = [];
  for (let i = 0; i < a.getCount(); i++) {
    a.getElement(i, e);
    pos.set(e, i * 3);
  }
  return { pos, idx: Array.from(prim.getIndices()!.getArray()! as ArrayLike<number>) };
}

const area = (h: [number, number][]) => Math.abs(h.reduce((s, p, i) => s + p[0] * h[(i + 1) % h.length]![1] - h[(i + 1) % h.length]![0] * p[1], 0)) / 2;
const inside = (h: [number, number][], p: [number, number]) =>
  h.every((a, i) => {
    const b = h[(i + 1) % h.length]!;
    return (b[0] - a[0]) * (p[1] - a[1]) - (b[1] - a[1]) * (p[0] - a[0]) >= -1e-9;
  });

describe('the Riot Shield window outline (owner, 2026-12-06)', () => {
  it('a convex hull is counter-clockwise and keeps only the corners', () => {
    const h = convexHull([[0, 0], [1, 0], [0.5, 0.5], [1, 1], [0, 1], [0.5, 0]]);
    expect(h).toHaveLength(4);
    expect(area(h)).toBeCloseTo(1);
  });

  for (const file of ['riot_shield.glb', 'riot_shield.medium.glb', 'riot_shield.high.glb']) {
    it(`${file}: one window in the shield's upper part, a smooth outline round all of it, specks told apart`, async () => {
      const { pos, idx } = await glassOf(file);
      const o = windowOutline(pos, idx)!;
      expect(o).not.toBeNull();
      // A smooth edge: a few dozen corners at most, where the glass's own edge has hundreds of triangle teeth.
      expect(o.hull.length).toBeGreaterThanOrEqual(5);
      expect(o.hull.length).toBeLessThanOrEqual(40);
      // The window is the upper part of the face (the shield runs -1..1 up), wide and not tall.
      const ys = o.hull.map((p) => p[1]);
      const xs = o.hull.map((p) => p[0]);
      expect(Math.min(...ys)).toBeGreaterThan(0.2);
      expect(Math.max(...xs) - Math.min(...xs)).toBeGreaterThan(0.6);
      expect(Math.max(...ys) - Math.min(...ys)).toBeLessThan(0.75);
      // Every window triangle lies within it, and most of the glass is window.
      let winArea = 0;
      let all = 0;
      for (let t = 0; t < o.window.length; t++) {
        const c: [number, number] = [0, 1].map((k) => (pos[idx[t * 3]! * 3 + k]! + pos[idx[t * 3 + 1]! * 3 + k]! + pos[idx[t * 3 + 2]! * 3 + k]!) / 3) as [number, number];
        const [ax, ay, bx, by, cx, cy] = [0, 1, 2].flatMap((k) => [pos[idx[t * 3 + k]! * 3]!, pos[idx[t * 3 + k]! * 3 + 1]!]);
        const a = Math.abs((bx! - ax!) * (cy! - ay!) - (cx! - ax!) * (by! - ay!)) / 2;
        all += a;
        if (o.window[t]) {
          winArea += a;
          expect(inside(o.hull, c)).toBe(true);
        }
      }
      expect(winArea / all).toBeGreaterThan(0.7);
      // Its nearest depth is the back of the shield (toward the holder: -z).
      expect(o.zNear).toBeLessThan(0);
    });
  }
});
